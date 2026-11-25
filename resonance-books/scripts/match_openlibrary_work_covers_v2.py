#!/usr/bin/env python3
"""Experimental, review-first Open Library work/cover matcher (v2).

This matcher streams only approved official author and work dumps. It stores no image
data and makes no network calls. Flexible name/title matching creates review evidence;
only exact-title matches with strong author identity evidence can be high confidence.
"""

from __future__ import annotations

import argparse
import csv
import difflib
import gzip
import json
import re
import time
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any


ROOT = Path(__file__).resolve().parents[1]
CACHE_ROOT = Path("/Users/akizer/Library/Caches/resonance-openlibrary")
DEFAULT_AUTHORS = CACHE_ROOT / "downloads/ol_dump_authors_2026-10-31.txt.gz"
DEFAULT_WORKS = CACHE_ROOT / "downloads/ol_dump_works_2026-10-31.txt.gz"
DEFAULT_WORK = CACHE_ROOT / "work"
DEFAULT_OUTPUT = ROOT / "app/data/metadata_enrichment/openlibrary_cover_pilot_v2"

FIELDS = [
    "book_id", "original_title", "original_author", "reading_category",
    "matched_title", "matched_author_names", "matched_author_ids", "open_library_work_id",
    "cover_ids", "cover_preview_urls", "candidate_count", "candidate_work_ids",
    "candidate_cover_ids_by_work", "title_match_tier", "author_match_tier",
    "match_evidence", "bibliographic_confidence", "visual_review_status", "review_status",
    "diagnostic", "metadata_provenance", "reviewer_notes",
]

STOP_WORDS = {"a", "an", "and", "book", "for", "from", "in", "of", "the", "to", "with"}
SERIES_PAREN = re.compile(r"\s*\((?:[^)]*\b(?:series|book|volume|vol\.?|novel)\b[^)]*)\)\s*$", re.I)
TRAILING_SERIES = re.compile(r"\s*[-–—:]?\s*(?:book|volume|vol\.?)\s*#?\d+\s*$", re.I)
COLLECTION_RE = re.compile(r"\b(box|boxed|collection|omnibus|complete|set|books?\s+\d+\s*[-–]\s*\d+)\b", re.I)


def norm(value: str) -> str:
    value = unicodedata.normalize("NFKD", str(value)).encode("ascii", "ignore").decode("ascii")
    return re.sub(r"[^a-z0-9]+", " ", value.lower()).strip()


def compact(value: str) -> str:
    return norm(value).replace(" ", "")


def name_variants(value: str) -> set[str]:
    """Return full-name-only variants; never a surname-only identity."""
    base = norm(value)
    if not base:
        return set()
    tokens = base.split()
    variants = {base, compact(value)}
    if len(tokens) >= 2:
        variants.add(" ".join([tokens[-1], *tokens[:-1]]))
        variants.add(compact(" ".join([tokens[-1], *tokens[:-1]])))
    return variants


def title_variants(value: str) -> dict[str, str]:
    """Map controlled normalizations to evidence tiers, keeping volume numbers intact."""
    source = str(value).strip()
    variants = {norm(source): "exact_normalized_title"}
    stripped = SERIES_PAREN.sub("", source)
    # An annotation such as "(Magic Tree House #3)" is removable, but a title's
    # own Book 2/Volume 2 token is intentionally retained.
    if stripped != source and norm(stripped):
        variants.setdefault(norm(stripped), "series_annotation_removed")
    for delimiter in (":", " — ", " - ", " – "):
        if delimiter in source:
            main = source.split(delimiter, 1)[0].strip()
            if main and norm(main):
                variants.setdefault(norm(main), "controlled_subtitle_main_title")
    return variants


def title_tokens(value: str) -> set[str]:
    return {token for token in norm(value).split() if len(token) > 2 and token not in STOP_WORDS}


def collection_like(value: str) -> bool:
    return bool(COLLECTION_RE.search(value))


def dump_row(line: str) -> tuple[str, int, str, dict[str, Any]] | None:
    parts = line.rstrip("\n").split("\t", 4)
    if len(parts) != 5:
        return None
    record_type, key, revision, _modified, payload = parts
    try:
        return record_type, int(revision), key, json.loads(payload)
    except (ValueError, json.JSONDecodeError):
        return None


def save_checkpoint(path: Path, stage: str, lines: int, started: float, **extra: Any) -> None:
    output = {"stage": stage, "lines_processed": lines, "elapsed_seconds": round(time.monotonic() - started, 1), **extra}
    temporary = path.with_suffix(".tmp")
    temporary.write_text(json.dumps(output, indent=2) + "\n", encoding="utf-8")
    temporary.replace(path)


