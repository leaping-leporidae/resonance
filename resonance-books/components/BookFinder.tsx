"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Image from "next/image";
import type { AgentRecommendation } from "@/lib/recommendation-workflow";
import { worldCatUrl } from "@/lib/worldcat";

const suggestedSearches = ["Starting a new school", "Making friends", "Meeting extended family"];

export default function BookFinder() {
  const [query, setQuery] = useState("");
  const [age, setAge] = useState("");
  const [results, setResults] = useState<AgentRecommendation[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState("Tell us a little about what is on their mind.");

  async function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedQuery = query.trim();
    if (!trimmedQuery) {
      setResults([]);
      setMessage("Add a few words about the child’s experience to find books.");
      setOutcome({ intentStatus: "ambiguous", suggestions: suggestedSearches });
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
      const payload = await response.json() as { recommendations?: AgentRecommendation[]; notice?: string; error?: string; state?: "insufficient_relevance"; intent?: { status?: IntentStatus; suggestions?: string[] } };
      if (!response.ok) throw new Error(payload.error ?? "Unable to find recommendations.");
      const nextResults = payload.recommendations ?? [];
      setResults(nextResults);
      setOutcome({ state: payload.state, intentStatus: payload.intent?.status, suggestions: payload.intent?.suggestions ?? [] });
      setMessage(payload.notice ?? (nextResults.length ? `Here are ${nextResults.length} books to explore.` : "No close matches yet. Try a different feeling, event, or a broader age range."));
    } catch (error) {
      setResults([]);
      setMessage(error instanceof Error ? error.message : "Unable to find recommendations. Please try again.");
      setOutcome({ technical: true, suggestions: [] });
    } finally {
      setIsLoading(false);
    }
  }

  function applySuggestedSearch(search: string) {
    setQuery(search);
    setResults([]);
    setMessage("Ready when you are—choose Find Books to explore this idea.");
  }

  return (
    <main>
      {showCompactHeader && <header className="compact-header"><button type="button" className="compact-brand" onClick={returnToTop} aria-label="Return to the top of Resonance"><Image src="/resonance-logo.svg" alt="" width={36} height={40} /><span>Resonance</span></button></header>}
      <section className="hero-shell" aria-labelledby="page-title">
        <SideRipples className="side-ripples side-ripples-left" /><SideRipples className="side-ripples side-ripples-right" />
        <div className="brand-lockup" ref={brandLockupRef}><Image className="hero-logo" src="/resonance-logo.svg" alt="" width={102} height={114} priority /><p className="wordmark">Resonance</p></div>
        <div className="hero-copy"><h1 id="page-title"><span>Stories that echo</span>their world.</h1><p className="intro">Find children’s books that closely reflect their interests, experiences, and emotional needs.</p></div>
        <form className="search-card" onSubmit={submitSearch} noValidate>
          <label htmlFor="experience">What is happening in their world?</label>
          <textarea id="experience" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="For example: She is nervous about being the new kid at school." rows={3} />
          <div className="search-actions"><div className="age-field"><label htmlFor="age">Child’s age <span>(optional)</span></label><select id="age" value={age} onChange={(event) => setAge(event.target.value)}><option value="">Any age</option>{Array.from({ length: 13 }, (_, ageOption) => <option key={ageOption} value={ageOption}>{ageOption} years</option>)}</select></div><button type="submit" disabled={isLoading}>{isLoading ? "Finding books…" : <>Find books <span aria-hidden="true">→</span></>}</button></div>
        </form>
        <div className="suggestions" aria-label="Suggested searches"><span>Try a story about</span>{suggestedSearches.map((search) => <button type="button" key={search} onClick={() => applySuggestedSearch(search)}>{search}</button>)}</div>
      </section>
      <section className="results-shell" aria-labelledby="results-title" aria-live="polite">
        <div className="results-heading"><div><p className="eyebrow">Your book list</p><h2 id="results-title">A place to begin</h2></div><p className="result-message" role="status">{message}</p></div>
        {isLoading ? <div className="empty-state">Gathering a thoughtful selection…</div> : results.length ? (
          <div className="book-grid">
            {results.map((book) => <article className="book-card" key={book.id}>
              <div className="book-spine" aria-hidden="true"><span>{book.title.slice(0, 1)}</span></div>
              <div className="book-details">
                <p className="book-meta">{ageLabel(book)}{book.rating ? ` · ${book.rating}/5` : ""}</p><h3>{book.title}</h3><p className="author">by {book.author}</p><p className="description">{book.description.trim()}</p>
                <p className="reason"><span className="explanation-label">{book.explanationSource === "demo" ? "Demo explanation" : book.explanationSource === "fallback" ? "ML fallback" : "Personalized explanation"}</span>{book.explanation.replace(/^Demo explanation:\s*/, "")}</p>
                <div className="book-actions">
                  <a href={book.purchaseLink} target="_blank" rel="noreferrer">View book <span aria-hidden="true">→</span></a>
                  <a className="library-link" href={worldCatUrl(book)} target="_blank" rel="noreferrer" aria-label={`Find ${book.title} by ${book.author} at a library (opens in a new tab)`}>
                    <svg aria-hidden="true" viewBox="0 0 24 24" focusable="false"><path d="M4 21h16M6 18V9h12v9M5 9h14L12 3 5 9Zm4 2h2v5H9v-5Zm4 0h2v5h-2v-5Z" fill="currentColor" /></svg>
                    <span>Find at a library</span><span className="sr-only"> (opens in a new tab)</span>
                  </a>
                </div>
              </div>
            </article>)}
          </div>
        ) : <div className="empty-state">Your recommendations will appear here after you search.</div>}
      </section>
    </main>
  );
}

function OutcomePanel({ outcome, onRetry, onSuggestion }: { outcome: { state?: string; intentStatus?: IntentStatus; technical?: boolean; suggestions: string[] }; onRetry: () => void; onSuggestion: (value: string) => void }) {
  let title = "Your recommendations will appear here";
  let copy = "Share a feeling, situation, or interest to begin exploring stories.";
  if (outcome.technical) { title = "We couldn’t complete that search."; copy = "Please try again in a moment."; }
  else if (outcome.state === "insufficient_relevance") { title = "Let’s explore another direction."; copy = "We couldn’t find a strong match in our current collection. Try describing a specific feeling, situation, or experience."; }
  else if (outcome.intentStatus === "ambiguous") { title = "Tell us a little more."; copy = "What feeling or experience would you like to explore through stories?"; }
  else if (outcome.intentStatus === "conflicting") { title = "Let’s find a child-focused story."; copy = "Try spooky adventures, mysteries, or stories about facing fears."; }
  else if (outcome.intentStatus === "out_of_scope") { title = "Resonance helps families discover children’s books."; copy = "Share a child’s interest, feeling, or life experience to get started."; }
  const suggestions = outcome.suggestions.length ? outcome.suggestions : (outcome.intentStatus ? suggestedSearches : []);
  return <div className="empty-state outcome-state" role="status"><h2>{title}</h2><p>{copy}</p>{outcome.technical && <button type="button" onClick={onRetry}>Try again</button>}{suggestions.length > 0 && <div className="outcome-actions">{suggestions.map((suggestion) => <button type="button" key={suggestion} onClick={() => onSuggestion(suggestion)}>{suggestion}</button>)}</div>}</div>;
}
