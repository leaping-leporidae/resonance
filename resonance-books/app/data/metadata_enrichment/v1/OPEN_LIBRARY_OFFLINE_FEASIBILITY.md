# Open Library Offline Metadata Enrichment Feasibility Report

## Decision

Use a **one-time offline enrichment process** to produce a small, versioned metadata
sidecar keyed by existing Resonance IDs. Production should read that local sidecar and
render direct `covers.openlibrary.org` image URLs. It should not make Open Library
Search API calls at runtime.

This preserves Vercel simplicity: no API key, background queue, cache database, or
runtime matching service. It also follows Open Library's guidance not to use its API as
a bulk data backend.

## Current starting point

The existing `resonance_metadata_enrichment_v1.csv` contains 1,200 stable Resonance
IDs. Eight have prior human-confirmed Goodreads edition matches and checksum-valid
ISBN-10/ISBN-13 pairs. Sixty-six are explicitly held for review, and 1,126 have no
safe match. It contains no Open Library IDs or cover IDs, and this proposal does not
change that yet.

## Official guidance reviewed

- [Open Library API guidance](https://openlibrary.org/developers/api) says the API is
  not intended as a third-party data backend, asks bulk users to use monthly dumps,
  and requests an identifying User-Agent and caching for regular API use.
- [Data dumps](https://openlibrary.org/developers/dumps) are monthly, line-oriented
  tab-separated records with JSON payloads. The documented current approximate sizes
  are 9.2 GB for editions, 2.9 GB for works, and 0.5 GB for authors.
- [Covers API guidance](https://openlibrary.org/dev/docs/api/covers) says not to crawl
  the covers endpoint and recommends direct `covers.openlibrary.org` source URLs for
  public-facing pages. Medium (`M`) is the documented details-page size.
- [Open Library licensing guidance](https://openlibrary.org/developers/licensing) says
  Internet Archive asserts no new proprietary rights in the database, but warns that
  existing rights issues may apply to individual contributions and jurisdictions.

## Offline enrichment feasibility

### Required datasets

| Objective | Minimum source | Why |
| --- | --- | --- |
| Confirm known ISBNs; recover edition OLID and cover ID | Editions dump | Edition records contain identifiers, work links, and edition-specific metadata. |
| Resolve work ID; improve title/author matching | Works dump | Works group editions and carry work-level title/author relationships. |
| Resolve an author OLID to a canonical name | Authors dump, only if needed | Author records provide canonical author metadata; they are not necessary when a verified edition already supplies a reliable author reference. |
| Obtain actual image binaries | Not recommended | Cover archives are separate historical Archive.org material, not a small current matching dataset. |

The practical first pass is **editions + works** (about 12.1 GB compressed). Add the
authors dump only if work/edition author keys cannot be reconciled through retained
title/author evidence. This is a local processing requirement, not a Git or Vercel
deployment requirement.

### Storage and processing

- Keep downloaded `.txt.gz` dumps outside the repository and out of Vercel build
  inputs. Allocate at least 15 GB for compressed files plus working space and a local
  SQLite/DuckDB index; several times the compressed size may be needed if materializing
  broad tables.
- Full decompression is unnecessary. Dump rows are line-oriented, so a streaming gzip
  reader can parse one record at a time and write only candidate matches to a local
  database or small CSV.
- A two-pass process stays memory-bounded: first index the 1,200 normalized
  title/author pairs and eight known ISBNs; then scan edition records, retaining only
  ISBN/title candidates; finally scan only the required work/author relationships.
- DuckDB can query compressed tab-separated dumps incrementally. A simple Python gzip
  reader is also sufficient for this catalog size because the in-memory match index is
  tiny.

### Matching policy

1. **Edition-level, high confidence:** exact checksum-valid ISBN match plus normalized
   title/author agreement. Save edition `OL...M`, work `OL...W`, cover ID, ISBN pair,
   and dump revision/date.
2. **Work-level, review required:** normalized title plus a compatible normalized
   author, with no edition ISBN confirmation. Save candidate work ID only in a review
   artifact; do not assign an edition, ISBN, or cover automatically.
3. **Ambiguous:** multiple plausible works/editions, conflicting authors, language,
   publisher, year, or title variants. Preserve candidates and evidence, but leave the
   production sidecar blank.
4. **Unmatched:** retain empty fields. Never manufacture an identifier from a title
   match alone.

Author identifiers are relationship data, not proof of an edition. Retain an author
OLID only as matching provenance; do not treat it as a replacement for the edition
identifier used to select a cover.

### Is there a smaller official bulk source?

No documented small, current official subset provides all of ISBNs, edition OLIDs,
work links, and cover IDs. The authors dump is smaller but cannot solve edition or
cover matching. The Covers documentation points to historical Archive.org cover
archives and notes that rolling monthly cover dumps do not exist. The 73-record
Goodreads review snapshot is useful evidence, but cannot supply Open Library IDs.

## Architecture proposal

### Offline artifact

Create a future `resonance_openlibrary_metadata_v1.json` (or CSV) with one row per
existing `book-*` ID. Keep it separate from `books_cleaned.json`.

| Field | Meaning |
| --- | --- |
| `bookId` | Existing Resonance runtime ID; never regenerated. |
| `openLibraryWorkId` | Confirmed `OL...W`, otherwise empty. |
| `openLibraryEditionId` | Confirmed edition `OL...M`, otherwise empty. |
| `isbn10`, `isbn13` | Checksum-valid edition identifiers only. |
| `coverId` | Confirmed Open Library cover ID, otherwise empty. |
| `coverUrl` | Derived direct URL, preferably `https://covers.openlibrary.org/b/id/{coverId}-M.jpg?default=false`; edition OLID or ISBN is an acceptable verified fallback. |
| `metadataSource` | `openlibrary_monthly_dump` plus dump date/version and any corroborating Goodreads evidence. |
| `matchConfidence` | `high`, `medium`, `low`, or `none`. |
| `reviewStatus` | `verified`, `needs_review`, or `unmatched`. |
| `matchEvidence` | Compact machine-readable match evidence and source record IDs. |

### Production behavior after approval

- Import only this lightweight sidecar with the application catalog.
- Display `coverUrl` with `loading="lazy"` and `sizes` appropriate to the two-column
  card layout. Use medium (`M`) cover URLs, as Open Library documents this size for
  detail display.
- On a failed image or an intentionally empty `coverUrl`, render a local branded
  placeholder. Use `?default=false` so a missing cover produces a detectable 404
  rather than an ambiguous blank image.
- Keep WorldCat and purchase links exactly as they are. WorldCat can use verified ISBN
  when available and retain its title/author fallback for all other books.
- Add a small courtesy Open Library acknowledgement/link in a suitable site footer or
  metadata note, as encouraged by the Covers documentation.

This architecture has external image delivery at render time, but no runtime metadata
lookup, matching, or repeated Search API dependency.

## Comparison

| Option | Compliance and operations | Data quality | Deployment impact | Recommendation |
| --- | --- | --- | --- | --- |
| Offline dumps + static sidecar + direct cover URLs | Aligns with bulk guidance; repeat only for deliberate refreshes | High when ISBN/edition evidence is required; ambiguous rows can stay blank | Small JSON/CSV in app; external images lazy-load | **Recommended** |
| On-demand Search API lookup | Suitable only for low-volume human-initiated exceptions; needs cache, User-Agent, rate handling | Query ranking may choose the wrong edition | Adds runtime network/error/cache complexity | Avoid as the primary path |
| Local cover-image archives | Requires significant archive handling and rights review | Can serve images locally once sourced | Large binary storage, deployment and cache burden | Do not use |

## Local image-storage assessment

Open Library's Covers documentation directs public sites to use its source URLs and
says the Covers API is for display rather than bulk download. Its historical Archive.org
cover collections are partitioned into many archives; the dumps documentation says
rolling cover dumps do not exist and notes some cover archives are unavailable.

Storing actual cover binaries locally is not recommended because:

- it does not remove the need to verify that a cover matches the exact edition;
- cover-image copyright/redistribution rights may exist even when catalog metadata is
  open, and Open Library's licensing page specifically cautions about existing rights;
- archive availability and completeness are variable;
- cover binaries would create an unnecessarily large Git repository and Vercel build/
  deployment payload; and
- it conflicts with the Covers documentation's preferred public-facing usage model.

Do not download, vendor, or redistribute cover archives without a separate rights and
hosting decision.

## Recommendation and approval gate

Approve a controlled offline enrichment job only if local disk space is available for
the editions and works dumps and the resulting static sidecar will be human-reviewed.
Keep the current eight verified Goodreads ISBN pairs as high-confidence seed records.
Do not fetch data, modify application code, or add cover rendering until that approval.
