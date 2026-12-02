import assert from "node:assert/strict";
import test from "node:test";
import { books, type Book } from "@/lib/books";
import { groundedFallbackExplanation, prepareEvidence, prepareIntentTerms } from "@/lib/explanation-grounding";
import { parseExplanations } from "@/lib/llm/openai";
import type { LlmService, SearchIntent } from "@/lib/llm/types";
import { runRecommendationWorkflow } from "@/lib/recommendation-workflow";

const schoolBook = books.find((book) => book.id === "book-904")!;
const schoolExcerpt = prepareEvidence([schoolBook])[0].excerpt;
const schoolIntent: SearchIntent = {
  status: "valid", underlyingNeed: "adjusting to school", themes: ["school", "separation"], emotions: ["fear"], keywords: ["school"],
  retrievalQuery: "adjusting school separation fear", suggestions: ["Try describing the child’s feelings."],
};
const schoolEvidenceId = prepareEvidence([schoolBook])[0].id;
const schoolTermId = prepareIntentTerms(schoolIntent).find((term) => term.value === "school")!.id;

function response(overrides: Record<string, unknown> = {}) {
  return { explanations: [{ bookId: schoolBook.id, personalizedExplanation: "This description connects with the school theme.", evidenceIds: [schoolEvidenceId], intentTermIds: [schoolTermId], ...overrides }] };
}

test("accepts an explanation grounded in a supplied description excerpt and sanitized theme", () => {
  const [explanation] = parseExplanations(response(), [schoolBook], schoolIntent).explanations;
  assert.equal(explanation.evidence.field, "description");
  assert.equal(explanation.evidence.excerpt, schoolExcerpt);
  assert.equal(explanation.thematicConnection, "school");
});

test("rejects therapeutic, efficacy, developmental, causal, and fabricated-content claims", () => {
  for (const personalizedExplanation of [
    "This description will cure anxiety through the school theme.",
    "This description guarantees resilience for the school theme.",
    "This description improves emotional development through the school theme.",
    "This description raises confidence by 50% through the school theme.",
    "This description helps children cope through the school theme.",
    "The plot follows a dragon at school.",
  ]) {
    const parsed = parseExplanations(response({ personalizedExplanation }), [schoolBook], schoolIntent);
    assert.equal(parsed.explanations.length, 0);
    assert.ok(parsed.diagnostics.length > 0);
  }
});

test("permits a grounded explanation for a legitimate grief search without an outcome claim", () => {
  const griefBook = books.find((book) => book.id === "book-768")!;
  const excerpt = "help in the grieving process";
  const griefIntent: SearchIntent = { ...schoolIntent, underlyingNeed: "processing grief", themes: ["grieving"], emotions: ["sadness"], keywords: ["grief"] };
  const value = { explanations: [{ bookId: griefBook.id, personalizedExplanation: "This description connects with grieving.", evidenceIds: [prepareEvidence([griefBook]).find((evidence) => evidence.excerpt.includes(excerpt))!.id], intentTermIds: [prepareIntentTerms(griefIntent).find((term) => term.value === "grieving")!.id] }] };
  const [explanation] = parseExplanations(value, [griefBook], griefIntent).explanations;
  assert.equal(explanation.thematicConnection, "grieving");
});

test("rejects bad IDs, unsupported thematic connections, and evidence that is absent from metadata", () => {
  for (const value of [response({ bookId: "book-unknown" }), response({ intentTermIds: ["intent:not-real"] }), response({ evidenceIds: ["book-904:e99"] })]) {
    const parsed = parseExplanations(value, [schoolBook], schoolIntent);
    assert.equal(parsed.explanations.length, 0);
    assert.ok(parsed.diagnostics.length > 0);
  }
});

test("requires lexical support between selected evidence and the sanitized thematic connection", () => {
  const intent: SearchIntent = { ...schoolIntent, themes: ["dinosaurs"], emotions: [], keywords: [] };
  const parsed = parseExplanations(response({ intentTermIds: [prepareIntentTerms(intent)[0].id], personalizedExplanation: "This description connects with dinosaurs." }), [schoolBook], intent);
  assert.equal(parsed.explanations.length, 0);
  assert.ok(parsed.diagnostics[0].reasons.includes("insufficient_lexical_support"));
});

test("recovers a deterministic template candidate only when valid references fail the wording-support check", () => {
  const parsed = parseExplanations(response({ personalizedExplanation: "A gentle choice for your family." }), [schoolBook], schoolIntent);
  assert.equal(parsed.explanations.length, 0);
  assert.equal(parsed.templateCandidates.length, 1);
  assert.deepEqual(parsed.templateCandidates[0], {
    bookId: schoolBook.id,
    thematicConnection: "school",
    evidence: { field: "description", excerpt: schoolExcerpt },
    groundingType: "direct",
  });
  assert.deepEqual(parsed.diagnostics[0].reasons, ["missing_or_invalid_supporting_evidence"]);
});

