import OpenAI from "openai";
import type { Book } from "@/lib/books";
import type { Explanation, LlmService, SearchInterpretation } from "@/lib/llm/types";

type ResponsesClient = Pick<OpenAI, "responses">;

const interpretationSchema = {
  type: "object",
  additionalProperties: false,
  required: ["primaryExperience", "themes", "emotions", "keywords"],
  properties: {
    primaryExperience: { type: "string" },
    themes: { type: "array", items: { type: "string" } },
    emotions: { type: "array", items: { type: "string" } },
    keywords: { type: "array", items: { type: "string" } },
  },
} as const;

const explanationsSchema = {
  type: "object",
  additionalProperties: false,
  required: ["explanations"],
  properties: {
    explanations: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["bookId", "text"],
        properties: { bookId: { type: "string" }, text: { type: "string" } },
      },
    },
  },
} as const;

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string" && item.trim().length > 0);
}

// We cannot fact-check free text against a book’s complete plot, so disallow the
// kinds of claims the service is not authorized to make from a retailer description.
const unsupportedClaimPattern = /\b(age|ages|age[- ]?appropriate|plot|protagonist|character|ending)\b/i;

export function parseInterpretation(value: unknown): SearchInterpretation {
  if (!value || typeof value !== "object") throw new Error("The live interpretation was invalid.");
  const parsed = value as Record<string, unknown>;
  if (typeof parsed.primaryExperience !== "string" || !isStringArray(parsed.themes) || !isStringArray(parsed.emotions) || !isStringArray(parsed.keywords)) {
    throw new Error("The live interpretation was invalid.");
  }
  return { primaryExperience: parsed.primaryExperience, themes: parsed.themes, emotions: parsed.emotions, keywords: parsed.keywords };
}

export function parseExplanations(value: unknown, allowedBookIds: Set<string>): Explanation[] {
  if (!value || typeof value !== "object" || !Array.isArray((value as { explanations?: unknown }).explanations)) {
    throw new Error("The live explanations were invalid.");
  }
  const explanations = (value as { explanations: unknown[] }).explanations;
  const seen = new Set<string>();
  const parsed = explanations.map((item) => {
    if (!item || typeof item !== "object") throw new Error("The live explanations were invalid.");
    const explanation = item as Record<string, unknown>;
    if (typeof explanation.bookId !== "string" || typeof explanation.text !== "string" || !explanation.text.trim() || explanation.text.length > 360 || unsupportedClaimPattern.test(explanation.text) || !allowedBookIds.has(explanation.bookId) || seen.has(explanation.bookId)) {
      throw new Error("The live explanations did not match the retrieved books.");
    }
    seen.add(explanation.bookId);
    return { bookId: explanation.bookId, text: explanation.text.trim() };
  });
  if (seen.size !== allowedBookIds.size) throw new Error("The live explanations did not cover every retrieved book.");
  return parsed;
}

export class OpenAiLlmService implements LlmService {
  constructor(private readonly client: ResponsesClient, private readonly model: string) {}

  async interpretSearch({ query, age }: { query: string; age?: number }): Promise<SearchInterpretation> {
    const response = await this.client.responses.create({
      model: this.model,
      input: [
        { role: "system", content: "Interpret a child's book-search situation. Return concise concepts only; do not give recommendations." },
        { role: "user", content: JSON.stringify({ query, age: age ?? null }) },
      ],
      text: { format: { type: "json_schema", name: "search_interpretation", strict: true, schema: interpretationSchema } },
    });
    return parseInterpretation(JSON.parse(response.output_text));
  }

  async explainRecommendations({ query, interpretation, books }: { query: string; interpretation: SearchInterpretation; books: Book[] }): Promise<Explanation[]> {
    const response = await this.client.responses.create({
      model: this.model,
      input: [
        { role: "system", content: "Write one short relevance explanation for each supplied book. Use only the supplied book description and search interpretation. Do not claim plot, age suitability, or facts not present in the description. Return exactly the supplied book IDs." },
        { role: "user", content: JSON.stringify({ query, interpretation, books: books.map(({ id, title, author, description }) => ({ id, title, author, description })) }) },
      ],
      text: { format: { type: "json_schema", name: "book_explanations", strict: true, schema: explanationsSchema } },
    });
    return parseExplanations(JSON.parse(response.output_text), new Set(books.map((book) => book.id)));
  }
}

export function createOpenAiLlmService(apiKey: string, model: string) {
  return new OpenAiLlmService(new OpenAI({ apiKey }), model);
}
