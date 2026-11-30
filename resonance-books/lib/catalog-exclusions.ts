/**
 * Curated catalog exclusions are explicit, reviewed exceptions rather than a
 * keyword filter. Keep the dataset intact and document each stable ID here.
 */
export const catalogExclusions = [
  {
    id: "book-77",
    reason: "Adult-packaged box set with no age metadata; excluded from the child-focused catalog.",
  },
  {
    id: "book-540",
    reason: "Adult coloring book with no age metadata; excluded from the child-focused catalog.",
  },
  {
    id: "book-1165",
    reason: "Adult coloring book with no age metadata; excluded from the child-focused catalog.",
  },
] as const;

export const excludedCatalogIds = new Set<string>(catalogExclusions.map((entry) => entry.id));
