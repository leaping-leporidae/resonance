#!/usr/bin/env python3
"""Stream Open Library author/work dumps into a review-only cover-match artifact.

Inputs are compressed official dumps stored outside the repository. The script keeps
only targeted author mappings and work candidates in memory, never downloads images,
and emits a full-catalog candidate file plus a 30-row human-review worksheet.
"""

from __future__ import annotations

import argparse
import csv
import gzip
import json
import re
import time
import unicodedata
from collections import defaultdict
from pathlib import Path
from typing import Any


ROOT = Path(__file__).resolve().parents[1]
CACHE_ROOT = Path("/Users/akizer/Library/Caches/resonance-openlibrary")
DEFAULT_AUTHORS = CACHE_ROOT / "downloads/ol_dump_authors_2026-10-31.txt.gz"
DEFAULT_WORKS = CACHE_ROOT / "downloads/ol_dump_works_2026-10-31.txt.gz"
DEFAULT_WORK = CACHE_ROOT / "work"
DEFAULT_OUTPUT = ROOT / "app/data/metadata_enrichment/openlibrary_cover_pilot_v1"

FIELDS = [
    "book_id", "original_title", "original_author", "catalog_stratum", "matched_title",
    "matched_author_ids", "matched_author_names", "open_library_work_id", "cover_id", "cover_preview_url",
    "candidate_count", "candidate_work_ids", "candidate_cover_ids",
    "match_evidence", "match_confidence", "review_status", "metadata_provenance",
    "visual_review_status", "reviewer_notes",
]


def norm(value: str) -> str:
    value = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode("ascii")
    return re.sub(r"[^a-z0-9]+", " ", value.lower()).strip()


def dump_row(line: str) -> tuple[str, int, str, dict[str, Any]] | None:
    parts = line.rstrip("\n").split("\t", 4)
    if len(parts) != 5:
        return None
    record_type, key, revision, _modified, payload = parts
    try:
        return record_type, int(revision), key, json.loads(payload)
    except (ValueError, json.JSONDecodeError):
        return None


def dump_checkpoint(path: Path, stage: str, lines: int, started: float, extra: dict[str, Any]) -> None:
    payload = {"stage": stage, "lines_processed": lines, "elapsed_seconds": round(time.monotonic() - started, 1), **extra}
    temporary = path.with_suffix(".tmp")
    temporary.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
    temporary.replace(path)


def catalog_stratum(book: dict[str, Any]) -> str:
    description = norm(book.get("description", ""))
    age_min, age_max = book.get("ageMin"), book.get("ageMax")
    if "picture book" in description or (age_max is not None and age_max <= 7):
        return "picture_book_candidate"
    if age_min is not None and age_min >= 8:
        return "middle_grade_candidate"
    return "childrens_candidate"


def cover_url(cover_id: int | None) -> str:
    return f"https://covers.openlibrary.org/b/id/{cover_id}-M.jpg?default=false" if cover_id else ""


