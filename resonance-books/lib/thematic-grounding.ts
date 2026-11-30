export type GroundingType = "direct" | "controlled_thematic" | "unsupported";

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

export function hasGroundedWording(text: string, term: string, type: GroundingType): boolean {
  const textTokens = tokens(text);
  if ([...tokens(term)].some((word) => textTokens.has(word))) return true;
  return type === "controlled_thematic" && groups(term).some((group) => controlledThemeGroups.find((item) => item.id === group)!.words.some((word) => textTokens.has(word)));
}
