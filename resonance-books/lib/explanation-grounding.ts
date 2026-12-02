import type { Book } from "@/lib/books";
import type { Explanation, PreparedEvidence, PreparedIntentTerm, SearchIntent, TemplateExplanationCandidate } from "@/lib/llm/types";

function firstExcerpt(description: string): string {
  const cleaned = description.trim().replace(/\s+/g, " ");
  if (!cleaned) return "This catalog record has limited description text.";
  const sentence = cleaned.match(/^(.{12,220}?[.!?])(?:\s|$)/)?.[1] ?? cleaned.slice(0, 220);
  return sentence.trim();
}

function firstConnection(intent: SearchIntent): string {
  return intent.themes[0] ?? intent.emotions[0] ?? intent.keywords[0] ?? "the search";
}

/** Creates stable, book-scoped references from existing catalog descriptions only. */
export function prepareEvidence(books: Book[]): PreparedEvidence[] {
  return books.flatMap((book) => {
    const cleaned = book.description.trim().replace(/\s+/g, " ");
    if (!cleaned) return [];
    const parts = cleaned.match(/[^.!?]+[.!?]+|[^.!?]+$/g) ?? [cleaned];
    return parts.map((part) => part.trim()).filter((part) => part.length >= 12).slice(0, 3)
      .map((excerpt, index) => ({ id: `${book.id}:e${index + 1}`, bookId: book.id, excerpt }));
  });
}

export function prepareIntentTerms(intent: SearchIntent): PreparedIntentTerm[] {
  return [...intent.themes, ...intent.emotions, ...intent.keywords]
    .map((value) => value.trim()).filter(Boolean).filter((value, index, values) => values.findIndex((candidate) => candidate.toLowerCase() === value.toLowerCase()) === index)
    .map((value, index) => ({ id: `intent:t${index + 1}`, value }));
}

/** Conservative, metadata-grounded text used whenever a live explanation is unavailable or rejected. */
export function groundedFallbackExplanation(book: Book, intent: SearchIntent): Explanation {
  const excerpt = firstExcerpt(book.description);
  const thematicConnection = firstConnection(intent);
  return {
    bookId: book.id,
    text: `This catalog record was matched using its available description and the search theme “${thematicConnection}.”`,
    thematicConnection,
    evidence: { field: "description", excerpt },
  };
}

/**
 * Fixed wording for an independently grounded evidence/intent pair when only
 * the provider's free-form wording failed validation. It never uses that
 * rejected prose or makes an outcome, age, or plot claim.
 */
export function templateExplanation(candidate: TemplateExplanationCandidate): Explanation {
  return {
    bookId: candidate.bookId,
    text: `This story connects with the theme “${candidate.thematicConnection}” in your search.`,
    thematicConnection: candidate.thematicConnection,
    evidence: candidate.evidence,
    groundingType: candidate.groundingType,
  };
}
