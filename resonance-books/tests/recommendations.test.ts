import assert from "node:assert/strict";
import test from "node:test";
import { books, type Book } from "@/lib/books";
import { catalogExclusions, excludedCatalogIds } from "@/lib/catalog-exclusions";
import { groundedFallbackExplanation } from "@/lib/explanation-grounding";
import { createLlmService } from "@/lib/llm/service";
import type { LlmService, SearchIntent } from "@/lib/llm/types";
import { defaultMinimumRelevanceScore, findBooks, hasValidAgeMetadata, isEligibleBook } from "@/lib/recommendations";
import { runRecommendationWorkflow } from "@/lib/recommendation-workflow";

function bookWithAges(ageMin: number | null, ageMax: number | null): Book {
  return {
    id: "test-book",
    title: "Test book",
    author: "Test author",
    description: "A test description",
    descriptionNormalized: "a test description",
    age: "",
    ageMin,
    ageMax,
    rating: "",
    purchaseLink: "",
  };
}

test("catalog exclusions match the audited adult-packaged records", () => {
  const expected = [
    ["book-77", "The Chronicles of Narnia Adult Box Set"],
    ["book-540", "The Art of Mandala: Adult Coloring Book Featuring Beautiful Mandalas Designed to Soothe the Soul"],
    ["book-1165", "The Vampire Diaries Dots Lines Spirals: The BEST Adult Coloring Book for Halloween"],
  ];
  assert.equal(catalogExclusions.length, expected.length);
  for (const [id, title] of expected) {
    const record = books.find((book) => book.id === id);
    assert.equal(record?.title, title);
    assert.ok(excludedCatalogIds.has(id));
    assert.equal(isEligibleBook(record!), false);
  }
});

test("age eligibility uses inclusive deterministic bounds when an age is supplied", () => {
  assert.equal(isEligibleBook(bookWithAges(5, 8), 5), true);
  assert.equal(isEligibleBook(bookWithAges(5, 8), 8), true);
  assert.equal(isEligibleBook(bookWithAges(5, 8), 4), false);
  assert.equal(isEligibleBook(bookWithAges(5, 8), 9), false);
  assert.equal(isEligibleBook(bookWithAges(7, null), 7), true);
  assert.equal(isEligibleBook(bookWithAges(7, null), 6), false);
  assert.equal(isEligibleBook(bookWithAges(null, 7), 7), true);
  assert.equal(isEligibleBook(bookWithAges(null, 7), 8), false);
});

test("unknown and invalid age metadata fail closed only for a submitted child age", () => {
  const unknown = bookWithAges(null, null);
  assert.equal(isEligibleBook(unknown, 7), false);
  assert.equal(isEligibleBook(unknown), true);

  const reversed = bookWithAges(9, 5);
  const outOfRange = bookWithAges(4, 21);
  assert.equal(hasValidAgeMetadata(reversed), false);
  assert.equal(hasValidAgeMetadata(outOfRange), false);
  assert.equal(isEligibleBook(reversed, 7), false);
  assert.equal(isEligibleBook(reversed), false);
  assert.equal(isEligibleBook(outOfRange, 7), false);
  assert.equal(isEligibleBook(outOfRange), false);
});

test("excluded records cannot consume recommendation slots with or without a submitted age", () => {
  for (const age of [undefined, 7]) {
    const recommendations = findBooks("adult coloring book halloween mandala", age);
    assert.ok(recommendations.length > 0);
    assert.ok(recommendations.every((book) => !excludedCatalogIds.has(book.id)));
  }
});

test("no-age searches retain and label records whose age suitability is unknown", () => {
  const recommendations = findBooks("teach child read 20 lessons");
  assert.ok(recommendations.some((book) => book.id === "book-586" && book.ageSuitabilityUnverified));
  assert.ok(recommendations.every((book) => !excludedCatalogIds.has(book.id)));
});

test("retrieval applies the same eligibility policy before recommendations are selected", () => {
  const recommendations = findBooks("school friendship feelings", 7);
  assert.ok(recommendations.every((book) => isEligibleBook(book, 7)));
  assert.ok(recommendations.every((book) => !book.ageSuitabilityUnverified));
});

test("absolute relevance filtering preserves order, includes the boundary, and permits fewer or zero results", () => {
  const baseline = findBooks("My child is nervous about starting a new school.", 7, 8, 0);
  assert.ok(baseline.some((book) => book.matchScore < defaultMinimumRelevanceScore));
  const filtered = findBooks("My child is nervous about starting a new school.", 7);
  assert.ok(filtered.length < baseline.length);
  assert.ok(filtered.every((book) => book.matchScore >= defaultMinimumRelevanceScore));
  assert.deepEqual(filtered.map((book) => book.id), baseline.filter((book) => book.matchScore >= defaultMinimumRelevanceScore).map((book) => book.id));
  const boundary = baseline[0].matchScore;
  assert.ok(findBooks("My child is nervous about starting a new school.", 7, 8, boundary).some((book) => book.matchScore === boundary));
  assert.equal(findBooks("My child is nervous about starting a new school.", 7, 8, 1).length, 0);
});

test("live, demo, and provider-failure fallback share the submitted-age eligibility policy", async () => {
  const intent: SearchIntent = {
    status: "valid",
    underlyingNeed: "starting a new school",
    themes: ["school"],
    emotions: ["nervousness"],
    keywords: ["school"],
    retrievalQuery: "starting a new school school nervousness",
    suggestions: ["Try describing the child’s feelings."],
  };
  const liveService: LlmService = {
    async interpretSearch() { return intent; },
    async explainRecommendations({ books: retrieved, intent: currentIntent }) { return { explanations: retrieved.map((book) => groundedFallbackExplanation(book, currentIntent)), templateCandidates: [], diagnostics: [], batchFailure: false }; },
  };
  const failingService: LlmService = {
    async interpretSearch() { throw new Error("provider unavailable"); },
    async explainRecommendations() { throw new Error("unreachable"); },
  };
  const results = await Promise.all([
    runRecommendationWorkflow({ query: "Starting a new school", age: 7, service: liveService, mode: "live" }),
    runRecommendationWorkflow({ query: "Starting a new school", age: 7, service: createLlmService({ LLM_MODE: "demo" }).service, mode: "demo" }),
    runRecommendationWorkflow({ query: "Starting a new school", age: 7, service: failingService, mode: "live" }),
  ]);
  for (const result of results) {
    assert.ok(result.recommendations.length > 0);
    assert.ok(result.recommendations.every((book) => isEligibleBook(book, 7)));
    assert.ok(result.recommendations.every((book) => !book.ageSuitabilityUnverified));
  }
});