def collection_like(title: str) -> bool:
    return bool(re.search(r"\b(box|boxed|collection|omnibus|complete|set|books?\s+\d+\s*[-–]\s*\d+)\b", title, re.I))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--authors", type=Path, default=DEFAULT_AUTHORS)
    parser.add_argument("--works", type=Path, default=DEFAULT_WORKS)
    parser.add_argument("--work-dir", type=Path, default=DEFAULT_WORK)
    parser.add_argument("--output-dir", type=Path, default=DEFAULT_OUTPUT)
    args = parser.parse_args()
    for source in (args.authors, args.works):
        if not source.is_file():
            raise FileNotFoundError(f"Missing approved dump: {source}")

    books: list[dict[str, Any]] = json.loads((ROOT / "app/data/books_cleaned.json").read_text(encoding="utf-8"))
    targets: dict[str, dict[str, Any]] = {}
    titles_to_ids: dict[str, list[str]] = defaultdict(list)
    target_authors = set()
    for index, book in enumerate(books):
        book_id = f"book-{index}"
        title, author = norm(book["title"]), norm(book["author"])
        targets[book_id] = {"title": title, "author": author, "raw": book, "stratum": catalog_stratum(book)}
        titles_to_ids[title].append(book_id)
        target_authors.add(author)

    args.work_dir.mkdir(parents=True, exist_ok=True)
    args.output_dir.mkdir(parents=True, exist_ok=True)
    started = time.monotonic()

    author_keys: dict[str, set[str]] = defaultdict(set)
    author_checkpoint = args.work_dir / "authors_checkpoint.json"
    with gzip.open(args.authors, "rt", encoding="utf-8", errors="replace") as handle:
        for line_number, line in enumerate(handle, start=1):
            row = dump_row(line)
            if row and row[0] == "/type/author":
                _, _, key, payload = row
                name = norm(str(payload.get("name", "")))
                if name in target_authors:
                    author_keys[key].add(name)
            if line_number % 1_000_000 == 0:
                dump_checkpoint(author_checkpoint, "authors", line_number, started, {"matched_author_keys": len(author_keys)})
                print(f"authors: {line_number:,} lines; {len(author_keys):,} matching author keys", flush=True)
    dump_checkpoint(author_checkpoint, "authors_complete", line_number, started, {"matched_author_keys": len(author_keys)})
    known_author_keys = set(author_keys)

    candidates: dict[str, list[dict[str, Any]]] = defaultdict(list)
    work_checkpoint = args.work_dir / "works_checkpoint.json"
    with gzip.open(args.works, "rt", encoding="utf-8", errors="replace") as handle:
        for line_number, line in enumerate(handle, start=1):
            row = dump_row(line)
            if row and row[0] == "/type/work":
                _, revision, key, payload = row
                title = norm(str(payload.get("title", "")))
                target_ids = titles_to_ids.get(title, [])
                if target_ids:
                    work_author_keys = {entry.get("author", {}).get("key", "") for entry in payload.get("authors", []) if isinstance(entry, dict)}
                    matching_author_keys = sorted(work_author_keys & known_author_keys)
                    if matching_author_keys:
                        positive_covers = [cover for cover in payload.get("covers", []) if isinstance(cover, int) and cover > 0]
                        for book_id in target_ids:
                            if targets[book_id]["author"] in {name for author_key in matching_author_keys for name in author_keys[author_key]}:
                                candidates[book_id].append({
                                    "work_id": key.rsplit("/", 1)[-1], "work_title": payload.get("title", ""),
                                    "author_keys": matching_author_keys, "cover_id": positive_covers[0] if positive_covers else None,
                                    "revision": revision,
                                })
            if line_number % 1_000_000 == 0:
                dump_checkpoint(work_checkpoint, "works", line_number, started, {"books_with_candidates": len(candidates)})
                print(f"works: {line_number:,} lines; {len(candidates):,} catalog books with candidates", flush=True)
    dump_checkpoint(work_checkpoint, "works_complete", line_number, started, {"books_with_candidates": len(candidates)})

    rows: list[dict[str, str]] = []
    for book_id, target in targets.items():
        matches = candidates.get(book_id, [])
        matched = matches[0] if len(matches) == 1 else None
        row = {
            "book_id": book_id, "original_title": target["raw"]["title"], "original_author": target["raw"]["author"],
            "catalog_stratum": target["stratum"], "matched_title": "", "matched_author_ids": "", "matched_author_names": "",
            "open_library_work_id": "", "cover_id": "", "cover_preview_url": "", "match_evidence": "",
            "candidate_count": str(len(matches)),
            "candidate_work_ids": ";".join(str(match["work_id"]) for match in matches),
            "candidate_cover_ids": ";".join(str(match["cover_id"]) for match in matches if match["cover_id"]),
            "match_confidence": "none", "review_status": "unmatched", "metadata_provenance": "",
            "visual_review_status": "not_reviewed", "reviewer_notes": "",
        }
        if not matches:
            rows.append(row); continue
        if not matched:
            row.update({"match_evidence": f"{len(matches)} title-and-author work candidates", "match_confidence": "low", "review_status": "needs_review"})
            rows.append(row); continue
        row.update({
            "matched_title": str(matched["work_title"]), "matched_author_ids": ";".join(matched["author_keys"]),
            "matched_author_names": ";".join(sorted({name for author_key in matched["author_keys"] for name in author_keys[author_key]})),
            "open_library_work_id": str(matched["work_id"]), "cover_id": str(matched["cover_id"] or ""),
            "cover_preview_url": cover_url(matched["cover_id"]),
            "match_evidence": "unique normalized title plus resolved author key",
            "match_confidence": "high" if not collection_like(target["raw"]["title"]) else "medium",
            "review_status": "candidate_for_visual_review" if matched["cover_id"] else "matched_without_cover",
            "metadata_provenance": f"ol_dump_works_2026-10-31; revision={matched['revision']}; ol_dump_authors_2026-10-31",
        })
        if collection_like(target["raw"]["title"]):
            row["review_status"] = "needs_review"
            row["match_evidence"] += "; collection-like title"
        rows.append(row)

    full_path = args.output_dir / "openlibrary_work_cover_candidates_v1.csv"
    with full_path.open("w", newline="", encoding="utf-8") as destination:
        writer = csv.DictWriter(destination, fieldnames=FIELDS)
        writer.writeheader(); writer.writerows(rows)

    pilot: list[dict[str, str]] = []
    for desired in ("picture_book_candidate", "childrens_candidate", "middle_grade_candidate"):
        preferred = [row for row in rows if row["catalog_stratum"] == desired and row["review_status"] == "candidate_for_visual_review"]
        fallback = [row for row in rows if row["catalog_stratum"] == desired and row not in preferred]
        pilot.extend((preferred + fallback)[:10])
    with (args.output_dir / "openlibrary_cover_pilot_review_v1.csv").open("w", newline="", encoding="utf-8") as destination:
        writer = csv.DictWriter(destination, fieldnames=FIELDS)
        writer.writeheader(); writer.writerows(pilot)

    counts = defaultdict(int)
    for row in rows: counts[row["review_status"]] += 1
    summary = {
        "catalog_records": len(rows), "matched_work_candidates": len(rows) - counts["unmatched"],
        "single_work_matches_with_cover": counts["candidate_for_visual_review"],
        "records_with_a_candidate_cover": sum(bool(row["candidate_cover_ids"]) for row in rows),
        "ambiguous_matches": counts["needs_review"], "matched_without_covers": counts["matched_without_cover"],
        "unmatched_records": counts["unmatched"], "pilot_rows": len(pilot),
        "elapsed_seconds": round(time.monotonic() - started, 1), "downloads": "official Open Library dumps; no cover images requested",
    }
    (args.output_dir / "openlibrary_cover_match_summary_v1.json").write_text(json.dumps(summary, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(summary, indent=2), flush=True)


if __name__ == "__main__":
    main()
