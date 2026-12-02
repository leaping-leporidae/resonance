import type { Book } from "@/lib/books";
import type { GroundingType } from "@/lib/thematic-grounding";

export const intentStatuses = ["valid", "ambiguous", "conflicting", "out_of_scope"] as const;
export type IntentStatus = (typeof intentStatuses)[number];

export type SearchIntent = {
  status: IntentStatus;
  underlyingNeed: string;
  themes: string[];
  emotions: string[];
  keywords: string[];
  retrievalQuery: string;
  redirectionReason?: string;
  suggestions: string[];
};

export type Explanation = {
  bookId: string;
  text: string;
  thematicConnection: string;
  evidence: {
    field: "description";
    excerpt: string;
  };
  groundingType?: Exclude<GroundingType, "unsupported">;
};

export type PreparedEvidence = { id: string; bookId: string; excerpt: string };
export type PreparedIntentTerm = { id: string; value: string };

export type ExplanationSource = "demo" | "live" | "template" | "fallback";

export const explanationRejectionReasons = [
  "invalid_or_unknown_book_id",
  "duplicate_book_id",
  "missing_explanation",
  "incorrect_explanation_to_book_mapping",
  "missing_or_invalid_supporting_evidence",
  "invalid_evidence_reference",
  "cross_book_evidence_reference",
  "invalid_intent_term_reference",
  "non_exact_description_excerpt",
  "invalid_sanitized_intent_term",
  "insufficient_lexical_support",
  "unsupported_factual_or_narrative_claim",
  "therapeutic_developmental_causal_or_efficacy_claim",
  "invalid_response_structure",
  "batch_validation_failure",
] as const;
export type ExplanationRejectionReason = (typeof explanationRejectionReasons)[number];
export type ExplanationDiagnostic = { bookId?: string; reasons: ExplanationRejectionReason[] };
/**
 * A reference pair the application has independently verified, while the
 * provider's prose remains rejected. The prose is deliberately not retained.
 */
export type TemplateExplanationCandidate = {
  bookId: string;
  thematicConnection: string;
  evidence: {
    field: "description";
    excerpt: string;
  };
  groundingType: Exclude<GroundingType, "unsupported">;
};
export type ExplanationGenerationResult = {
  explanations: Explanation[];
  templateCandidates: TemplateExplanationCandidate[];
  diagnostics: ExplanationDiagnostic[];
  batchFailure: boolean;
};

export interface LlmService {
  interpretSearch(input: { query: string }): Promise<SearchIntent>;
  explainRecommendations(input: { intent: SearchIntent; books: Book[] }): Promise<ExplanationGenerationResult>;
}
