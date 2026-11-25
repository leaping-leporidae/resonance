#!/usr/bin/env python3
"""Build a reviewable, offline bibliographic-enrichment layer for Resonance.

No application data is modified. The output is keyed by existing runtime IDs and
only assigns ISBNs from a prior human-confirmed Goodreads match with an ISBN that
passes checksum validation. Open Library IDs intentionally remain blank: this audit
does not send API requests or import a bulk dump.
"""

from __future__ import annotations

import argparse
import csv
import io
import json
import re
import subprocess
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any


ROOT = Path(__file__).resolve().parents[1]
DEFAULT_BOOKS = ROOT / "app/data/books_cleaned.json"
DEFAULT_OUTPUT = ROOT / "app/data/metadata_enrichment/v1"
DEFAULT_MATCH_SNAPSHOT = DEFAULT_OUTPUT / "goodreads_resonance_match_review_v1.csv"
VALIDATED_MATCHES_REF = "add-dataset:resonance-books/app/data/goodreads_integration/merge_preview_v1/goodreads_resonance_match_review_v1.csv"

OUTPUT_FIELDS = [
    "book_id", "title", "author", "isbn_10", "isbn_13", "open_library_work_id",
    "open_library_edition_id", "open_library_cover_id", "metadata_source",
    "match_confidence", "review_status", "match_scope", "goodreads_book_id",
    "goodreads_edition", "provenance", "review_reason",
]


def normalized_text(value: str) -> str:
    value = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode("ascii")
    return re.sub(r"[^a-z0-9]+", " ", value.lower()).strip()


def clean_isbn(value: str | None) -> str | None:
    if not value:
        return None
    isbn = re.sub(r"[\s-]", "", value).upper()
    if re.fullmatch(r"\d{13}", isbn):
        weighted_sum = sum(int(digit) * (1 if index % 2 == 0 else 3) for index, digit in enumerate(isbn[:-1]))
        return isbn if (10 - weighted_sum % 10) % 10 == int(isbn[-1]) else None
    if re.fullmatch(r"\d{9}[\dX]", isbn):
        weighted_sum = sum((10 if digit == "X" else int(digit)) * (10 - index) for index, digit in enumerate(isbn))
        return isbn if weighted_sum % 11 == 0 else None
    return None


def isbn13_from_10(isbn10: str) -> str:
    payload = "978" + isbn10[:-1]
    check = (10 - sum(int(digit) * (1 if index % 2 == 0 else 3) for index, digit in enumerate(payload)) % 10) % 10
    return f"{payload}{check}"


def isbn10_from_13(isbn13: str) -> str | None:
    if not isbn13.startswith(("978", "979")):
        return None
    payload = isbn13[3:-1]
    check = sum(int(digit) * (10 - index) for index, digit in enumerate(payload)) % 11
    digit = (11 - check) % 11
    return f"{payload}{'X' if digit == 10 else digit}"


def isbn_pair(value: str | None) -> tuple[str, str] | None:
    isbn = clean_isbn(value)
    if not isbn:
        return None
    if len(isbn) == 10:
        return isbn, isbn13_from_10(isbn)
    isbn10 = isbn10_from_13(isbn)
    return isbn10 or "", isbn


def prior_match_rows(path: Path) -> list[dict[str, str]]:
    if path.exists():
        with path.open(encoding="utf-8", newline="") as source:
            return list(csv.DictReader(source))

    repository_root = ROOT.parent
    content = subprocess.check_output(["git", "-C", str(repository_root), "show", VALIDATED_MATCHES_REF], text=True)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content, encoding="utf-8")
    return list(csv.DictReader(io.StringIO(content)))