def cover_urls(cover_ids: list[int]) -> str:
    return ";".join(f"https://covers.openlibrary.org/b/id/{cover_id}-M.jpg?default=false" for cover_id in cover_ids)


def author_values(payload: dict[str, Any]) -> list[str]:
    values: list[str] = []
    for field in ("name", "personal_name", "fuller_name", "alternate_names", "other_names"):
        value = payload.get(field)
        if isinstance(value, str):
            values.append(value)
        elif isinstance(value, list):
            values.extend(item for item in value if isinstance(item, str))
    return values


def author_tier(catalog_author: str, author_names: set[str]) -> str | None:
    canonical = norm(catalog_author)
    compact_canonical = compact(catalog_author)
    if canonical in author_names:
        return "canonical_name"
    if compact_canonical in {name.replace(" ", "") for name in author_names}:
        return "initial_or_punctuation_variant"
    if name_variants(catalog_author) & author_names:
        return "reordered_name"
    return None


def title_match(catalog_title: str, payload: dict[str, Any], allow_fuzzy: bool = True) -> tuple[str | None, float]:
    variants = title_variants(catalog_title)
    candidates: list[tuple[str, str]] = [(str(payload.get("title", "")), "work_title")]
    for key in ("subtitle", "alternate_title", "alternative_title"):
        value = payload.get(key)
        if isinstance(value, str):
            candidates.append((value, "supported_alternate_title"))
        elif isinstance(value, list):
            candidates.extend((item, "supported_alternate_title") for item in value if isinstance(item, str))
    best_ratio = 0.0
    for candidate, source in candidates:
        candidate_norm = norm(candidate)
        if candidate_norm in variants:
            tier = variants[candidate_norm]
            return ("alternate_title_metadata" if source != "work_title" else tier), 1.0
        if allow_fuzzy:
            ratio = difflib.SequenceMatcher(None, norm(catalog_title), candidate_norm).ratio()
            best_ratio = max(best_ratio, ratio)
    return ("fuzzy_title_author_corroborated", best_ratio) if best_ratio >= 0.92 else (None, best_ratio)


def confidence(title_tier: str, author_match: str, is_ambiguous: bool) -> str:
    if is_ambiguous:
        return "low"
    if title_tier == "exact_normalized_title" and author_match in {"canonical_name", "initial_or_punctuation_variant"}:
        return "high"
    return "medium"


