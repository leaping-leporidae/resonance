"use client";

import { useRef, useState } from "react";
import type { AgentRecommendation } from "@/lib/recommendation-workflow";
import { BookCover, BookDetailDialog, ExternalActions, explanationCopy, stableTone } from "@/components/BookPresentation";

function spineTitle(title: string) {
  // A spine has a fixed vertical reading area. Keep its visual label short
  // enough to remain fully inside that area; the button retains the full
  // title as its accessible name.
  const maximumCharacters = 30;
  return title.length > maximumCharacters ? `${title.slice(0, maximumCharacters - 1).trimEnd()}…` : title;
}

export default function BookshelfView({ books, selectedBookId, onSelect }: { books: AgentRecommendation[]; selectedBookId: string; onSelect: (bookId: string) => void }) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const detailsTriggerRef = useRef<HTMLButtonElement>(null);
  const selectedBook = books.find((book) => book.id === selectedBookId) ?? books[0];
  const selectedIndex = books.findIndex((book) => book.id === selectedBook.id) + 1;

  if (!selectedBook) return null;

  function closeDetails() {
    setDetailsOpen(false);
    requestAnimationFrame(() => detailsTriggerRef.current?.focus());
  }

  return <section className="bookshelf-explorer" aria-label="Explore recommended books as a bookshelf">
    <div className="bookshelf-stage">
      <p className="bookshelf-instruction">Select a book to discover its connection to your search.</p>
      <ul className="bookshelf-rail">
        {books.map((book) => {
          const selected = book.id === selectedBook.id;
          const tone = stableTone(book.id);
          return <li key={book.id} className={`shelf-book ${book.title.length > 30 ? "has-long-title " : ""}${selected ? "is-selected" : ""}`}>
            <button type="button" onClick={() => onSelect(book.id)} aria-pressed={selected} aria-label={`${selected ? "Selected" : "Select"} ${book.title} by ${book.author}`}>
              <span className={`shelf-book__spine cover-tone-${tone}`} aria-hidden="true"><span title={book.title}>{spineTitle(book.title)}</span></span>
              <span className="shelf-book__cover" aria-hidden="true"><BookCover book={book} tone={tone} decorative display="shelf" /></span>
            </button>
          </li>;
        })}
      </ul>
      <div className="bookshelf-ledge" aria-hidden="true" />
    </div>
    <p className="bookshelf-counter" aria-live="polite"><span>{selectedIndex}</span> of {books.length} {books.length === 1 ? "story" : "stories"}</p>
    <article className="selected-book-panel" key={selectedBook.id} aria-labelledby={`selected-story-${selectedBook.id}`}>
      <div className="selected-story-summary">
        <p className="selected-book-kicker">Selected story</p>
        <h3 id={`selected-story-${selectedBook.id}`}>{selectedBook.title}</h3>
        <p className="author">by {selectedBook.author}</p>
        <button type="button" className="explore-button" onClick={() => setDetailsOpen(true)} ref={detailsTriggerRef}>Explore this book <span aria-hidden="true">→</span></button>
        <ExternalActions book={selectedBook} />
      </div>
      <section className="resonance-explanation selected-story-explanation" aria-label={`Why ${selectedBook.title} resonates`}>
        <h4>Why this story resonates</h4>
        <p>{explanationCopy(selectedBook)}</p>
      </section>
    </article>
    <BookDetailDialog book={selectedBook} open={detailsOpen} onClose={closeDetails} />
  </section>;
}