def output_row(book_id: str, book: dict[str, Any]) -> dict[str, str]:
    return {
        "book_id": book_id,
        "title": book["title"],
        "author": book["author"],
        "isbn_10": "", "isbn_13": "", "open_library_work_id": "",
        "open_library_edition_id": "", "open_library_cover_id": "", "metadata_source": "",
        "match_confidence": "none", "review_status": "unmatched", "match_scope": "",
        "goodreads_book_id": "", "goodreads_edition": "", "provenance": "",
        "review_reason": "No prior human-confirmed Goodreads match.",
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--books", type=Path, default=DEFAULT_BOOKS)
    parser.add_argument("--validated-matches", type=Path, default=DEFAULT_MATCH_SNAPSHOT)
    parser.add_argument("--output-dir", type=Path, default=DEFAULT_OUTPUT)
    args = parser.parse_args()

    books: list[dict[str, Any]] = json.loads(args.books.read_text(encoding="utf-8"))
    match_rows = prior_match_rows(args.validated_matches)
    by_runtime_id = {f"book-{index}": output_row(f"book-{index}", book) for index, book in enumerate(books)}
    title_author_candidates: dict[tuple[str, str], set[str]] = defaultdict(set)
    for match in match_rows:
        key = (normalized_text(match["resonance_title"]), normalized_text(match["resonance_author"]))
        title_author_candidates[key].add(match["goodreads_book_id"])

    assignments = 0
    invalid_confirmed_isbns = 0
    title_author_mismatches = 0
    for match in match_rows:
        if match["merge_category"] != "confirmed_same_book":
            continue
        row = by_runtime_id.get(match["resonance_current_runtime_id"])
        if row is None:
            raise ValueError(f"Confirmed match references unknown runtime ID: {match['resonance_current_runtime_id']}")
        pair = isbn_pair(match["goodreads_isbn"])
        title_author_match = (
            normalized_text(match["goodreads_title"]) == normalized_text(row["title"])
            and normalized_text(match["goodreads_author"]) == normalized_text(row["author"])
        )
        if not pair or not title_author_match:
            invalid_confirmed_isbns += 1
            title_author_mismatches += not title_author_match
            row.update({
                "metadata_source": "goodreads_offline_confirmed_match",
                "match_confidence": "high",
                "review_status": "needs_review",
                "match_scope": "edition_level",
                "goodreads_book_id": match["goodreads_book_id"],
                "goodreads_edition": match["goodreads_edition"],
                "provenance": f"{VALIDATED_MATCHES_REF}; merge_category=confirmed_same_book",
                "review_reason": "Prior match requires review because its source ISBN is invalid or its Goodreads title/author no longer agrees after normalization.",
            })
            continue
        isbn10, isbn13 = pair
        row.update({
            "isbn_10": isbn10,
            "isbn_13": isbn13,
            "metadata_source": "goodreads_offline_confirmed_match",
            "match_confidence": "high",
            "review_status": "verified_for_enrichment",
            "match_scope": "edition_level",
            "goodreads_book_id": match["goodreads_book_id"],
            "goodreads_edition": match["goodreads_edition"],
            "provenance": f"{VALIDATED_MATCHES_REF}; merge_category=confirmed_same_book; evidence={match['match_evidence']}",
            "review_reason": "Prior human-confirmed match; Goodreads ISBN checksum validated. Open Library fields intentionally not queried.",
        })
        assignments += 1

    ambiguous = 0
    for runtime_id, row in by_runtime_id.items():
        if row["review_status"] != "unmatched":
            continue
        key = (normalized_text(row["title"]), normalized_text(row["author"]))
        candidates = title_author_candidates.get(key, set())
        if candidates:
            row.update({
                "metadata_source": "goodreads_offline_cross_dataset_preview",
                "match_confidence": "low",
                "review_status": "needs_review",
                "match_scope": "work_level_candidate",
                "goodreads_book_id": ";".join(sorted(candidates)),
                "provenance": f"{VALIDATED_MATCHES_REF}; merge_category=possible_same_book_or_needs_review",
                "review_reason": "Prior cross-dataset candidate was not confirmed; no ISBN assigned.",
            })
            ambiguous += 1

    rows = list(by_runtime_id.values())
    args.output_dir.mkdir(parents=True, exist_ok=True)
    output_csv = args.output_dir / "resonance_metadata_enrichment_v1.csv"
    with output_csv.open("w", newline="", encoding="utf-8") as destination:
        writer = csv.DictWriter(destination, fieldnames=OUTPUT_FIELDS)
        writer.writeheader()
        writer.writerows(rows)

    statuses = Counter(row["review_status"] for row in rows)
    summary = {
        "catalog_records": len(rows),
        "reliable_edition_matches": assignments,
        "reliable_edition_match_percentage": round(assignments / len(rows) * 100, 2),
        "validated_isbn_10": sum(bool(row["isbn_10"]) for row in rows),
        "validated_isbn_13": sum(bool(row["isbn_13"]) for row in rows),
        "ambiguous_matches_requiring_review": ambiguous,
        "unmatched_books": statuses["unmatched"],
        "prior_candidates_examined": len(match_rows),
        "prior_confirmed_matches": sum(row["merge_category"] == "confirmed_same_book" for row in match_rows),
        "invalid_isbns_in_confirmed_matches": invalid_confirmed_isbns,
        "title_author_mismatches_in_confirmed_matches": title_author_mismatches,
        "open_library_requests_made": 0,
        "open_library_ids_assigned": 0,
    }
    (args.output_dir / "metadata_enrichment_summary_v1.json").write_text(json.dumps(summary, indent=2) + "\n", encoding="utf-8")
    report = f"""# Resonance Metadata Enrichment Audit (v1)

## Scope

This is an offline metadata audit. It does not modify the Resonance catalog, book IDs,
descriptions, age ranges, purchase links, TF-IDF model, recommendation ranking, LLM
workflow, or existing WorldCat title-and-author fallback. It makes **zero** Open
Library API requests and downloads no Open Library dump.

## Sources reviewed

- Current Resonance catalog: `{args.books.relative_to(ROOT)}` ({len(rows):,} records).
- Preserved prior Goodreads cross-dataset review snapshot: `{args.validated_matches.relative_to(ROOT)}`.
  The original 81 MB Goodreads export was inspected during the audit but is not kept
  on this feature branch. The snapshot retains the 73 reviewed match candidates and
  their Goodreads identifiers, title/author, edition, and ISBN values.
- Prior Goodreads cross-dataset preview: `{VALIDATED_MATCHES_REF}`. That preview
  classified 8 of 73 candidates as `confirmed_same_book`; 27 were possible and 38
  required review. Only the eight prior human-confirmed records are eligible for
  automatic ISBN enrichment here.

## Results

| Measure | Count |
| --- | ---: |
| Resonance records audited | {len(rows):,} |
| Reliable edition-level Goodreads matches | {assignments:,} ({assignments / len(rows) * 100:.2f}%) |
| Validated ISBN-10 values | {summary['validated_isbn_10']:,} |
| Validated ISBN-13 values | {summary['validated_isbn_13']:,} |
| Ambiguous prior candidates retained for review | {ambiguous:,} |
| Unmatched records | {statuses['unmatched']:,} |
| Open Library requests made | 0 |

All {assignments} automatic assignments have a prior `confirmed_same_book` decision,
ISBN/title-author evidence in the prior preview, and a Goodreads ISBN that passes
checksum validation. ISBNs identify editions, so these are recorded as
`edition_level`; no title/author-only candidate is treated as an edition match.

The {ambiguous} review rows are counted by Resonance runtime ID, while the earlier
preview's 64 held records were counted by Goodreads record. A title/author candidate
can relate to more than one Resonance record, so these counts are not expected to be
identical; none of the review rows receives an ISBN assignment.

## Enrichment file

`resonance_metadata_enrichment_v1.csv` is keyed by the current stable runtime IDs
(`book-0` through `book-{len(rows) - 1}`). It preserves blank Open Library identifiers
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

1. Review the {ambiguous} records marked `needs_review`; leave their ISBN and Open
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
"""
    (args.output_dir / "METADATA_ENRICHMENT_AUDIT.md").write_text(report, encoding="utf-8")
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