test("does not permit template recovery for prohibited claims, invalid references, or unsupported themes", () => {
  const claim = parseExplanations(response({ personalizedExplanation: "This story cures fear through the school theme." }), [schoolBook], schoolIntent);
  assert.equal(claim.templateCandidates.length, 0);
  assert.ok(claim.diagnostics[0].reasons.includes("therapeutic_developmental_causal_or_efficacy_claim"));

  const invalidEvidence = parseExplanations(response({ personalizedExplanation: "A gentle choice for your family.", evidenceIds: ["book-904:e99"] }), [schoolBook], schoolIntent);
  assert.equal(invalidEvidence.templateCandidates.length, 0);

  const unsupportedIntent = { ...schoolIntent, themes: ["dinosaurs"], emotions: [], keywords: [] };
  const unsupported = parseExplanations(response({ personalizedExplanation: "A gentle choice for your family.", intentTermIds: [prepareIntentTerms(unsupportedIntent)[0].id] }), [schoolBook], unsupportedIntent);
  assert.equal(unsupported.templateCandidates.length, 0);

  const duplicate = response({ personalizedExplanation: "A gentle choice for your family." });
  duplicate.explanations.push({ ...duplicate.explanations[0] });
  const duplicateParsed = parseExplanations(duplicate, [schoolBook], schoolIntent);
  assert.equal(duplicateParsed.templateCandidates.length, 0);
});

test("permits a reviewed indirect classroom-to-school connection but rejects unrelated concepts", () => {
  const book: Book = { ...schoolBook, id: "indirect-school", description: "A child enters an unfamiliar classroom.", descriptionNormalized: "a child enters an unfamiliar classroom" };
  const evidenceId = prepareEvidence([book])[0].id;
  const indirect = parseExplanations({ explanations: [{ bookId: book.id, personalizedExplanation: "The unfamiliar classroom reflects school uncertainty.", evidenceIds: [evidenceId], intentTermIds: [schoolTermId] }] }, [book], schoolIntent);
  assert.equal(indirect.explanations[0].groundingType, "controlled_thematic");
  const unrelatedIntent = { ...schoolIntent, themes: ["dinosaurs"], emotions: [], keywords: [] };
  const unsupported = parseExplanations({ explanations: [{ bookId: book.id, personalizedExplanation: "The unfamiliar classroom reflects dinosaurs.", evidenceIds: [evidenceId], intentTermIds: [prepareIntentTerms(unrelatedIntent)[0].id] }] }, [book], unrelatedIntent);
  assert.equal(unsupported.explanations.length, 0);
});

test("keeps seven valid explanations when one in the batch has an unsupported outcome claim", () => {
  const records = Array.from({ length: 8 }, (_, index) => ({ ...schoolBook, id: `school-${index}` }));
  const value = {
    explanations: records.map((book, index) => ({
      bookId: book.id,
      personalizedExplanation: index === 7 ? "This description cures fear through the school theme." : "This description connects with the school theme.",
      evidenceIds: [`${book.id}:e1`],
      intentTermIds: [schoolTermId],
    })),
  };
  const parsed = parseExplanations(value, records, schoolIntent);
  assert.equal(parsed.explanations.length, 7);
  assert.ok(parsed.diagnostics.find((entry) => entry.bookId === "school-7")?.reasons.includes("therapeutic_developmental_causal_or_efficacy_claim"));
});

test("accepts a fully grounded batch without converting any cards to fallback", () => {
  const records = Array.from({ length: 8 }, (_, index) => ({ ...schoolBook, id: `valid-school-${index}` }));
  const value = {
    explanations: records.map((book) => ({
      bookId: book.id,
      personalizedExplanation: "This description connects with the school theme.", evidenceIds: [`${book.id}:e1`], intentTermIds: [schoolTermId],
    })),
  };
  const parsed = parseExplanations(value, records, schoolIntent);
  assert.equal(parsed.explanations.length, 8);
  assert.equal(parsed.diagnostics.length, 0);
  assert.equal(parsed.batchFailure, false);
});

test("rejects every invalid card without treating a parseable response as a batch failure", () => {
  const records = Array.from({ length: 8 }, (_, index) => ({ ...schoolBook, id: `invalid-school-${index}` }));
  const value = {
    explanations: records.map((book) => ({
      bookId: book.id,
      personalizedExplanation: "This description cures fear through the school theme.", evidenceIds: [`${book.id}:e1`], intentTermIds: [schoolTermId],
    })),
  };
  const parsed = parseExplanations(value, records, schoolIntent);
  assert.equal(parsed.explanations.length, 0);
  assert.equal(parsed.diagnostics.length, 8);
  assert.equal(parsed.batchFailure, false);
  assert.ok(parsed.diagnostics.every((entry) => entry.reasons.includes("therapeutic_developmental_causal_or_efficacy_claim")));
});

