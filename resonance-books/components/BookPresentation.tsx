"use client";

import { useEffect, useRef } from "react";
import type { AgentRecommendation } from "@/lib/recommendation-workflow";
import { worldCatUrl } from "@/lib/worldcat";
import CoverMark from "@/components/CoverMark";

const coverTones = ["eucalyptus", "olive", "dusty-blue", "mulberry", "mauve"] as const;

export function stableTone(bookId: string) {
  let hash = 0;
  for (const character of bookId) hash = (hash * 31 + character.charCodeAt(0)) | 0;
  return coverTones[Math.abs(hash) % coverTones.length];
}

export function ageLabel(book: AgentRecommendation) {
  return book.ageSuitabilityUnverified ? "Age suitability unverified" : book.age.replace(/^Ages:\s*/i, "Ages ");
}

export function explanationCopy(book: AgentRecommendation) {
  if (book.explanationSource === "fallback") return "This book is included based on its available catalog description.";
  return book.explanation.replace(/^Demo explanation:\s*/, "");
}

export function BookCover({ book, tone, decorative = false, display = "minimal" }: { book: AgentRecommendation; tone: string; decorative?: boolean; display?: "minimal" | "shelf" }) {
  return (
    <div className={`book-cover cover-tone-${tone} book-cover--${display}`} role={decorative ? undefined : "img"} aria-label={decorative ? undefined : `Custom book jacket for ${book.title} by ${book.author}`} aria-hidden={decorative || undefined}>
      <span className="book-page-edge" />
      <div className="book-cover-inset"><CoverMark /></div>
      {display === "shelf" && <div className="cover-copy"><p className="cover-title">{book.title}</p><p className="cover-author">{book.author}</p></div>}
    </div>
  );
}

export function ExternalActions({ book }: { book: AgentRecommendation }) {
  return <div className="book-actions">
    <a href={book.purchaseLink} target="_blank" rel="noreferrer" aria-label={`Purchase ${book.title} by ${book.author} (opens in a new tab)`}><svg aria-hidden="true" viewBox="0 0 24 24" focusable="false"><path d="M3 4h2l2.2 10.2a2 2 0 0 0 2 1.6h7.9a2 2 0 0 0 1.9-1.4L21 7H7M10 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2Zm7 0a1 1 0 1 0 0-2 1 1 0 1 0 0 2Z" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></svg><span>Purchase book</span><span className="sr-only"> (opens in a new tab)</span></a>
    <a className="library-link" href={worldCatUrl(book)} target="_blank" rel="noreferrer" aria-label={`Find ${book.title} by ${book.author} at a library (opens in a new tab)`}><svg aria-hidden="true" viewBox="0 0 24 24" focusable="false"><path d="M4 21h16M6 18V9h12v9M5 9h14L12 3 5 9Zm4 2h2v5H9v-5Zm4 0h2v5h-2v-5Z" fill="currentColor" /></svg><span>Find at a library</span><span className="sr-only"> (opens in a new tab)</span></a>
  </div>;
}

export function BookDetailDialog({ book, open, onClose }: { book: AgentRecommendation; open: boolean; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const tone = stableTone(book.id);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;
  return <div className="book-dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="book-dialog" role="dialog" aria-modal="true" aria-labelledby={`book-title-${book.id}`}>
      <button type="button" className="dialog-close" onClick={onClose} ref={closeRef} aria-label={`Close details for ${book.title}`}>×</button>
      <div className="dialog-cover"><BookCover book={book} tone={tone} /></div>
      <div className="dialog-content">
        <p className="book-meta">{ageLabel(book)}{book.rating ? ` · ${book.rating}/5 rating` : ""}</p>
        <h2 id={`book-title-${book.id}`}>{book.title}</h2>
        <p className="author">by {book.author}</p>
        <section className="resonance-explanation"><h3>Why this story resonates</h3><p>{explanationCopy(book)}</p></section>
        <section className="dialog-about"><h3>About this book</h3><p>{book.description.trim()}</p></section>
        <ExternalActions book={book} />
      </div>
    </section>
  </div>;
}
