"use client";

import { useRef, useState } from "react";
import type { AgentRecommendation } from "@/lib/recommendation-workflow";
import { BookCover, BookDetailDialog, ExternalActions, explanationCopy, stableTone } from "@/components/BookPresentation";

function explanationSourceLabel(source: AgentRecommendation["explanationSource"]) {
  if (source === "live") return "Personalized explanation";
  if (source === "template") return "Matched to your search";
  if (source === "demo") return "Demo explanation";
  return "From the book's description";
}

export default function BookshelfView({ books, selectedBookId, onSelect }: { books: AgentRecommendation[]; selectedBookId: string; onSelect: (bookId: string) => void }) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const detailsTriggerRef = useRef<HTMLButtonElement>(null);
  const selectedBook = books.find((book) => book.id === selectedBookId) ?? books[0];

  if (!selectedBook) return null;

  function closeDetails() {
    setDetailsOpen(false);
    requestAnimationFrame(() => detailsTriggerRef.current?.focus());
  }

  return <section className="bookshelf-explorer" aria-label="Explore recommended books as a bookshelf">
    <div className="bookshelf-stage">
      <p className="bookshelf-instruction">Choose a spine to bring a story forward.</p>
      <ul className="bookshelf-rail">
        {books.map((book) => {
          const selected = book.id === selectedBook.id;
          const tone = stableTone(book.id);
          return <li key={book.id} className={`shelf-book ${selected ? "is-selected" : ""}`}>
            <button type="button" onClick={() => onSelect(book.id)} aria-pressed={selected} aria-label={`${selected ? "Selected" : "Select"} ${book.title} by ${book.author}`}>
              <span className={`shelf-book__spine cover-tone-${tone}`} aria-hidden="true"><span>{book.title}</span></span>
              <span className="shelf-book__cover" aria-hidden="true"><BookCover book={book} tone={tone} decorative display="shelf" /></span>
            </button>
          </li>;
        })}
      </ul>
      <div className="bookshelf-ledge" aria-hidden="true" />
    </div>
    <article className="selected-book-panel" aria-labelledby={`selected-story-${selectedBook.id}`}>
      <p className="selected-book-kicker">Selected story</p>
      <h3 id={`selected-story-${selectedBook.id}`}>{selectedBook.title}</h3>
      <p className="author">by {selectedBook.author}</p>
      <section className="resonance-explanation" aria-label={`Why ${selectedBook.title} resonates`}>
        <h4>Why this story resonates</h4>
        <p className="explanation-source">{explanationSourceLabel(selectedBook.explanationSource)}</p>
        <p>{explanationCopy(selectedBook)}</p>
      </section>
      <button type="button" className="explore-button" onClick={() => setDetailsOpen(true)} ref={detailsTriggerRef}>Explore this book <span aria-hidden="true">→</span></button>
      <ExternalActions book={selectedBook} />
    </article>
    <BookDetailDialog book={selectedBook} open={detailsOpen} onClose={closeDetails} />
  </section>;
}
