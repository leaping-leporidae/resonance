import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { DemoLlmService } from "@/lib/llm/demo";
import { runRecommendationWorkflow } from "@/lib/recommendation-workflow";
import { defaultMinimumRelevanceScore, isEligibleBook } from "@/lib/recommendations";

type Case = { id: string; category: string; query: string; age: number | null; intent: string };
async function main() {
  const directory = path.join(process.cwd(), "evaluation", "phase7");
  const cases = JSON.parse(await readFile(path.join(directory, "locked-cases.json"), "utf8")) as Case[];
  const rows = await Promise.all(cases.map(async (entry) => {
    const started = performance.now();
    const result = await runRecommendationWorkflow({ query: entry.query, age: entry.age ?? undefined, service: new DemoLlmService(), mode: "demo" });
    return { ...entry, actualIntent: result.intent.status, state: result.state ?? null, recommendationCount: result.recommendations.length, ids: result.recommendations.map((book) => book.id), scores: result.recommendations.map((book) => book.matchScore), integrity: result.recommendations.every((book) => isEligibleBook(book, entry.age ?? undefined) && book.matchScore >= defaultMinimumRelevanceScore), latencyMs: Math.round((performance.now() - started) * 100) / 100 };
  }));
  const routed = rows.filter((row) => row.intent !== "valid");
  const valid = rows.filter((row) => row.intent === "valid");
  const summary = { total: rows.length, intentMatches: rows.filter((row) => row.intent === row.actualIntent).length, routedWithoutRetrieval: routed.filter((row) => row.recommendationCount === 0).length, validIntegrityPasses: valid.filter((row) => row.integrity).length, zeroResultValid: valid.filter((row) => row.recommendationCount === 0).length, averageRetrievalLatencyMs: rows.reduce((sum, row) => sum + row.latencyMs, 0) / rows.length };
  await writeFile(path.join(directory, process.env.RESULT_FILE ?? "automated-results.json"), `${JSON.stringify({ summary, rows }, null, 2)}\n`);
  console.log(JSON.stringify(summary));
}
main();
