import BookFinder from "@/components/BookFinder";
import { books } from "@/lib/books";

export default function Home() {
  return <BookFinder books={books} />;
}
