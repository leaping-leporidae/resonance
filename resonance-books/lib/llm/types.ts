import type { Book } from "@/lib/books";

export type SearchInterpretation = {
  primaryExperience: string;
  themes: string[];
  emotions: string[];
  keywords: string[];
};

export type Explanation = {
  bookId: string;
  text: string;
};

export type ExplanationSource = "demo" | "live" | "fallback";

export interface LlmService {
  interpretSearch(input: { query: string; age?: number }): Promise<SearchInterpretation>;
  explainRecommendations(input: { query: string; interpretation: SearchInterpretation; books: Book[] }): Promise<Explanation[]>;
}
