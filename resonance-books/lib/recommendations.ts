import type { Book } from "@/lib/books";

export type Recommendation = Book & { matchScore: number };

const stopWords = new Set([
  "a", "an", "and", "are", "about", "for", "from", "in", "is", "my", "of", "or", "the", "to", "with", "when", "who",
]);

function keywords(value: string) {
  return value.toLowerCase().match(/[a-z0-9']+/g)?.filter((word) => word.length > 2 && !stopWords.has(word)) ?? [];
}

function isAgeAppropriate(book: Book, age: string) {
  if (!age || (book.ageMin === null && book.ageMax === null)) return true;
  const requestedAge = Number(age);
  return (book.ageMin === null || requestedAge >= book.ageMin) && (book.ageMax === null || requestedAge <= book.ageMax);
}

/**
 * Temporary retrieval seam. Replace the overlap score with TF-IDF/cosine
 * similarity later without changing the UI contract.
 */
export function findBooks(books: Book[], query: string, age: string): Recommendation[] {
  const terms = keywords(query);
  if (!terms.length) return [];

  return books
    .filter((book) => isAgeAppropriate(book, age) && Boolean(book.descriptionNormalized))
    .map((book) => {
      const searchable = `${book.title} ${book.descriptionNormalized}`;
      const matchScore = terms.reduce((score, term) => score + (searchable.includes(term) ? 1 : 0), 0);
      return { ...book, matchScore };
    })
    .filter((book) => book.matchScore > 0)
    .sort((left, right) => right.matchScore - left.matchScore)
    .slice(0, 6);
}
