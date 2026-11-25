# Open Library offline cover matching v2

## Outcome

V2 preserves the v1 candidate files and uses the same October 2026 official compressed Open Library author and work dumps. It made no API calls and fetched no cover images. The v2 output retains all positive cover IDs for every candidate work and makes no production-sidecar decisions.

| Measure | V1 | V2 |
| --- | ---: | ---: |
| Records with one or more work candidates | 322 | 762 |
| Records with any candidate cover ID | 282 | 630 |
| High-confidence single work matches with cover IDs | 138 | 138 |
| Multi-work ambiguous matches | 155 | 327 |
| Single matched works without cover IDs | 29 | 111 |
| Unmatched records | 878 | 438 |
| Processing time | 4m36s | 6m17s |

The 440 records newly recovered from v1’s unmatched set are not blanket approvals: 211 are review cases, 164 are single candidate-cover cases pending visual review, and 65 are matched works without a cover ID. The unchanged high-confidence count is intentional: v2 broadens discovery without lowering the automatic-acceptance bar.

## Matching tiers

V2 requires a resolved full author identity for every work candidate. It recognizes canonical names, initials/punctuation variants, reversed full-name order, and official author-record alternate names. It does not use surname-only matching. Title evidence is ordered as exact normalized title, recognized series annotation removal, controlled main-title/subtitle variation, explicit work metadata alternate title, then author-corroborated fuzzy title similarity. Fuzzy matches always receive `needs_review`.

Newly recovered unique title evidence includes 217 controlled subtitle cases, 26 fuzzy author-corroborated cases, 26 series-annotation cases, two work-metadata alternate-title cases, and nine exact-title matches enabled by improved author identity matching. The remaining 160 recovered records are ambiguous candidates, deliberately without a chosen title tier.

Examples: `The Deep End (Diary of a Wimpy Kid Book 15)` / Jeff Kinney is recovered through work-supported alternate-title metadata; `Harry Potter Paperback Box Set (Books 1-7)` / J. K. Rowling is a fuzzy-author-corroborated match but remains a no-cover collection candidate; `My First Learn to Write Workbook...` / Crystal Radke is a controlled-subtitle match retained for review.

## Diagnostics

These counts are diagnostic outcomes, not all mutually exclusive root causes:

- 19 `no_matching_author_identity`: no full-name/alias identity was found in the authors dump for the catalog author. This is confirmed dump evidence, not proof the author has no Open Library record.
- 302 `no_matching_title_for_resolved_author`: an author identity appeared on one or more works, but none met a v2 title tier. This confirms the attempted author resolution; causes such as alternate publication titles, adaptations, or catalog title differences remain hypotheses without edition data.
- 117 `title_match_with_conflicting_author`: a controlled title match exists in the works dump, but the work’s author IDs do not support the catalog author. This confirms a title collision/conflict; it is not a match.
- 327 `multiple_plausible_work_matches`: multiple author-supported work candidates were found. Duplicate Open Library work records are a plausible explanation, but the dump alone does not safely establish that they are the same story.
- 111 `correct_work_without_cover_ids`: one supported work candidate exists but its work record has no positive cover ID.
- 138 `high_confidence_work_with_cover_ids`: exact normalized title plus canonical/initial/punctuation author support, one work candidate, and at least one positive cover ID.

Unicode, punctuation, and initials are confirmed addressed by v2 normalization. Pseudonyms are only confirmed when an official author dump alternate-name field supports the catalog name. Multiple contributors are preserved from each work’s author-key list; absent contributor parsing in the original single-author catalog remains a limitation.

## Reading category and ID validation

The original 1,200-row Resonance JSON has no original reading-level label. V2 therefore records `not_available_in_source` for all entries rather than inferring categories from descriptions or ages. It asserts the current authoritative application mapping in `lib/books.ts` (`book-${index}`) and verifies that the output contains exactly 1,200 unique IDs matching that mapping.

## Review artifact

`openlibrary_cover_review_sample_v2.csv` contains 36 rows: successful candidates, ambiguous cases, newly recovered candidates, and unmatched records. It retains source names, all candidate work/cover relationships, and blank reviewer notes. `visual_review_status` remains `not_reviewed`; a cover ID establishes neither visual accuracy nor edition-specific suitability.

## Limitations and next step

V2 improves candidate recall without editions data, but it cannot distinguish all translations, adaptations, retellings, collection contents, or duplicate work records. Collection-like titles and fuzzy evidence remain review-only. Review the stratified worksheet before approving any subset for a production cover sidecar.
