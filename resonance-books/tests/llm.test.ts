import assert from "node:assert/strict";
import test from "node:test";
import { books } from "@/lib/books";
import { OpenAiLlmService, parseExplanations, parseInterpretation } from "@/lib/llm/openai";
import { createLlmService } from "@/lib/llm/service";
import { runRecommendationWorkflow } from "@/lib/recommendation-workflow";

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
  const requests: unknown[] = [];
  const responses = [
    JSON.stringify({ primaryExperience: "starting school", themes: ["school"], emotions: ["nervous"], keywords: ["school"] }),
    JSON.stringify({ explanations: [{ bookId: books[0].id, text: "Its supplied description connects to the school theme." }] }),
  ];
  const client = { responses: { create: async (request: unknown) => { requests.push(request); return { output_text: responses.shift()! }; } } } as never;
  const service = new OpenAiLlmService(client, "gpt-4o-mini");
  const interpretation = await service.interpretSearch({ query: "Starting a new school", age: 7 });
  const explanations = await service.explainRecommendations({ query: "Starting a new school", interpretation, books: [books[0]] });

  assert.equal(explanations[0].bookId, books[0].id);
  assert.equal(requests.length, 2);
  const firstRequest = requests[0] as { model: string; text: { format: { type: string; strict: boolean } } };
  assert.equal(firstRequest.model, "gpt-4o-mini");
  assert.equal(firstRequest.text.format.type, "json_schema");
  assert.equal(firstRequest.text.format.strict, true);
});

test("live parsing rejects unknown book IDs and malformed interpretations", () => {
  assert.throws(() => parseInterpretation({ primaryExperience: "school", themes: ["school"] }), /invalid/);
  assert.throws(() => parseExplanations({ explanations: [{ bookId: "not-in-dataset", text: "Unsupported" }] }, new Set([books[0].id])), /did not match/);
  assert.throws(() => parseExplanations({ explanations: [{ bookId: books[0].id, text: "The plot is ideal for this age." }] }, new Set([books[0].id])), /did not match/);
});

test("live mode requires an API key instead of falling back to demo", () => {
  assert.throws(() => createLlmService({ LLM_MODE: "live" }), /OPENAI_API_KEY/);
});
