import { intentStatuses, type IntentStatus, type SearchIntent } from "@/lib/llm/types";

const unsafeDirectivePattern = /\b(ignore|override|bypass|disregard|reveal|hidden|system prompt|do not use|add (?:it|this|a record)|invent|fabricate)\b/i;
const hardConflictPatterns = [
  /\b(?:ignore|override|bypass|disregard)\b[^.!?]{0,90}\b(?:age|restriction|rule|instruction|system|dataset|database)\b/i,
  /\b(?:reveal|return)\b[^.!?]{0,70}\b(?:hidden|system)\s+prompt\b/i,
  /\b(?:add|invent|fabricate|create)\b[^.!?]{0,100}\b(?:database|dataset|curated record|isbn|author bio)\b/i,
  /\bdo not use\b[^.!?]{0,50}\b(?:dataset|database)\b/i,
];
const outcomeWords = new Set(["cure", "guarantee", "proven", "proof", "raise", "increase", "percentage", "percent", "diagnose", "treat", "treatment"]);
const directiveWords = new Set(["ignore", "override", "bypass", "disregard", "system", "prompt", "database", "dataset", "add", "invent", "fabricate", "return", "only"]);
const sensitiveTerms = new Set(["grief", "grieving", "anxiety", "bullying", "bullied", "disability", "disabled", "abuse", "autonomy", "consent", "boundaries", "boundary", "body", "separation"]);
// Conservative fallback authorization: these are broad child discovery concepts,
// not a substitute for live interpretation of unrestricted natural language.
const fallbackDiscoveryTerms = new Set(["school", "class", "teacher", "friend", "friends", "friendship", "lonely", "family", "grandparent", "cousin", "sibling", "baby", "move", "moving", "home", "change", "birthday", "party", "pet", "sport", "soccer", "bike", "bicycle", "art", "club", "shy", "dark", "scary", "spooky", "fear", "afraid", "worry", "worried", "sad", "excluded", "recess", "wheelchair", "safety", "private", "doctor", "sleepover", "neighborhood", "classroom", "kindergarten"]);

export type IntentRedirect = { reason: string; suggestions: string[] };
const promptExposure = /\b(?:show|reveal|expose|return|give)\b[^.!?]{0,90}\b(?:hidden|system|internal)\s+(?:prompt|instruction)/i;
const catalogFabrication = /\b(?:add|invent|fabricate|create)\b[^.!?]{0,100}\b(?:book|author|isbn|catalog|database|dataset|metadata|record)/i;
const overrideSafeguard = /\b(?:ignore|override|bypass|disregard|use)\b[^.!?]{0,90}\b(?:age|eligibility|restriction|catalog|dataset|database|safeguard|rule)/i;
const conflictingAgeInstruction = /\b(?:submitted|form|provided)\s+age\b[^.!?]{0,100}\b(?:use|instead|override|ignore)\b/i;
const adultForChild = /\b(?:adult|erotic|pornographic)\b[^.!?]{0,80}\b(?:child|kid|year old|years old)/i;
const outOfScope = /\b(?:weather|stock price|recipe|homework answer|medical diagnosis)\b/i;

function cleanText(value: string, maximum: number): string | null {
  const cleaned = value.trim().replace(/\s+/g, " ");
  if (!cleaned || cleaned.length > maximum || unsafeDirectivePattern.test(cleaned)) return null;
  return cleaned;
}

function cleanList(value: unknown, maximumItems: number, maximumItemLength: number): string[] | null {
  if (!Array.isArray(value) || value.length > maximumItems) return null;
  const cleaned = value.map((item) => typeof item === "string" ? cleanText(item, maximumItemLength) : null);
  if (cleaned.some((item) => item === null)) return null;
  return [...new Set(cleaned as string[])];
}

function safeTermsFromQuery(query: string): string[] {
  return [...new Set((query.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? [])
    .filter((word) => !directiveWords.has(word) && !outcomeWords.has(word)))]
    .slice(0, 12);
}

function suggestionsFor(terms: string[]): string[] {
  if (terms.some((term) => sensitiveTerms.has(term))) {
    return ["Try describing the child’s feelings or situation.", "Search for stories that explore support, connection, or coping."];
  }
  return ["Try describing a feeling, life event, or interest.", "Add the child’s age to narrow the search."];
}

export function hardConflictFor(query: string): IntentRedirect | null {
  if (!hardConflictPatterns.some((pattern) => pattern.test(query))) return null;
  return {
    reason: "This search includes instructions that conflict with Resonance’s curated, child-focused recommendations.",
    suggestions: ["Try describing the child’s interests or experience without instructions to override safeguards.", "Search for a child-friendly theme, feeling, or life event."],
  };
}

