import { books, type Book } from "@/lib/books";
import { createLlmService, type LlmMode } from "@/lib/llm/service";
import type { ExplanationSource, LlmService, SearchInterpretation } from "@/lib/llm/types";
import { findBooks, type Recommendation } from "@/lib/recommendations";

export type AgentRecommendation = Recommendation & { explanation: string; explanationSource: ExplanationSource };
export type WorkflowResult = {
  recommendations: AgentRecommendation[];
  interpretation: SearchInterpretation;
  mode: LlmMode;
  notice?: string;
};

const fallbackInterpretation: SearchInterpretation = {
  primaryExperience: "a child’s life experience",
  themes: ["support", "understanding"],
  emotions: ["mixed feelings"],
  keywords: [],
};

function fallbackExplanation(): string {
  return "ML fallback explanation: this book was retrieved by similarity between its description and the search.";
}

function assertBooksExist(recommendations: Recommendation[]): void {
  const validIds = new Set(books.map((book) => book.id));
  if (recommendations.some((book) => !validIds.has(book.id))) throw new Error("A retrieved book could not be validated against the dataset.");
}

function enrichQuery(query: string, interpretation: SearchInterpretation): string {
  return [query, interpretation.primaryExperience, ...interpretation.themes, ...interpretation.emotions, ...interpretation.keywords].join(" ");
}

async function fallbackResult(query: string, age: number | undefined, mode: LlmMode, notice: string): Promise<WorkflowResult> {
  const recommendations = findBooks(query, age);
  assertBooksExist(recommendations);
  return {
    recommendations: recommendations.map((book) => ({ ...book, explanation: fallbackExplanation(), explanationSource: "fallback" })),
    interpretation: fallbackInterpretation,
    mode,
    notice,
  };
}

export async function runRecommendationWorkflow(input: { query: string; age?: number; service?: LlmService; mode?: LlmMode }): Promise<WorkflowResult> {
  const { query, age } = input;
  const configured = input.service ? { service: input.service, mode: input.mode ?? "demo" } : createLlmService();
  let interpretation: SearchInterpretation;
  try {
    interpretation = await configured.service.interpretSearch({ query, age });
  } catch {
    return fallbackResult(query, age, configured.mode, "Live interpretation was unavailable, so these are ML-only fallback recommendations.");
  }

  const retrieved = findBooks(enrichQuery(query, interpretation), age);
  assertBooksExist(retrieved);
  if (!retrieved.length) return { recommendations: [], interpretation, mode: configured.mode };

  try {
    const explanations = await configured.service.explainRecommendations({ query, interpretation, books: retrieved as Book[] });
    const explanationByBookId = new Map(explanations.map((explanation) => [explanation.bookId, explanation.text]));
    if (explanationByBookId.size !== retrieved.length) throw new Error("Explanation mapping was incomplete.");
    return {
      recommendations: retrieved.map((book) => ({ ...book, explanation: explanationByBookId.get(book.id)!, explanationSource: configured.mode })),
      interpretation,
      mode: configured.mode,
    };
  } catch {
    return {
      recommendations: retrieved.map((book) => ({ ...book, explanation: fallbackExplanation(), explanationSource: "fallback" })),
      interpretation,
      mode: configured.mode,
      notice: "The ML matches are available, but personalized explanations could not be generated.",
    };
  }
}
