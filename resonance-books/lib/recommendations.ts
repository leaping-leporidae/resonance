import modelData from "@/app/data/tfidf_model.json";
import { books, type Book } from "@/lib/books";

type SparseDocument = { indices: number[]; values: number[] };
type TfidfModel = {
  documentCount: number;
  vocabulary: Record<string, number>;
  idf: number[];
  documents: SparseDocument[];
};

export type Recommendation = Book & { matchScore: number; ageSuitabilityUnverified: boolean };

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

function isCompatibleWithAge(book: Book, age?: number): boolean {
  if (age === undefined || (book.ageMin === null && book.ageMax === null)) return true;
  return (book.ageMin === null || age >= book.ageMin) && (book.ageMax === null || age <= book.ageMax);
}

function cosineSimilarity(query: Map<number, number>, document: SparseDocument): number {
  let score = 0;
  for (let index = 0; index < document.indices.length; index += 1) {
    score += (query.get(document.indices[index]) ?? 0) * document.values[index];
  }
  return score;
}

/** Server-safe inference equivalent to the offline scikit-learn TF-IDF model. */
export function findBooks(query: string, age?: number, limit = 8): Recommendation[] {
  const vector = queryVector(query);
  if (!vector.size) return [];

  return books
    .map((book, index) => ({ book, index, matchScore: cosineSimilarity(vector, model.documents[index]) }))
    .filter(({ book, matchScore }) => matchScore > 0 && isCompatibleWithAge(book, age))
    .sort((left, right) => right.matchScore - left.matchScore)
    .slice(0, limit)
    .map(({ book, matchScore }) => ({
      ...book,
      matchScore,
      ageSuitabilityUnverified: book.ageMin === null && book.ageMax === null,
    }));
}
