# Reviewing the Open Library cover pilot

Open `openlibrary_cover_pilot_review_v1.csv` in a spreadsheet application. The worksheet deliberately includes only records with one high-confidence work match and a positive cover ID; it is a review queue, not production metadata.

For each row, compare the original title and author with `matched_title`, `matched_author_names`, and the direct `cover_preview_url`. Use the URL only during this manual review. Do not bulk-open, crawl, or download images.

Set `visual_review_status` to one of:

- `accurate` — the displayed cover plausibly represents the same work and is appropriate to display as a representative cover.
- `inaccurate` — the artwork clearly belongs to another title, adaptation, edition context, or is otherwise unsuitable.
- `uncertain` — there is not enough evidence to decide, including edition or translation uncertainty.

Leave `reviewer_notes` blank until review; use it to cite the visual issue or the reason the cover is acceptable. A positive `cover_id` alone is not a visual approval. Preserve all original columns and do not alter the existing `book_id`.

Records in `openlibrary_work_cover_candidates_v1.csv` with `review_status=needs_review` have multiple retained candidate IDs in `candidate_work_ids` and `candidate_cover_ids`; they require bibliographic review before any visual review. `matched_without_cover` and `unmatched` rows should not receive a fallback remote image.
