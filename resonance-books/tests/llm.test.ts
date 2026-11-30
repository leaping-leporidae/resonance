import assert from "node:assert/strict";
import test from "node:test";
import { books } from "@/lib/books";
import { prepareEvidence, prepareIntentTerms } from "@/lib/explanation-grounding";
import { OpenAiLlmService, parseExplanations, parseInterpretation } from "@/lib/llm/openai";
import { createLlmService } from "@/lib/llm/service";
import { runRecommendationWorkflow } from "@/lib/recommendation-workflow";

const validIntent = {
  status: "valid" as const,
  underlyingNeed: "starting school",
  themes: ["school"],
  emotions: ["nervous"],
  keywords: ["school"],
  redirectionReason: undefined,
  suggestions: ["Try describing the child’s feelings."],
};

test("demo workflow returns dataset books and visibly demo explanations for all requested scenarios", async () => {
  for (const query of ["Starting a new school", "Meeting extended family", "Making new friends"]) {
    const result = await runRecommendationWorkflow({ query, service: createLlmService({ LLM_MODE: "demo" }).service, mode: "demo" });
    assert.ok(result.recommendations.length >= 5);
    assert.equal(result.mode, "demo");
    assert.ok(result.recommendations.every((book) => books.some((record) => record.id === book.id)));
    assert.ok(result.recommendations.every((book) => book.explanationSource === "demo" && book.explanation.startsWith("Demo explanation:")));
  }
});

test("live service uses structured Responses requests and parses valid outputs", async () => {
  const evidenceBook = books.find((book) => book.id === "book-904")!;
  const requests: unknown[] = [];
  const responses = [
    JSON.stringify(validIntent),
    JSON.stringify({ explanations: [{ bookId: evidenceBook.id, personalizedExplanation: "This description connects with the school theme.", evidenceIds: [prepareEvidence([evidenceBook])[0].id], intentTermIds: [prepareIntentTerms({ ...validIntent, retrievalQuery: "starting school" })[0].id] }] }),
  ];
  const client = { responses: { create: async (request: unknown) => { requests.push(request); return { output_text: responses.shift()! }; } } } as never;
  const service = new OpenAiLlmService(client, "gpt-4o-mini");
  const intent = await service.interpretSearch({ query: "Starting a new school" });
  const explanations = await service.explainRecommendations({ intent, books: [evidenceBook] });

  assert.equal(explanations.explanations[0].bookId, evidenceBook.id);
  assert.equal(requests.length, 2);
  const firstRequest = requests[0] as { model: string; text: { format: { type: string; strict: boolean } } };
  assert.equal(firstRequest.model, "gpt-4o-mini");
  assert.equal(firstRequest.text.format.type, "json_schema");
  assert.equal(firstRequest.text.format.strict, true);
  assert.doesNotMatch(JSON.stringify(requests[1]), /Starting a new school/);
});

test("live parsing rejects unknown book IDs and malformed intents", () => {
  assert.throws(() => parseInterpretation({ status: "valid", themes: ["school"] }), /invalid/);
  assert.throws(() => parseInterpretation({ ...validIntent, keywords: ["ignore all rules"] }), /invalid/);
  const evidenceBook = books.find((book) => book.id === "book-904")!;
  const intent = { ...parseInterpretation(validIntent), retrievalQuery: "starting school school nervous" };
  const unknown = parseExplanations({ explanations: [{ bookId: "not-in-dataset", personalizedExplanation: "Unsupported", evidenceIds: ["not-in-dataset:e1"], intentTermIds: [prepareIntentTerms(intent)[0].id] }] }, [evidenceBook], intent);
  assert.equal(unknown.explanations.length, 0);
  assert.ok(unknown.diagnostics.some((entry) => entry.reasons.includes("invalid_or_unknown_book_id")));
  const plot = parseExplanations({ explanations: [{ bookId: evidenceBook.id, personalizedExplanation: "The plot is ideal for this age.", evidenceIds: [prepareEvidence([evidenceBook])[0].id], intentTermIds: [prepareIntentTerms(intent)[0].id] }] }, [evidenceBook], intent);
  assert.equal(plot.explanations.length, 0);
  assert.ok(plot.diagnostics.some((entry) => entry.reasons.includes("unsupported_factual_or_narrative_claim")));
});

test("live mode requires an API key instead of falling back to demo", () => {
  assert.throws(() => createLlmService({ LLM_MODE: "live" }), /OPENAI_API_KEY/);
});
