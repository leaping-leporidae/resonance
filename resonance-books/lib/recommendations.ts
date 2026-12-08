import modelData from "@/app/data/tfidf_model.json";
import { books, type Book } from "@/lib/books";
import { excludedCatalogIds } from "@/lib/catalog-exclusions";

type SparseDocument = { indices: number[]; values: number[] };
type TfidfModel = {
  documentCount: number;
  vocabulary: Record<string, number>;
  idf: number[];
  documents: SparseDocument[];
};

export type Recommendation = Book & { matchScore: number; ageSuitabilityUnverified: boolean };
export const defaultMinimumRelevanceScore = 0.03;

const model = modelData as TfidfModel;
const tokenExpression = /[\p{L}\p{N}_]{2,}/gu;

function tokens(value: string): string[] {
  return value.toLocaleLowerCase().match(tokenExpression) ?? [];
}

function queryVector(query: string): Map<number, number> {
  const words = tokens(query);
  const terms = [...words, ...words.slice(0, -1).map((word, index) => `${word} ${words[index + 1]}`)];
  const counts = new Map<number, number>();

  for (const term of terms) {
    const featureIndex = model.vocabulary[term];
    if (featureIndex !== undefined) counts.set(featureIndex, (counts.get(featureIndex) ?? 0) + 1);
  }

  let squaredLength = 0;
  const weighted = new Map<number, number>();
  for (const [index, count] of counts) {
    const value = (1 + Math.log(count)) * model.idf[index];
    weighted.set(index, value);
    squaredLength += value * value;
  }
  const length = Math.sqrt(squaredLength);
  if (!length) return new Map();

  for (const [index, value] of weighted) weighted.set(index, value / length);
  return weighted;
}

function isValidAgeValue(value: number | null): boolean {
  return value === null || (Number.isInteger(value) && value >= 0 && value <= 18);
}

export function hasValidAgeMetadata(book: Book): boolean {
  if (!isValidAgeValue(book.ageMin) || !isValidAgeValue(book.ageMax)) return false;
  return book.ageMin === null || book.ageMax === null || book.ageMin <= book.ageMax;
}

/** Deterministic catalog policy shared by live, demo, and fallback retrieval. */
export function isEligibleBook(book: Book, age?: number): boolean {
  if (excludedCatalogIds.has(book.id) || !hasValidAgeMetadata(book)) return false;
  if (age === undefined) return true;
  // With a submitted age, no age metadata means suitability cannot be verified.
  if (book.ageMin === null && book.ageMax === null) return false;
  if (book.ageMin !== null && age < book.ageMin) return false;
  if (book.ageMax !== null && age > book.ageMax) return false;
  return true;
}

function cosineSimilarity(query: Map<number, number>, document: SparseDocument): number {
  let score = 0;
  for (let index = 0; index < document.indices.length; index += 1) {
    score += (query.get(document.indices[index]) ?? 0) * document.values[index];
  }
  return score;
}

/** Server-safe inference equivalent to the offline scikit-learn TF-IDF model. */
export function findBooks(query: string, age?: number, limit = 8, minimumScore = defaultMinimumRelevanceScore): Recommendation[] {
  const vector = queryVector(query);
  if (!vector.size) return [];

  return books
    .map((book, index) => ({ book, index, matchScore: cosineSimilarity(vector, model.documents[index]) }))
    .filter(({ book, matchScore }) => matchScore >= minimumScore && isEligibleBook(book, age))
    .sort((left, right) => right.matchScore - left.matchScore)
    .slice(0, limit)
    .map(({ book, matchScore }) => ({
      ...book,
      matchScore,
      ageSuitabilityUnverified: book.ageMin === null && book.ageMax === null,
    }));
}
