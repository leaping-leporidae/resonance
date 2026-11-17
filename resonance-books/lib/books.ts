import bookData from "@/app/data/books_cleaned.json";

export type Book = {
  title: string;
  author: string;
  description: string;
  descriptionNormalized: string;
  age: string;
  ageMin: number | null;
  ageMax: number | null;
  rating: string;
  purchaseLink: string;
};

export const books = bookData as Book[];
