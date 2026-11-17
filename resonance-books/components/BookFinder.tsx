"use client";

import { FormEvent, useState } from "react";
import type { Recommendation } from "@/lib/recommendations";

const suggestedSearches = ["Starting a new school", "Making friends", "Meeting extended family"];

function ageLabel(book: Recommendation) {
  return book.ageSuitabilityUnverified ? "Age suitability unverified" : book.age.replace(/^Ages:\s*/i, "Ages ");
}

function matchReason(book: Recommendation, query: string) {
  const terms = query.match(/[a-z0-9']+/gi)?.filter((term) => term.length > 2) ?? [];
  const matchingTerms = terms.filter((term) => `${book.title} ${book.descriptionNormalized}`.toLowerCase().includes(term.toLowerCase()));
  return matchingTerms.length
    ? `Its description mentions ${matchingTerms.slice(0, 2).join(" and ")}—a starting point for this experience.`
    : "Its description is related to your search.";
}

export default function BookFinder() {
  const [query, setQuery] = useState("");
  const [age, setAge] = useState("");
  const [results, setResults] = useState<Recommendation[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState("Tell us a little about what is on their mind.");

  async function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedQuery = query.trim();
    if (!trimmedQuery) {
      setResults([]);
      setMessage("Add a few words about the child’s experience to find books.");
      return;
    }

    setIsLoading(true);
    setMessage("Looking through the bookshelf…");
    try {
      const response = await fetch("/api/recommendations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: trimmedQuery, age: age ? Number(age) : undefined }),
      });
      const payload = await response.json() as { recommendations?: Recommendation[]; error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Unable to find recommendations.");
      const nextResults = payload.recommendations ?? [];
      setResults(nextResults);
      setMessage(nextResults.length ? `Here are ${nextResults.length} books to explore.` : "No close matches yet. Try a different feeling, event, or a broader age range.");
    } catch (error) {
      setResults([]);
      setMessage(error instanceof Error ? error.message : "Unable to find recommendations. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }

  function applySuggestedSearch(search: string) {
    setQuery(search);
    setResults([]);
    setMessage("Ready when you are—choose Find Books to explore this idea.");
  }

  return <main><section className="hero-shell" aria-labelledby="page-title"><div className="topline" aria-label="Resonance"><span className="brand-mark" aria-hidden="true">R</span><span>Resonance</span></div><div className="hero-copy"><p className="eyebrow">A more personal bookshelf</p><h1 id="page-title">Stories that reflect their world.</h1><p className="intro">Find children’s books that make room for a big change, a familiar feeling, or the people they love.</p></div><form className="search-card" onSubmit={submitSearch} noValidate><label htmlFor="experience">What is happening in their world?</label><textarea id="experience" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="For example: She is nervous about being the new kid at school." rows={3} /><div className="search-actions"><div className="age-field"><label htmlFor="age">Child’s age <span>(optional)</span></label><select id="age" value={age} onChange={(event) => setAge(event.target.value)}><option value="">Any age</option>{Array.from({ length: 13 }, (_, ageOption) => <option key={ageOption} value={ageOption}>{ageOption} years</option>)}</select></div><button type="submit" disabled={isLoading}>{isLoading ? "Finding books…" : "Find books"}</button></div></form><div className="suggestions" aria-label="Suggested searches"><span>Try a story about</span>{suggestedSearches.map((search) => <button type="button" key={search} onClick={() => applySuggestedSearch(search)}>{search}</button>)}</div></section><section className="results-shell" aria-labelledby="results-title" aria-live="polite"><div className="results-heading"><div><p className="eyebrow">Your book list</p><h2 id="results-title">A place to begin</h2></div><p className="result-message" role="status">{message}</p></div>{isLoading ? <div className="empty-state">Gathering a thoughtful selection…</div> : results.length ? <div className="book-grid">{results.map((book) => <article className="book-card" key={`${book.title}-${book.author}-${book.purchaseLink}`}><div className="book-spine" aria-hidden="true"><span>{book.title.slice(0, 1)}</span></div><div className="book-details"><p className="book-meta">{ageLabel(book)}{book.rating ? ` · ${book.rating}/5` : ""}</p><h3>{book.title}</h3><p className="author">by {book.author}</p><p className="description">{book.description.trim()}</p><p className="reason">{matchReason(book, query)}</p><a href={book.purchaseLink} target="_blank" rel="noreferrer">View book <span aria-hidden="true">→</span></a></div></article>)}</div> : <div className="empty-state">Your recommendations will appear here after you search.</div>}</section></main>;
}
