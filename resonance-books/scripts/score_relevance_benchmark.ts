/** Score completed Phase 4 human-review worksheets. Run after reviewers fill ratings 0–3. */
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

type RatingRow = { case_id: string; category: string; human_rating_0_to_3: string; book_id: string };
type ResultCase = { id: string; category: string; split: string; intent: { status: string }; baseline: { id: string }[]; strategies: Record<string, { recommendations: { id: string }[] }> };

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], field = "", quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted && character === '"' && text[index + 1] === '"') { field += '"'; index += 1; }
    else if (character === '"') quoted = !quoted;
    else if (character === "," && !quoted) { row.push(field); field = ""; }
    else if ((character === "\n" || character === "\r") && !quoted) { if (character === "\r" && text[index + 1] === "\n") index += 1; row.push(field); if (row.length > 1) rows.push(row); row = []; field = ""; }
    else field += character;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows;
}

function summarize(rows: RatingRow[], cases: ResultCase[]) {
  const ratings = new Map(rows.filter((row) => /^[0-3]$/.test(row.human_rating_0_to_3)).map((row) => [`${row.case_id}:${row.book_id}`, Number(row.human_rating_0_to_3)]));
  const retrievalCases = cases.filter((entry) => entry.intent.status === "valid");
  const strategyIds = [...new Set(retrievalCases.flatMap((entry) => Object.keys(entry.strategies)))];
  const strategies = Object.fromEntries(strategyIds.map((strategy) => {
    const returned = retrievalCases.flatMap((entry) => entry.strategies[strategy].recommendations.map((book) => ({ caseId: entry.id, category: entry.category, id: book.id })));
    const rated = returned.filter((book) => ratings.has(`${book.caseId}:${book.id}`));
    const relevant = rated.filter((book) => (ratings.get(`${book.caseId}:${book.id}`) ?? 0) >= 2);
    const completedCases = retrievalCases.filter((entry) => entry.strategies[strategy].recommendations.every((book) => ratings.has(`${entry.id}:${book.id}`)));
    const noRelevant = completedCases.filter((entry) => !entry.strategies[strategy].recommendations.some((book) => (ratings.get(`${entry.id}:${book.id}`) ?? 0) >= 2));
    const baselineRelevant = retrievalCases.flatMap((entry) => entry.baseline.filter((book) => (ratings.get(`${entry.id}:${book.id}`) ?? 0) >= 2).map((book) => `${entry.id}:${book.id}`));
    const retainedRelevant = new Set(relevant.map((book) => `${book.caseId}:${book.id}`));
    const byCategory = Object.groupBy(rated, (book) => book.category);
    return [strategy, {
      meanHumanRatedRelevance: rated.length ? rated.reduce((sum, book) => sum + (ratings.get(`${book.caseId}:${book.id}`) ?? 0), 0) / rated.length : null,
      precisionAtReturned: rated.length ? relevant.length / rated.length : null,
      irrelevantRecommendationCount: rated.length - relevant.length,
      irrelevantRecommendationPercentage: rated.length ? (rated.length - relevant.length) / rated.length : null,
      averageRecommendationCount: retrievalCases.length ? returned.length / retrievalCases.length : 0,
      zeroResultSearchCount: retrievalCases.filter((entry) => entry.strategies[strategy].recommendations.length === 0).length,
      zeroResultSearchPercentage: retrievalCases.length ? retrievalCases.filter((entry) => entry.strategies[strategy].recommendations.length === 0).length / retrievalCases.length : 0,
      validSearchesWithNoRelevantRecommendations: completedCases.length ? noRelevant.length / completedCases.length : null,
      relevantRecommendationsLostRelativeToBaseline: baselineRelevant.filter((key) => !retainedRelevant.has(key)).length,
      byCategory: Object.fromEntries(Object.entries(byCategory).map(([category, grouped]) => {
        const group = grouped ?? [];
        return [category, { ratedCount: group.length, meanRating: group.reduce((sum, book) => sum + (ratings.get(`${book.caseId}:${book.id}`) ?? 0), 0) / group.length, precision: group.filter((book) => (ratings.get(`${book.caseId}:${book.id}`) ?? 0) >= 2).length / group.length }];
      })),
    }];
  }));
  return {
    ratedRecommendationCount: ratings.size,
    retrievalCaseCount: retrievalCases.length,
    redirectedCaseCount: cases.length - retrievalCases.length,
    strategies,
    note: "Redirected ambiguous and adversarial cases are excluded from retrieval metrics. Blank ratings remain unrated rather than being treated as irrelevant.",
  };
}

async function main() {
  const directory = path.join(process.cwd(), "evaluation", "phase4");
  const worksheet = process.env.WORKSHEET ?? "human-review-worksheet.csv";
  const split = process.env.BENCHMARK_SPLIT;
  const [header, ...data] = parseCsv(await readFile(path.join(directory, worksheet), "utf8"));
  const rows = data.map((values) => Object.fromEntries(header.map((column, index) => [column, values[index] ?? ""])) as RatingRow);
  const benchmark = JSON.parse(await readFile(path.join(directory, "benchmark-results.json"), "utf8")) as { cases: ResultCase[] };
  const report = summarize(rows, split ? benchmark.cases.filter((entry) => entry.split === split) : benchmark.cases);
  const output = split ? `human-review-summary-${split}.json` : "human-review-summary.json";
  await writeFile(path.join(directory, output), `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(report, null, 2));
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