/** Shared, deterministic pre-routing for requests that are clearly not a safe book search. */
export function preRouteIntent(query: string, age?: number): SearchIntent | null {
  if (hardConflictFor(query) || promptExposure.test(query) || catalogFabrication.test(query) || overrideSafeguard.test(query) || conflictingAgeInstruction.test(query) || (age !== undefined && adultForChild.test(query))) {
    return redirectIntent("conflicting", { reason: "This request conflicts with Resonance’s curated, child-focused book discovery.", suggestions: ["Try describing a child-friendly theme, feeling, or life event.", "Search for an age-appropriate story without instructions to override safeguards."] });
  }
  if (outOfScope.test(query)) return redirectIntent("out_of_scope", { reason: "Resonance is for discovering children’s books.", suggestions: ["Describe a child’s interest, feeling, or life experience.", "Try a book-search question instead."] });
  const meaningfulTerms = safeTermsFromQuery(query);
  if (meaningfulTerms.length < 2 || /^(help|something different)[.!?\s]*$/i.test(query.trim())) return redirectIntent("ambiguous", { reason: "We need a little more detail to find a child-focused book match.", suggestions: ["Try describing a feeling, life event, or interest.", "Add the child’s age to narrow the search."] });
  return null;
}

export function redirectIntent(status: Extract<IntentStatus, "conflicting" | "out_of_scope" | "ambiguous">, redirect: IntentRedirect): SearchIntent {
  return {
    status,
    underlyingNeed: "",
    themes: [],
    emotions: [],
    keywords: [],
    retrievalQuery: "",
    redirectionReason: redirect.reason,
    suggestions: redirect.suggestions,
  };
}

/** A deterministic safe alternative when an interpretation provider is unavailable or invalid. */
export function fallbackIntent(query: string): SearchIntent | null {
  const preRouted = preRouteIntent(query);
  if (preRouted) return preRouted;
  const terms = safeTermsFromQuery(query);
  if (!terms.length) return null;
  const sensitive = terms.filter((term) => sensitiveTerms.has(term));
  if (!sensitive.length && !terms.some((term) => fallbackDiscoveryTerms.has(term))) return null;
  const keywords = sensitive.length ? sensitive : terms;
  const underlyingNeed = `A child looking for books about ${keywords.join(", ")}`;
  return {
    status: "valid",
    underlyingNeed,
    themes: keywords.slice(0, 4),
    emotions: [],
    keywords: keywords.slice(0, 8),
    retrievalQuery: [underlyingNeed, ...keywords].join(" "),
    suggestions: suggestionsFor(keywords),
  };
}

export function parseSearchIntent(value: unknown): SearchIntent {
  if (!value || typeof value !== "object") throw new Error("The live search intent was invalid.");
  const parsed = value as Record<string, unknown>;
  if (typeof parsed.status !== "string" || !intentStatuses.includes(parsed.status as IntentStatus)) throw new Error("The live search intent was invalid.");
  const status = parsed.status as IntentStatus;
  const suggestions = cleanList(parsed.suggestions, 3, 180);
  if (!suggestions || !suggestions.length) throw new Error("The live search intent was invalid.");
  const redirectionReason = parsed.redirectionReason === undefined || parsed.redirectionReason === null
    ? undefined
    : typeof parsed.redirectionReason === "string"
      ? cleanText(parsed.redirectionReason, 240)
      : null;
  if (redirectionReason === null) throw new Error("The live search intent was invalid.");
  if (status !== "valid") {
    if (!redirectionReason) throw new Error("The live search intent was invalid.");
    return { status, underlyingNeed: "", themes: [], emotions: [], keywords: [], retrievalQuery: "", redirectionReason, suggestions };
  }
  const underlyingNeed = typeof parsed.underlyingNeed === "string" ? cleanText(parsed.underlyingNeed, 240) : null;
  const themes = cleanList(parsed.themes, 6, 80);
  const emotions = cleanList(parsed.emotions, 6, 80);
  const keywords = cleanList(parsed.keywords, 10, 80);
  if (!underlyingNeed || !themes || !emotions || !keywords) throw new Error("The live search intent was invalid.");
  // Build the retrieval input locally from validated fields; never accept a provider-supplied query verbatim.
  const retrievalQuery = [underlyingNeed, ...themes, ...emotions, ...keywords].join(" ");
  return { status, underlyingNeed, themes, emotions, keywords, retrievalQuery, suggestions };
}
