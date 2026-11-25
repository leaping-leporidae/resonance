# Open Library Cover-Focused Offline Enrichment Feasibility

## Recommendation

Use the **works dump plus authors dump only** for a one-time, offline,
cover-focused matching process. Do not download the editions dump for the first cover
pilot. Emit a small static sidecar keyed by Resonance book ID and use direct medium
Open Library cover URLs in production.

This reduces the planned raw metadata download from roughly 12.1 GB compressed
(editions + works) to roughly **3.4 GB compressed** (works + authors), based on Open
Library's published approximate dump sizes. It avoids runtime metadata search while
preserving a human-review gate for uncertain matches.

## Evidence from Open Library's data model

The official [work schema](https://github.com/internetarchive/openlibrary-client/blob/master/olclient/schemata/work.schema.json)
defines both:

- `authors`: an array of author-role entries that reference Open Library author keys;
  and
- `covers`: an array of numeric cover IDs.

The works dump therefore supplies the work ID, title, author references, and
work-level cover IDs. The authors dump supplies canonical author names for those
author references. Together, they can support normalized title-and-author matching
without ISBN or edition records.

The Covers API supports direct cover-ID URLs in the form
`https://covers.openlibrary.org/b/id/{coverId}-M.jpg?default=false`. Its guidance
recommends `covers.openlibrary.org` source URLs for public-facing pages, says medium
(`M`) is suitable for detail display, and asks consumers not to crawl the Covers API.

## What this approach can and cannot establish

| Question | Works + authors answer |
| --- | --- |
| Does a matching Open Library work exist? | Yes, when title and author evidence is unique enough. |
| Can a work-level representative cover ID be found? | Yes, when the work has a positive `covers` value. |
| Can a direct Open Library cover URL be derived? | Yes, from a confirmed cover ID. |
| Can the exact ISBN/edition behind an existing purchase link be confirmed? | No; that requires edition data. |
| Can it guarantee that the cover is the same commercial edition shown by a retailer? | No; work-level covers may represent a different edition. |
| Can every Resonance title be matched safely? | No; translations, retellings, common titles, multiple authors, and series variants remain review cases. |

The proposed result is a representative cover for a confirmed **work**, not an
edition-accurate product image. This is appropriate for a recommendation card only if
that limitation is accepted and a mismatch/placeholder policy is retained.

## Smaller official sources considered

| Source | Approximate size | Title/author → cover mapping? | Decision |
| --- | ---: | --- | --- |
| Works dump | ~2.9 GB | Yes, with author IDs and `covers` values | Required |
| Authors dump | ~0.5 GB | Resolves author IDs to names | Required for reliable offline name matching |
| Editions dump | ~9.2 GB | Yes, with ISBN/edition precision | Omit from first cover-only pass |
| Covers metadata dump | ~70 MB | No; it contains cover ID, dimensions, and creation data—not work/title/author associations | Not sufficient |
| Historical cover archives | Large, fragmented | Images, not reliable current bibliographic matching | Do not use |

There is no documented smaller, current official export that maps title + author to
cover ID. The works dump is the smallest official source that carries the necessary
work and cover relationship. The authors dump is needed to convert work author keys
into names for matching.

## Existing metadata reuse

- The original 1,200-record Resonance catalog has no cover fields.
- The retained Goodreads review snapshot includes cover URLs for all eight prior
  `confirmed_same_book` edition matches. These are useful **match evidence**, but they
  are not Open Library metadata and should not become production image URLs without a
  separate source/rights decision.
- The eight checksum-valid ISBN pairs remain high-confidence seeds for a later
  edition-level validation pass. They are not required for this work-level cover pilot.

No new books will be added, and no existing book record will be overwritten.

## Static sidecar design

Create a future `resonance_openlibrary_covers_v1.json` with exactly one row per
existing Resonance ID:

| Field | Rule |
| --- | --- |
| `bookId` | Existing `book-*` ID; immutable. |
| `openLibraryWorkId` | Confirmed `OL...W`; empty for review/unmatched rows. |
| `coverId` | Positive cover ID from the confirmed work; empty otherwise. |
| `coverUrl` | `https://covers.openlibrary.org/b/id/{coverId}-M.jpg?default=false`; empty without a confirmed cover. |
| `matchConfidence` | `high`, `medium`, `low`, or `none`. |
| `reviewStatus` | `verified`, `needs_review`, or `unmatched`. |
| `metadataProvenance` | Dump date, work revision, matched author ID(s), normalized match evidence, and selection rule. |

Do not add ISBN or edition fields to this cover-focused artifact. Keep the existing
ISBN enrichment sidecar separate so edition facts cannot be confused with work-level
cover facts.

## Offline matching procedure

1. Build a normalized map of the 1,200 Resonance titles and authors in memory.
2. Stream the authors dump once and retain only author IDs whose normalized names can
   match a Resonance author; preserve aliases only as evidence.
3. Stream the works dump once. Retain a candidate only when its normalized title and
   at least one resolved author match the Resonance record.
4. Automatically mark a candidate `verified` only when one work is uniquely matched,
   has a positive cover ID, and has no conflicting title/author evidence.
5. Route multiple matches, absent covers, translations, series/collection conflicts,
   and title-only candidates to `needs_review`. Keep them blank in the production
   sidecar.
6. Generate a review CSV before copying only approved `verified` rows into the static
   sidecar.

This remains memory-bounded: one decompressed line is parsed at a time, raw dumps stay
compressed, processing uses one worker, and only candidate rows are written to local
checkpoints outside the repository.

## Comparison: offline dumps vs. cached on-demand lookup

| Approach | Strengths | Costs and risks | Verdict |
| --- | --- | --- | --- |
| Offline works + authors, static sidecar | One controlled download; no runtime matching; deterministic review; small Vercel artifact | ~3.4 GB initial download and several hours of streaming; cover is work-level | **Recommended** |
| Cached on-demand Search API lookup | No local dump; can resolve an occasional human-requested exception | Adds API dependency, cache persistence, User-Agent/rate-limit handling, failure states, and potentially inconsistent edition selection | Use only as a manual exception tool, not production behavior |
| One request per card/result | Easy to prototype | Conflicts with the goal of avoiding repetitive requests and risks turning Search into a backend | Do not implement |

Open Library's API guidance says the service is not intended as a third-party data
backend, asks bulk users to use monthly dumps, and asks callers to cache responses and
identify themselves. A limited manual-review exception could be compliant if it is
human-initiated, cached, and rate-limited; it should never automatically fire for all
1,200 records.

## Limitations and approval gate

- Work covers are representative, not edition-specific. The UI should use a local
  placeholder when the static sidecar has no approved cover.
- A direct cover URL is still an external image request at render time, though it is
  not a metadata Search API dependency. Use `loading="lazy"`, a local fallback, and
  `?default=false`.
- Dump sizes and field completeness change monthly; confirm the published sizes and
  available free disk immediately before any approved download.
- Do not download works/authors dumps, cover archives, or images; do not make API
  calls; and do not change application code until the user approves the offline pilot.