test("identifies evidence copied from a different retrieved book as an incorrect mapping", () => {
  const first: Book = { ...schoolBook, id: "mapping-first", description: "A school child starts a new classroom.", descriptionNormalized: "a school child starts a new classroom" };
  const second: Book = { ...schoolBook, id: "mapping-second", description: "A school child makes a friend at recess.", descriptionNormalized: "a school child makes a friend at recess" };
  const parsed = parseExplanations({
    explanations: [{
      bookId: second.id,
      personalizedExplanation: "This description connects with the school theme.", evidenceIds: [prepareEvidence([first, second])[0].id], intentTermIds: [schoolTermId],
    }],
  }, [first, second], schoolIntent);
  assert.equal(parsed.explanations.length, 0);
  assert.ok(parsed.diagnostics.some((entry) => entry.bookId === second.id && entry.reasons.includes("cross_book_evidence_reference")));
});

test("reports duplicate, missing, unknown, and malformed explanation items independently", () => {
  const duplicate = response();
  duplicate.explanations.push({ ...duplicate.explanations[0] });
  duplicate.explanations.push({ bookId: "unknown", personalizedExplanation: "bad", evidenceIds: [schoolEvidenceId], intentTermIds: [schoolTermId] });
  duplicate.explanations.push({ bookId: schoolBook.id } as never);
  const parsed = parseExplanations(duplicate, [schoolBook], schoolIntent);
  assert.equal(parsed.explanations.length, 1);
  assert.ok(parsed.diagnostics.some((entry) => entry.reasons.includes("duplicate_book_id")));
  assert.ok(parsed.diagnostics.some((entry) => entry.reasons.includes("invalid_or_unknown_book_id")));
  assert.ok(parsed.diagnostics.some((entry) => entry.reasons.includes("invalid_response_structure")));
  const malformed = parseExplanations({ nope: [] }, [schoolBook], schoolIntent);
  assert.equal(malformed.batchFailure, true);
  assert.ok(malformed.diagnostics[0].reasons.includes("batch_validation_failure"));
});

test("conservative fallback is grounded in catalog text, including sparse descriptions", () => {
  const sparse: Book = { ...schoolBook, id: "sparse", description: "Brief record", descriptionNormalized: "brief record" };
  const fallback = groundedFallbackExplanation(sparse, schoolIntent);
  assert.equal(fallback.evidence.excerpt, "Brief record");
  assert.match(fallback.text, /available description/);
  assert.match(fallback.text, /school/);
});

test("live explanation validation failures use grounded fallback text and retain fallback source", async () => {
  const service: LlmService = {
    async interpretSearch() { return schoolIntent; },
    async explainRecommendations() { throw new Error("The live explanations did not match the retrieved books."); },
  };
  const result = await runRecommendationWorkflow({ query: "Starting school", age: 7, service, mode: "live" });
  assert.ok(result.recommendations.length > 0);
  assert.ok(result.recommendations.every((book) => book.explanationSource === "fallback"));
  assert.ok(result.recommendations.every((book) => book.explanation.includes("available description")));
});

test("workflow retains valid live explanations while falling back only invalid or missing books", async () => {
  const service: LlmService = {
    async interpretSearch() { return schoolIntent; },
    async explainRecommendations({ books: retrieved, intent }) {
      const first = groundedFallbackExplanation(retrieved[0], intent);
      return { explanations: [{ ...first, text: `The description mentions “${first.evidence.excerpt}” for the ${first.thematicConnection} theme.` }], templateCandidates: [], diagnostics: retrieved.slice(1).map((book) => ({ bookId: book.id, reasons: ["missing_explanation" as const] })), batchFailure: false };
    },
  };
  const result = await runRecommendationWorkflow({ query: "Starting school", age: 7, service, mode: "live" });
  assert.equal(result.recommendations[0].explanationSource, "live");
  assert.ok(result.recommendations.slice(1).every((book) => book.explanationSource === "fallback"));
  assert.equal(result.explanationSummary?.liveCount, 1);
  assert.equal(result.explanationSummary?.fallbackCount, result.recommendations.length - 1);
  assert.equal(result.notice, undefined);
});

test("workflow presents all three explanation tiers without validation-failure copy", async () => {
  const service: LlmService = {
    async interpretSearch() { return schoolIntent; },
    async explainRecommendations({ books: retrieved, intent }) {
      const valid = groundedFallbackExplanation(retrieved[0], intent);
      const templated = groundedFallbackExplanation(retrieved[1], intent);
      return {
        explanations: [{ ...valid, text: `This description connects with the ${valid.thematicConnection} theme.` }],
        templateCandidates: [{ ...templated, groundingType: "direct" }],
        diagnostics: [{ bookId: retrieved[1].id, reasons: ["missing_or_invalid_supporting_evidence"] }],
        batchFailure: false,
      };
    },
  };
  const result = await runRecommendationWorkflow({ query: "Starting school", age: 7, service, mode: "live" });
  assert.equal(result.recommendations[0].explanationSource, "live");
  assert.equal(result.recommendations[1].explanationSource, "template");
  assert.match(result.recommendations[1].explanation, /theme/);
  assert.ok(result.recommendations.slice(2).every((book) => book.explanationSource === "fallback"));
  assert.equal(result.explanationSummary?.liveCount, 1);
  assert.equal(result.explanationSummary?.templateCount, 1);
  assert.equal(result.notice, undefined);
});