def stable_ids(books: list[dict[str, Any]]) -> dict[str, dict[str, Any]]:
    source = (ROOT / "lib/books.ts").read_text(encoding="utf-8")
    if "id: `book-${index}`" not in source:
        raise RuntimeError("lib/books.ts no longer exposes the authoritative book-${index} mapping")
    return {f"book-{index}": book for index, book in enumerate(books)}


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
    authoritative = stable_ids(books)
    targets: dict[str, dict[str, Any]] = {}
    author_query_to_ids: dict[str, set[str]] = defaultdict(set)
    exact_titles_to_ids: dict[str, set[str]] = defaultdict(set)
    for book_id, book in authoritative.items():
        author = str(book["author"])
        title = str(book["title"])
        targets[book_id] = {"raw": book, "author": author, "title": title, "variants": title_variants(title)}
        for variant in name_variants(author):
            author_query_to_ids[variant].add(book_id)
        for variant in title_variants(title):
            exact_titles_to_ids[variant].add(book_id)

    args.work_dir.mkdir(parents=True, exist_ok=True)
    args.output_dir.mkdir(parents=True, exist_ok=True)
    started = time.monotonic()

    # Map Open Library author keys only when one of their documented name/alias fields
    # supports a catalog full-name variant. The value preserves the supporting name.
    author_keys: dict[str, dict[str, list[tuple[str, str]]]] = defaultdict(lambda: defaultdict(list))
    author_seen: set[str] = set()
    author_checkpoint = args.work_dir / "v2_authors_checkpoint.json"
    with gzip.open(args.authors, "rt", encoding="utf-8", errors="replace") as handle:
        for line_number, line in enumerate(handle, start=1):
            row = dump_row(line)
            if row and row[0] == "/type/author":
                _, _, key, payload = row
                for value in author_values(payload):
                    normalized = norm(value)
                    for target_id in author_query_to_ids.get(normalized, set()) | author_query_to_ids.get(compact(value), set()):
                        tier = author_tier(targets[target_id]["author"], {normalized})
                        if tier:
                            author_keys[key][target_id].append((tier, value))
                            author_seen.add(target_id)
            if line_number % 1_000_000 == 0:
                save_checkpoint(author_checkpoint, "authors", line_number, started, matched_author_keys=len(author_keys))
                print(f"authors: {line_number:,}; {len(author_keys):,} matching keys", flush=True)
    save_checkpoint(author_checkpoint, "authors_complete", line_number, started, matched_author_keys=len(author_keys))
    known_author_keys = set(author_keys)

    candidates: dict[str, list[dict[str, Any]]] = defaultdict(list)
    title_seen: set[str] = set()
    author_work_seen: set[str] = set()
    title_conflict_seen: set[str] = set()
    work_checkpoint = args.work_dir / "v2_works_checkpoint.json"
    with gzip.open(args.works, "rt", encoding="utf-8", errors="replace") as handle:
        for line_number, line in enumerate(handle, start=1):
            row = dump_row(line)
            if row and row[0] == "/type/work":
                _, revision, key, payload = row
                work_author_keys = set()
                for entry in payload.get("authors", []):
                    if not isinstance(entry, dict):
                        continue
                    author_ref = entry.get("author", {})
                    if isinstance(author_ref, dict) and isinstance(author_ref.get("key"), str):
                        work_author_keys.add(author_ref["key"])
                    elif isinstance(author_ref, str):
                        work_author_keys.add(author_ref)
                matching_keys = work_author_keys & known_author_keys
                author_target_ids = set().union(*(set(author_keys[author_key]) for author_key in matching_keys)) if matching_keys else set()
                author_work_seen.update(author_target_ids)
                work_title = str(payload.get("title", ""))
                possible_ids = set(exact_titles_to_ids.get(norm(work_title), set()))
                for target_id in possible_ids:
                    tier, ratio = title_match(targets[target_id]["title"], payload, allow_fuzzy=False)
                    if tier:
                        title_seen.add(target_id)
                        if target_id not in author_target_ids:
                            title_conflict_seen.add(target_id)
                for target_id in author_target_ids:
                    tier, ratio = title_match(targets[target_id]["title"], payload, allow_fuzzy=True)
                    if not tier:
                        continue
                    supporting = []
                    for author_key in sorted(matching_keys):
                        supporting.extend((match_tier, source_name, author_key) for match_tier, source_name in author_keys[author_key].get(target_id, []))
                    if not supporting:
                        continue
                    best_author_tier = min((item[0] for item in supporting), key=lambda value: {"canonical_name": 0, "initial_or_punctuation_variant": 1, "reordered_name": 2}[value])
                    cover_ids = [cover for cover in payload.get("covers", []) if isinstance(cover, int) and cover > 0]
                    candidates[target_id].append({
                        "work_id": key.rsplit("/", 1)[-1], "title": work_title, "revision": revision,
                        "cover_ids": cover_ids, "title_tier": tier, "title_ratio": ratio,
                        "author_tier": best_author_tier, "supporting": supporting,
                    })
            if line_number % 1_000_000 == 0:
                save_checkpoint(work_checkpoint, "works", line_number, started, books_with_candidates=len(candidates))
                print(f"works: {line_number:,}; {len(candidates):,} catalog books with candidates", flush=True)
    save_checkpoint(work_checkpoint, "works_complete", line_number, started, books_with_candidates=len(candidates))

    rows: list[dict[str, str]] = []
    recovered_by_tier: Counter[str] = Counter()
    for book_id, target in targets.items():
        matches = candidates.get(book_id, [])
        unique = matches[0] if len(matches) == 1 else None
        diagnostic = ""
        if not matches:
            if book_id not in author_seen:
                diagnostic = "no_matching_author_identity"
            elif book_id in title_conflict_seen:
                diagnostic = "title_match_with_conflicting_author"
            elif book_id in author_work_seen:
                diagnostic = "no_matching_title_for_resolved_author"
            else:
                diagnostic = "no_matching_title_or_author_work"
        elif len(matches) > 1:
            diagnostic = "multiple_plausible_work_matches"
        elif not unique["cover_ids"]:
            diagnostic = "correct_work_without_cover_ids"
        else:
            diagnostic = "high_confidence_work_with_cover_ids" if confidence(unique["title_tier"], unique["author_tier"], False) == "high" else "reviewable_work_with_cover_ids"
        row = {
            "book_id": book_id, "original_title": target["title"], "original_author": target["author"],
            "reading_category": "not_available_in_source", "matched_title": "", "matched_author_names": "", "matched_author_ids": "",
            "open_library_work_id": "", "cover_ids": "", "cover_preview_urls": "", "candidate_count": str(len(matches)),
            "candidate_work_ids": ";".join(match["work_id"] for match in matches),
            "candidate_cover_ids_by_work": " | ".join(f"{match['work_id']}:{','.join(map(str, match['cover_ids']))}" for match in matches),
            "title_match_tier": "", "author_match_tier": "", "match_evidence": "", "bibliographic_confidence": "none",
            "visual_review_status": "not_reviewed", "review_status": "unmatched", "diagnostic": diagnostic,
            "metadata_provenance": "official Open Library works/authors dumps (2026-10-31)", "reviewer_notes": "",
        }
        if unique:
            supporting_names = sorted({name for _tier, name, _key in unique["supporting"]})
            supporting_keys = sorted({key for _tier, _name, key in unique["supporting"]})
            is_fuzzy = unique["title_tier"] == "fuzzy_title_author_corroborated"
            is_collection = collection_like(target["title"])
            conf = confidence(unique["title_tier"], unique["author_tier"], False)
            row.update({
                "matched_title": unique["title"], "matched_author_names": ";".join(supporting_names),
                "matched_author_ids": ";".join(supporting_keys), "open_library_work_id": unique["work_id"],
                "cover_ids": ";".join(map(str, unique["cover_ids"])), "cover_preview_urls": cover_urls(unique["cover_ids"]),
                "title_match_tier": unique["title_tier"], "author_match_tier": unique["author_tier"],
                "match_evidence": f"{unique['title_tier']}; {unique['author_tier']}; title similarity={unique['title_ratio']:.3f}",
                "bibliographic_confidence": "medium" if is_collection and conf == "high" else conf,
                "review_status": "needs_review" if is_fuzzy or is_collection else ("candidate_for_visual_review" if unique["cover_ids"] else "matched_without_cover"),
            })
            if is_collection:
                row["match_evidence"] += "; collection-like catalog title retained for review"
            recovered_by_tier[unique["title_tier"]] += 1
        elif matches:
            row.update({"match_evidence": f"{len(matches)} title-and-author candidates retained", "bibliographic_confidence": "low", "review_status": "needs_review"})
        rows.append(row)

    if len(rows) != len(books) or {row["book_id"] for row in rows} != set(authoritative):
        raise RuntimeError("output IDs do not exactly match the authoritative catalog mapping")
    with (args.output_dir / "openlibrary_work_cover_candidates_v2.csv").open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=FIELDS)
        writer.writeheader(); writer.writerows(rows)

    # Review distinct outcomes, preserving the exact original names and blank human fields.
    categories = [
        ("candidate_for_visual_review", 10), ("needs_review", 10),
        ("recovered", 8), ("unmatched", 8),
    ]
    pilot: list[dict[str, str]] = []
    selected: set[str] = set()
    baseline_path = ROOT / "app/data/metadata_enrichment/openlibrary_cover_pilot_v1/openlibrary_work_cover_candidates_v1.csv"
    baseline_ids = set()
    if baseline_path.exists():
        with baseline_path.open(encoding="utf-8", newline="") as handle:
            baseline_ids = {item["book_id"] for item in csv.DictReader(handle) if item["review_status"] != "unmatched"}
    for category, limit in categories:
        if category == "recovered":
            choices = [row for row in rows if row["book_id"] not in baseline_ids and row["review_status"] != "unmatched"]
        else:
            choices = [row for row in rows if row["review_status"] == category]
        for row in choices:
            if row["book_id"] not in selected and len([item for item in pilot if item.get("review_sample_group") == category]) < limit:
                item = dict(row); item["review_sample_group"] = category; pilot.append(item); selected.add(row["book_id"])
    pilot_fields = [*FIELDS, "review_sample_group"]
    with (args.output_dir / "openlibrary_cover_review_sample_v2.csv").open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=pilot_fields)
        writer.writeheader(); writer.writerows(pilot)

    counts = Counter(row["review_status"] for row in rows)
    diagnostics = Counter(row["diagnostic"] for row in rows)
    summary = {
        "catalog_records": len(rows), "authoritative_id_mapping": "lib/books.ts: book-${index}",
        "records_with_work_candidates": len(rows) - counts["unmatched"],
        "records_with_any_candidate_cover": sum(
            any(part.partition(":")[2] for part in row["candidate_cover_ids_by_work"].split(" | ")) for row in rows
        ),
        "high_confidence_matches_with_cover": sum(row["diagnostic"] == "high_confidence_work_with_cover_ids" for row in rows),
        "ambiguous_matches": sum(row["diagnostic"] == "multiple_plausible_work_matches" for row in rows),
        "matched_without_cover": sum(row["diagnostic"] == "correct_work_without_cover_ids" for row in rows),
        "unmatched_records": counts["unmatched"], "diagnostics": diagnostics,
        "matches_by_title_tier": recovered_by_tier, "reading_category": "not available in original source",
        "review_sample_rows": len(pilot), "elapsed_seconds": round(time.monotonic() - started, 1),
        "network_calls": 0, "cover_images_fetched": 0,
    }
    (args.output_dir / "openlibrary_cover_match_summary_v2.json").write_text(json.dumps(summary, indent=2, default=dict) + "\n", encoding="utf-8")
    print(json.dumps(summary, indent=2, default=dict), flush=True)


if __name__ == "__main__":
    main()
