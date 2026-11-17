import type { Book } from "@/lib/books";
import type { Explanation, LlmService, SearchInterpretation } from "@/lib/llm/types";

type Mapping = { terms: string[]; primaryExperience: string; themes: string[]; emotions: string[]; keywords: string[] };

const mappings: Mapping[] = [
  { terms: ["school", "class", "teacher", "new kid"], primaryExperience: "starting or adjusting to school", themes: ["school", "change", "belonging"], emotions: ["nervousness", "curiosity"], keywords: ["school", "new beginnings", "classmates"] },
  { terms: ["family", "relative", "grandparent", "cousin", "aunt", "uncle"], primaryExperience: "connecting with extended family", themes: ["family", "belonging", "connection"], emotions: ["anticipation", "warmth"], keywords: ["family", "relatives", "togetherness"] },
  { terms: ["friend", "friends", "friendship", "lonely"], primaryExperience: "making or navigating friendships", themes: ["friendship", "belonging", "social confidence"], emotions: ["hope", "uncertainty"], keywords: ["friendship", "friends", "belonging"] },
  { terms: ["move", "moving", "new home"], primaryExperience: "adjusting to a move", themes: ["change", "home", "belonging"], emotions: ["uncertainty", "hope"], keywords: ["moving", "new home", "change"] },
];

function unique(values: string[]) { return [...new Set(values)]; }

export class DemoLlmService implements LlmService {
  async interpretSearch({ query }: { query: string; age?: number }): Promise<SearchInterpretation> {
    const lowerQuery = query.toLowerCase();
    const matches = mappings.filter((mapping) => mapping.terms.some((term) => lowerQuery.includes(term)));
    if (!matches.length) {
      return { primaryExperience: "a child’s life experience", themes: ["support", "understanding"], emotions: ["mixed feelings"], keywords: unique(lowerQuery.match(/[a-z]{3,}/g) ?? []) };
    }
    return {
      primaryExperience: matches[0].primaryExperience,
      themes: unique(matches.flatMap((match) => match.themes)),
      emotions: unique(matches.flatMap((match) => match.emotions)),
      keywords: unique(matches.flatMap((match) => match.keywords)),
    };
  }

  async explainRecommendations({ interpretation, books }: { query: string; interpretation: SearchInterpretation; books: Book[] }): Promise<Explanation[]> {
    const theme = interpretation.themes.slice(0, 2).join(" and ");
    return books.map((book) => ({
      bookId: book.id,
      text: `Demo explanation: this book was retrieved from its description for themes of ${theme}, which may connect with ${interpretation.primaryExperience}.`,
    }));
  }
}
