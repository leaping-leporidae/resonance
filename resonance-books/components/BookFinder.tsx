"use client";

import { FormEvent, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import type { AgentRecommendation } from "@/lib/recommendation-workflow";
import type { IntentStatus } from "@/lib/llm/types";
import ResonanceWaves from "@/components/ResonanceWaves";
import SideRipples from "@/components/SideRipples";
import BookRecommendation from "@/components/BookRecommendation";
import BookshelfView from "@/components/BookshelfView";
import { defaultRecommendationView, isRecommendationView, type RecommendationView } from "@/lib/recommendation-view";

const suggestedSearches = ["Starting a new school", "Making friends", "Meeting extended family"];
const viewStorageKey = "resonance-recommendation-view";
const viewChangeEvent = "resonance-recommendation-view-change";

function storedRecommendationView(): RecommendationView {
  try {
    const savedView = window.sessionStorage.getItem(viewStorageKey);
    return isRecommendationView(savedView) ? savedView : defaultRecommendationView(window.innerWidth);
  } catch { return "grid"; }
}

function subscribeToRecommendationView(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(viewChangeEvent, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(viewChangeEvent, onChange);
  };
}

export default function BookFinder() {
  const [query, setQuery] = useState("");
  const [age, setAge] = useState("");
  const [results, setResults] = useState<AgentRecommendation[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [outcome, setOutcome] = useState<{ state?: "insufficient_relevance"; intentStatus?: IntentStatus; technical?: boolean; suggestions: string[] }>({ suggestions: [] });
  const recommendationView = useSyncExternalStore<RecommendationView>(subscribeToRecommendationView, storedRecommendationView, () => "grid");
  const [leavingRecommendationView, setLeavingRecommendationView] = useState<RecommendationView | null>(null);
  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);
  const [showCompactHeader, setShowCompactHeader] = useState(false);
  const brandLockupRef = useRef<HTMLDivElement>(null);
  const viewTransitionTimeout = useRef<number | undefined>(undefined);

  useEffect(() => {
    const brandLockup = brandLockupRef.current;
    if (!brandLockup) return;
    const observer = new IntersectionObserver(([entry]) => setShowCompactHeader(!entry.isIntersecting), { threshold: 0.05 });
    observer.observe(brandLockup);
    return () => observer.disconnect();
  }, []);

  useEffect(() => () => window.clearTimeout(viewTransitionTimeout.current), []);

  function returnToTop() { window.scrollTo({ top: 0, behavior: "smooth" }); }

  async function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedQuery = query.trim();
    if (!trimmedQuery) {
      setResults([]);
      setSelectedBookId(null);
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
      setSelectedBookId(nextResults[0]?.id ?? null);
      setOutcome({ state: payload.state, intentStatus: payload.intent?.status, suggestions: payload.intent?.suggestions ?? [] });
      setMessage(payload.notice ?? (nextResults.length ? `Here are ${nextResults.length} books to explore.` : "No close matches yet. Try a different feeling, event, or a broader age range."));
    } catch (error) {
      setResults([]);
      setSelectedBookId(null);
      setMessage(error instanceof Error ? error.message : "Unable to find recommendations. Please try again.");
      setOutcome({ technical: true, suggestions: [] });
    } finally {
      setIsLoading(false);
    }
  }

  function applySuggestedSearch(search: string) {
    setQuery(search);
    setResults([]);
    setSelectedBookId(null);
    setMessage("");
    setOutcome({ suggestions: [] });
  }

  function changeRecommendationView(nextView: RecommendationView) {
    if (nextView === recommendationView) return;
    window.clearTimeout(viewTransitionTimeout.current);
    setLeavingRecommendationView(recommendationView);
    try { window.sessionStorage.setItem(viewStorageKey, nextView); } catch { /* Optional session-only preference. */ }
    window.dispatchEvent(new Event(viewChangeEvent));
    viewTransitionTimeout.current = window.setTimeout(() => setLeavingRecommendationView(null), 320);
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
      <section className="results-shell" aria-label="Recommendations" aria-live="polite">
        <div className="section-ornament" aria-hidden="true"><span /><ResonanceWaves /><span /></div>
        {message && !(results.length && recommendationView === "bookshelf") && <div className="results-heading"><p className="result-message" role="status">{message}</p></div>}
        {isLoading ? <div className="loading-state" role="status"><div className="loading-mark"><Image src="/resonance-loading-book.svg" alt="" width={58} height={65} /><ResonanceWaves animateSegments /></div><span className="sr-only">Searching for books</span></div> : results.length ? (
          <><div className="results-toolbar"><h2>{recommendationView === "bookshelf" ? "Your bookshelf" : results.length === 1 ? "One book to explore" : `${results.length} books to explore`}</h2><ViewSelector value={recommendationView} onChange={changeRecommendationView} /></div><div className={`recommendation-view-stage ${leavingRecommendationView ? "is-transitioning" : ""}`}>
            {leavingRecommendationView && <div className="recommendation-view recommendation-view--leaving" aria-hidden="true" inert><RecommendationResults view={leavingRecommendationView} books={results} selectedBookId={selectedBookId ?? results[0].id} onSelect={setSelectedBookId} /></div>}
            <div className="recommendation-view recommendation-view--active"><RecommendationResults view={recommendationView} books={results} selectedBookId={selectedBookId ?? results[0].id} onSelect={setSelectedBookId} /></div>
          </div></>
        ) : <OutcomePanel outcome={outcome} onRetry={() => document.querySelector<HTMLButtonElement>(".search-actions button")?.click()} onSuggestion={applySuggestedSearch} />}
      </section>
    </main>
  );
}

function ViewSelector({ value, onChange }: { value: RecommendationView; onChange: (view: RecommendationView) => void }) {
  return <div className={`view-selector view-selector--${value}`} role="group" aria-label="Recommendation view">
    <button type="button" className={value === "bookshelf" ? "is-selected" : ""} aria-pressed={value === "bookshelf"} onClick={() => onChange("bookshelf")}><BookshelfIcon /> <span>Bookshelf</span></button>
    <button type="button" className={value === "grid" ? "is-selected" : ""} aria-pressed={value === "grid"} onClick={() => onChange("grid")}><GridIcon /> <span>Grid</span></button>
  </div>;
}

function RecommendationResults({ view, books, selectedBookId, onSelect }: { view: RecommendationView; books: AgentRecommendation[]; selectedBookId: string; onSelect: (bookId: string) => void }) {
  return view === "bookshelf"
    ? <BookshelfView books={books} selectedBookId={selectedBookId} onSelect={onSelect} />
    : <div className="book-grid">{books.map((book) => <BookRecommendation book={book} key={book.id} />)}</div>;
}

function BookshelfIcon() { return <svg aria-hidden="true" viewBox="0 0 24 24" focusable="false"><path d="M4 5.5h3.5v13H4zm6.25-2h3.5v15h-3.5zm6.25 4h3.5v11h-3.5z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" /></svg>; }
function GridIcon() { return <svg aria-hidden="true" viewBox="0 0 24 24" focusable="false"><rect x="4" y="4" width="6" height="6" rx=".6" fill="none" stroke="currentColor" strokeWidth="1.7" /><rect x="14" y="4" width="6" height="6" rx=".6" fill="none" stroke="currentColor" strokeWidth="1.7" /><rect x="4" y="14" width="6" height="6" rx=".6" fill="none" stroke="currentColor" strokeWidth="1.7" /><rect x="14" y="14" width="6" height="6" rx=".6" fill="none" stroke="currentColor" strokeWidth="1.7" /></svg>; }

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
