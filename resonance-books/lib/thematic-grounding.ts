export type GroundingType = "direct" | "controlled_thematic" | "unsupported";
export type ThematicSupport = { term: string; excerpt: string; groundingType: Exclude<GroundingType, "unsupported"> };

type ThemeGroup = { id: string; words: string[] };

// A deliberately small, reviewed vocabulary for childhood-experience relationships.
// These groups are contextual signals, not interchangeable search terms.
export const controlledThemeGroups: ThemeGroup[] = [
  { id: "connection", words: ["friend", "friendship", "belonging", "social", "connection", "acceptance", "inclusion", "excluded"] },
  { id: "separation", words: ["separation", "apart", "goodbye", "away", "missing", "loved"] },
  { id: "grief", words: ["grief", "grieving", "loss", "lost", "remembrance", "remember"] },
  { id: "school", words: ["school", "class", "classroom", "teacher", "new", "unfamiliar"] },
  { id: "confidence", words: ["confidence", "confident", "strength", "strengths", "self-belief", "brave"] },
  { id: "transition", words: ["change", "moving", "move", "transition", "family", "home"] },
  { id: "uncertainty", words: ["fear", "afraid", "nervous", "anxiety", "uncertainty", "worried", "unfamiliar"] },
];

const allowedPairs = new Set(["connection|school", "connection|transition", "connection|uncertainty", "separation|grief", "separation|uncertainty", "grief|transition", "school|uncertainty", "school|confidence", "confidence|uncertainty", "connection|confidence", "transition|uncertainty"]);
const stop = new Set(["about", "after", "and", "book", "child", "children", "description", "from", "into", "story", "that", "the", "their", "this", "with"]);

function tokens(value: string) { return new Set((value.toLowerCase().match(/[\p{L}\p{N}-]{3,}/gu) ?? []).filter((word) => !stop.has(word))); }
function groups(value: string) { const words = tokens(value); return controlledThemeGroups.filter((group) => group.words.some((word) => words.has(word))).map((group) => group.id); }

export function classifyThematicGrounding(excerpt: string, term: string): GroundingType {
  const evidenceTokens = tokens(excerpt);
  if ([...tokens(term)].some((word) => evidenceTokens.has(word))) return "direct";
  for (const evidenceGroup of groups(excerpt)) for (const termGroup of groups(term)) {
    if (evidenceGroup === termGroup || allowedPairs.has([evidenceGroup, termGroup].sort().join("|"))) return "controlled_thematic";
  }
  return "unsupported";
}

function descriptionSentences(description: string) {
  const cleaned = description.trim().replace(/\s+/g, " ");
  return (cleaned.match(/[^.!?]+[.!?]+|[^.!?]+$/g) ?? [cleaned]).map((part) => part.trim()).filter(Boolean);
}

/** Finds a documented, direct or reviewed thematic connection using the full catalog description. */
export function findThematicSupport(description: string, intent: { themes: string[]; emotions: string[]; keywords: string[] }): ThematicSupport | undefined {
  const terms = [...intent.themes, ...intent.emotions, ...intent.keywords]
    .map((term) => term.trim()).filter(Boolean)
    .filter((term, index, values) => values.findIndex((candidate) => candidate.toLowerCase() === term.toLowerCase()) === index);
  const sentences = descriptionSentences(description);
  for (const groundingType of ["direct", "controlled_thematic"] as const) {
    for (const term of terms) for (const excerpt of sentences) {
      if (classifyThematicGrounding(excerpt, term) === groundingType) return { term, excerpt, groundingType };
    }
  }
  return undefined;
}
