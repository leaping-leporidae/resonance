import type { Book } from "@/lib/books";
import { groundedFallbackExplanation } from "@/lib/explanation-grounding";
import { fallbackIntent } from "@/lib/search-intent";
import type { ExplanationGenerationResult, LlmService, SearchIntent } from "@/lib/llm/types";

type Mapping = { terms: string[]; primaryExperience: string; themes: string[]; emotions: string[]; keywords: string[] };

const mappings: Mapping[] = [
  { terms: ["school", "class", "teacher", "new kid"], primaryExperience: "starting or adjusting to school", themes: ["school", "change", "belonging"], emotions: ["nervousness", "curiosity"], keywords: ["school", "new beginnings", "classmates"] },
  { terms: ["family", "relative", "grandparent", "cousin", "aunt", "uncle"], primaryExperience: "connecting with extended family", themes: ["family", "belonging", "connection"], emotions: ["anticipation", "warmth"], keywords: ["family", "relatives", "togetherness"] },
  { terms: ["friend", "friends", "friendship", "lonely"], primaryExperience: "making or navigating friendships", themes: ["friendship", "belonging", "social confidence"], emotions: ["hope", "uncertainty"], keywords: ["friendship", "friends", "belonging"] },
  { terms: ["move", "moving", "new home"], primaryExperience: "adjusting to a move", themes: ["change", "home", "belonging"], emotions: ["uncertainty", "hope"], keywords: ["moving", "new home", "change"] },
];

function unique(values: string[]) { return [...new Set(values)]; }

export class DemoLlmService implements LlmService {
  async interpretSearch({ query }: { query: string }): Promise<SearchIntent> {
    const safeIntent = fallbackIntent(query);
    if (!safeIntent) throw new Error("The demo search intent was unavailable.");
    if (safeIntent.status !== "valid") return safeIntent;
    const lowerQuery = query.toLowerCase();
    const matches = mappings.filter((mapping) => mapping.terms.some((term) => lowerQuery.includes(term)));
    if (!matches.length) return safeIntent;
    const themes = unique(matches.flatMap((match) => match.themes));
    const emotions = unique(matches.flatMap((match) => match.emotions));
    const keywords = unique(matches.flatMap((match) => match.keywords));
    return {
      ...safeIntent,
      underlyingNeed: matches[0].primaryExperience,
      themes,
      emotions,
      keywords,
      retrievalQuery: [matches[0].primaryExperience, ...themes, ...emotions, ...keywords].join(" "),
    };
  }

  async explainRecommendations({ intent, books }: { intent: SearchIntent; books: Book[] }): Promise<ExplanationGenerationResult> {
    return { explanations: books.map((book) => {
      const explanation = groundedFallbackExplanation(book, intent);
      return { ...explanation, text: `Demo explanation: ${explanation.text}` };
    }), templateCandidates: [], diagnostics: [], batchFailure: false };
  }
}
