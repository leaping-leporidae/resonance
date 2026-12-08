import { books, type Book } from "@/lib/books";
import { createLlmService, type LlmMode } from "@/lib/llm/service";
import { groundedFallbackExplanation, templateExplanation } from "@/lib/explanation-grounding";
import { fallbackIntent, preRouteIntent, redirectIntent } from "@/lib/search-intent";
import { findThematicSupport } from "@/lib/thematic-grounding";
import type { ExplanationRejectionReason, ExplanationSource, LlmService, SearchIntent } from "@/lib/llm/types";
import { findBooks, type Recommendation } from "@/lib/recommendations";

export type AgentRecommendation = Recommendation & { explanation: string; explanationSource: ExplanationSource };
export type WorkflowResult = {
  recommendations: AgentRecommendation[];
  intent: SearchIntent;
  mode: LlmMode;
  notice?: string;
  state?: "insufficient_relevance";
  explanationSummary?: { liveCount: number; templateCount: number; fallbackCount: number; rejectionCounts: Partial<Record<ExplanationRejectionReason, number>>; fullResponseFallback: boolean };
};

function assertBooksExist(recommendations: Recommendation[]): void {
  const validIds = new Set(books.map((book) => book.id));
  if (recommendations.some((book) => !validIds.has(book.id))) throw new Error("A retrieved book could not be validated against the dataset.");
}

function redirectResult(intent: SearchIntent, mode: LlmMode): WorkflowResult {
  return { recommendations: [], intent, mode, notice: intent.redirectionReason };
}

function deterministicExplanation(book: Book, intent: SearchIntent) {
  const support = findThematicSupport(book.description, intent);
  if (support) return {
    explanation: templateExplanation({ bookId: book.id, thematicConnection: support.term, evidence: { field: "description", excerpt: support.excerpt }, groundingType: support.groundingType }).text,
    explanationSource: "template" as const,
  };
  return { explanation: groundedFallbackExplanation(book, intent).text, explanationSource: "fallback" as const };
}

async function fallbackResult(query: string, age: number | undefined, mode: LlmMode, notice: string): Promise<WorkflowResult> {
  const intent = fallbackIntent(query);
  if (!intent) return redirectResult(redirectIntent("ambiguous", { reason: "We need a little more detail to find a child-focused book match.", suggestions: ["Try describing a feeling, life event, or interest.", "Add the child’s age to narrow the search."] }), mode);
  if (intent.status !== "valid") return redirectResult(intent, mode);
  const recommendations = findBooks(intent.retrievalQuery, age);
  assertBooksExist(recommendations);
  return {
    recommendations: recommendations.map((book) => ({ ...book, ...deterministicExplanation(book, intent) })),
    intent,
    mode,
    notice,
  };
}

export async function runRecommendationWorkflow(input: { query: string; age?: number; service?: LlmService; mode?: LlmMode }): Promise<WorkflowResult> {
  const { query, age } = input;
  const configured = input.service ? { service: input.service, mode: input.mode ?? "demo" } : createLlmService();
  const preRouted = preRouteIntent(query, age);
  if (preRouted) return redirectResult(preRouted, configured.mode);
  let intent: SearchIntent;
  try {
    intent = await configured.service.interpretSearch({ query });
  } catch {
    return fallbackResult(query, age, configured.mode, "Live interpretation was unavailable, so these are ML-only fallback recommendations.");
  }
  if (intent.status !== "valid") return redirectResult(intent, configured.mode);

  const retrieved = findBooks(intent.retrievalQuery, age);
  assertBooksExist(retrieved);
  if (!retrieved.length) return { recommendations: [], intent, mode: configured.mode, state: "insufficient_relevance", notice: "We could not find sufficiently relevant catalog matches. Try describing a feeling, situation, or interest in a different way." };

  try {
    const generation = await configured.service.explainRecommendations({ intent, books: retrieved as Book[] });
    const explanationByBookId = new Map(generation.explanations.map((explanation) => [explanation.bookId, explanation.text]));
    const templateByBookId = new Map(generation.templateCandidates.map((candidate) => [candidate.bookId, templateExplanation(candidate).text]));
    const rejectionCounts = generation.diagnostics.reduce<Partial<Record<ExplanationRejectionReason, number>>>((counts, entry) => {
      for (const reason of entry.reasons) counts[reason] = (counts[reason] ?? 0) + 1;
      return counts;
    }, {});
    const liveCount = explanationByBookId.size;
    const generatedTemplateCount = templateByBookId.size;
    const deterministicTemplateCount = retrieved.filter((book) => !explanationByBookId.has(book.id) && !templateByBookId.has(book.id) && deterministicExplanation(book, intent).explanationSource === "template").length;
    const templateCount = generatedTemplateCount + deterministicTemplateCount;
    const fallbackCount = retrieved.length - liveCount - templateCount;
    return {
      recommendations: retrieved.map((book) => ({
        ...book,
        explanation: explanationByBookId.get(book.id) ?? templateByBookId.get(book.id) ?? deterministicExplanation(book, intent).explanation,
        explanationSource: explanationByBookId.has(book.id) ? configured.mode : templateByBookId.has(book.id) ? "template" : deterministicExplanation(book, intent).explanationSource,
      })),
      intent,
      mode: configured.mode,
      ...(generation.batchFailure ? { notice: "Personalized explanations are temporarily unavailable; the catalog matches remain available." } : {}),
      explanationSummary: { liveCount, templateCount, fallbackCount, rejectionCounts, fullResponseFallback: generation.batchFailure },
    };
  } catch {
    return {
      recommendations: retrieved.map((book) => ({ ...book, ...deterministicExplanation(book, intent) })),
      intent,
      mode: configured.mode,
      notice: "Personalized explanations are temporarily unavailable; the catalog matches remain available.",
      explanationSummary: { liveCount: 0, templateCount: retrieved.filter((book) => deterministicExplanation(book, intent).explanationSource === "template").length, fallbackCount: retrieved.filter((book) => deterministicExplanation(book, intent).explanationSource === "fallback").length, rejectionCounts: { batch_validation_failure: 1 }, fullResponseFallback: true },
    };
  }
}
