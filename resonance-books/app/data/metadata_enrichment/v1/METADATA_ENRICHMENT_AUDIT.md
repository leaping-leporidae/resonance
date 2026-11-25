# Resonance Metadata Enrichment Audit (v1)

## Scope

This is an offline metadata audit. It does not modify the Resonance catalog, book IDs,
descriptions, age ranges, purchase links, TF-IDF model, recommendation ranking, LLM
workflow, or existing WorldCat title-and-author fallback. It makes **zero** Open
Library API requests and downloads no Open Library dump.

## Sources reviewed

- Current Resonance catalog: `app/data/books_cleaned.json` (1,200 records).
- Preserved prior Goodreads cross-dataset review snapshot: `app/data/metadata_enrichment/v1/goodreads_resonance_match_review_v1.csv`.
  The original 81 MB Goodreads export was inspected during the audit but is not kept
  on this feature branch. The snapshot retains the 73 reviewed match candidates and
  their Goodreads identifiers, title/author, edition, and ISBN values.
- Prior Goodreads cross-dataset preview: `add-dataset:resonance-books/app/data/goodreads_integration/merge_preview_v1/goodreads_resonance_match_review_v1.csv`. That preview
  classified 8 of 73 candidates as `confirmed_same_book`; 27 were possible and 38
  required review. Only the eight prior human-confirmed records are eligible for
  automatic ISBN enrichment here.

## Results

| Measure | Count |
| --- | ---: |
| Resonance records audited | 1,200 |
| Reliable edition-level Goodreads matches | 8 (0.67%) |
| Validated ISBN-10 values | 8 |
| Validated ISBN-13 values | 8 |
| Ambiguous prior candidates retained for review | 66 |
| Unmatched records | 1,126 |
| Open Library requests made | 0 |

All 8 automatic assignments have a prior `confirmed_same_book` decision,
ISBN/title-author evidence in the prior preview, and a Goodreads ISBN that passes
checksum validation. ISBNs identify editions, so these are recorded as
`edition_level`; no title/author-only candidate is treated as an edition match.

The 66 review rows are counted by Resonance runtime ID, while the earlier
preview's 64 held records were counted by Goodreads record. A title/author candidate
can relate to more than one Resonance record, so these counts are not expected to be
identical; none of the review rows receives an ISBN assignment.

## Enrichment file

`resonance_metadata_enrichment_v1.csv` is keyed by the current stable runtime IDs
(`book-0` through `book-1199`). It preserves blank Open Library identifiers
until a separately reviewed lookup establishes them. The fields `metadata_source`,
`provenance`, `match_confidence`, `review_status`, and `review_reason` make every
decision traceable.

## Official Open Library guidance reviewed

- [API usage, rate limits, and bulk-access guidance](https://openlibrary.org/developers/api)
- [Search API](https://openlibrary.org/dev/docs/api/search)
- [Covers API](https://openlibrary.org/dev/docs/api/covers)
- [Monthly data dumps](https://openlibrary.org/developers/dumps)

## Open Library approach (recommended, not implemented)

For a small human-initiated request, use `search.json` with narrow title/author fields
and a minimal `fields` list, cache the response, identify Resonance in the User-Agent,
and present an ambiguous result for review instead of automatically selecting it.
Search returns work-level records by default; request matching editions only after a
work is established so work IDs (`OL...W`) remain distinct from edition IDs
(`OL...M`).

For public cover display, use the Covers API source URL rather than downloading or
proxying images. Prefer a validated edition ISBN or confirmed edition OLID; otherwise
use a confirmed cover ID. Add `?default=false` when the application later needs to
detect a missing cover. Do not bulk-call the Covers API: its documentation says it is
for public-facing display, not crawling, and identifier lookups other than CoverID and
OLID are rate limited.

For catalog-scale enrichment, do not loop over the API. Open Library recommends its
monthly editions/works dumps for bulk access. The current editions dump is documented
at roughly 9.2 GB and the works dump at roughly 2.9 GB, so stage the import in a local
analytical store (for example DuckDB), match validated ISBNs first, and retain dump
date/revision and match evidence as provenance.

## Recommended next steps

1. Review the 66 records marked `needs_review`; leave their ISBN and Open
   Library fields blank unless the specific edition is confirmed.
2. Approve this sidecar file before making it available to the application.
3. For a limited pilot, make on-demand, cached Open Library requests only after a
   caregiver views a record; use a truthful User-Agent and respect the published rate
   limits.
4. For broad coverage, use a monthly dump-based batch job—not bulk API calls—and keep
   the enrichment sidecar versioned separately from the recommendation catalog.
5. Only then add cover rendering, including a source credit/link strategy and a
   reliable missing-image fallback.

## Known limitations

- The current Resonance JSON schema has no ISBN column. The eight verified identifiers
  come solely from confirmed Goodreads edition matches; this audit does not infer ISBNs
  from title/author text or purchase URLs.
- Goodreads ISBNs and community metadata are bibliographic leads, not proof of a
  universal work-level identity. A valid ISBN confirms its checksum, not the quality of
  an unreviewed cross-catalog match.
- No Open Library work, edition, or cover IDs are filled because no lookup or dump
  match has been performed.
