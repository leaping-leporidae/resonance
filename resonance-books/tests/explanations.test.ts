import assert from "node:assert/strict";
import test from "node:test";
import { books, type Book } from "@/lib/books";
import { groundedFallbackExplanation } from "@/lib/explanation-grounding";
import { parseExplanations } from "@/lib/llm/openai";
import type { LlmService, SearchIntent } from "@/lib/llm/types";
import { runRecommendationWorkflow } from "@/lib/recommendation-workflow";

const schoolBook = books.find((book) => book.id === "book-904")!;
const schoolIntent: SearchIntent = {
  status: "valid", underlyingNeed: "adjusting to school", themes: ["school", "separation"], emotions: ["fear"], keywords: ["school"],
  retrievalQuery: "adjusting school separation fear", suggestions: ["Try describing the child’s feelings."],
};

function response(overrides: Record<string, unknown> = {}) {
  return { explanations: [{ bookId: schoolBook.id, personalizedExplanation: "This may resonate with a child facing a new and unfamiliar routine.", ...overrides }] };
}

test("accepts a cautious thematic explanation without requiring exact keyword repetition", () => {
  const [explanation] = parseExplanations(response(), [schoolBook], schoolIntent).explanations;
  assert.equal(explanation.bookId, schoolBook.id);
  assert.equal(explanation.thematicConnection, "school");
  assert.equal(explanation.groundingType, "direct");
});

test("uses the full catalog description when the supporting theme appears after three sentences", () => {
  const lateEvidenceBook: Book = {
    ...schoolBook,
    id: "late-evidence",
    description: "A first introductory sentence. A second introductory sentence. A third introductory sentence. The child starts school and meets a teacher.",
    descriptionNormalized: "a first introductory sentence a second introductory sentence a third introductory sentence the child starts school and meets a teacher",
  };
  const parsed = parseExplanations({ explanations: [{ bookId: lateEvidenceBook.id, personalizedExplanation: "It may resonate with a child approaching a new routine." }] }, [lateEvidenceBook], schoolIntent);
  assert.equal(parsed.explanations.length, 1);
  assert.match(parsed.explanations[0].evidence.excerpt, /starts school/);
});

test("rejects therapeutic, efficacy, developmental, causal, and fabricated-content claims", () => {
  for (const personalizedExplanation of [
    "This will cure anxiety.", "This guarantees resilience.", "This improves emotional development.",
    "This raises confidence by 50%.", "This helps children cope.", "The plot follows a dragon at school.",
  ]) {
    const parsed = parseExplanations(response({ personalizedExplanation }), [schoolBook], schoolIntent);
    assert.equal(parsed.explanations.length, 0);
    assert.ok(parsed.diagnostics.length > 0);
  }
});

test("rejects unknown IDs and explanations without a documented thematic connection", () => {
  const unknown = parseExplanations(response({ bookId: "book-unknown" }), [schoolBook], schoolIntent);
  assert.equal(unknown.explanations.length, 0);
  assert.ok(unknown.diagnostics.some((entry) => entry.reasons.includes("invalid_or_unknown_book_id")));
  const dinosaurIntent = { ...schoolIntent, themes: ["dinosaurs"], emotions: [], keywords: [] };
  const unsupported = parseExplanations(response(), [schoolBook], dinosaurIntent);
  assert.equal(unsupported.explanations.length, 0);
  assert.equal(unsupported.templateCandidates.length, 0);
  assert.ok(unsupported.diagnostics[0].reasons.includes("insufficient_lexical_support"));
});

test("uses deterministic search-relevant text when a supported explanation is unsafe or missing", () => {
  const unsafe = parseExplanations(response({ personalizedExplanation: "This cures fear." }), [schoolBook], schoolIntent);
  assert.equal(unsafe.explanations.length, 0);
  assert.equal(unsafe.templateCandidates.length, 1);
  assert.equal(unsafe.templateCandidates[0].thematicConnection, "school");
  const missing = parseExplanations({ explanations: [] }, [schoolBook], schoolIntent);
  assert.equal(missing.templateCandidates.length, 1);
  assert.equal(missing.diagnostics[0].reasons[0], "missing_explanation");
});

test("rejects duplicate and malformed items without treating a parseable response as a batch failure", () => {
  const duplicate = response();
  duplicate.explanations.push({ ...duplicate.explanations[0] });
  duplicate.explanations.push({ bookId: schoolBook.id } as never);
  const parsed = parseExplanations(duplicate, [schoolBook], schoolIntent);
  assert.equal(parsed.explanations.length, 1);
  assert.ok(parsed.diagnostics.some((entry) => entry.reasons.includes("duplicate_book_id")));
  assert.ok(parsed.diagnostics.some((entry) => entry.reasons.includes("invalid_response_structure")));
  const malformed = parseExplanations({ nope: [] }, [schoolBook], schoolIntent);
  assert.equal(malformed.batchFailure, true);
});

test("conservative fallback remains catalog-grounded for sparse descriptions", () => {
  const sparse: Book = { ...schoolBook, id: "sparse", description: "Brief record", descriptionNormalized: "brief record" };
  const fallback = groundedFallbackExplanation(sparse, schoolIntent);
  assert.equal(fallback.evidence.excerpt, "Brief record");
  assert.match(fallback.text, /available description/);
});

test("workflow keeps valid explanations, uses templates for supported invalid cards, and falls back otherwise", async () => {
  const service: LlmService = {
    async interpretSearch() { return schoolIntent; },
    async explainRecommendations({ books: retrieved, intent }) {
      const valid = groundedFallbackExplanation(retrieved[0], intent);
      const templated = groundedFallbackExplanation(retrieved[1], intent);
      return {
        explanations: [{ ...valid, text: "This may resonate with a child starting a new school." }],
        templateCandidates: [{ ...templated, groundingType: "direct" }],
        diagnostics: [{ bookId: retrieved[1].id, reasons: ["therapeutic_developmental_causal_or_efficacy_claim"] }],
        batchFailure: false,
      };
    },
  };
  const result = await runRecommendationWorkflow({ query: "Starting school", age: 7, service, mode: "live" });
  assert.equal(result.recommendations[0].explanationSource, "live");
  assert.equal(result.recommendations[1].explanationSource, "template");
  assert.ok(result.recommendations.slice(2).every((book) => book.explanationSource === "template" || book.explanationSource === "fallback"));
  assert.equal(result.explanationSummary?.liveCount, 1);
  assert.equal(result.explanationSummary?.templateCount, result.recommendations.filter((book) => book.explanationSource === "template").length);
});

test("provider failures retain search-relevant deterministic explanations when catalog support exists", async () => {
  const service: LlmService = {
    async interpretSearch() { return schoolIntent; },
    async explainRecommendations() { throw new Error("Provider unavailable"); },
  };
  const result = await runRecommendationWorkflow({ query: "Starting school", age: 7, service, mode: "live" });
  assert.ok(result.recommendations.length > 0);
  assert.ok(result.recommendations.every((book) => book.explanationSource === "template" || book.explanationSource === "fallback"));
  assert.ok(result.recommendations.some((book) => book.explanationSource === "template"));
});
