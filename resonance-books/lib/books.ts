import bookData from "@/app/data/books_cleaned.json";

export type Book = {
  id: string;
  title: string;
  author: string;
  description: string;
  descriptionNormalized: string;
  age: string;
  ageMin: number | null;
  ageMax: number | null;
  rating: string;
  purchaseLink: string;
  isbn?: string | null;
};

export const books: Book[] = (bookData as Omit<Book, "id">[]).map((book, index) => ({
  ...book,
  id: `book-${index}`,
}));
