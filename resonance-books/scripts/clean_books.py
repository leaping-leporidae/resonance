#!/usr/bin/env python3
"""Create cleaned, recommendation-ready book data without modifying the source CSV.

Usage:
    python3 scripts/clean_books.py
"""

from __future__ import annotations

import argparse
import csv
import json
import re
import unicodedata
from collections import Counter
from pathlib import Path


PROJECT_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_SOURCE = PROJECT_ROOT / "app/data/books_data.csv"
DEFAULT_CLEANED = PROJECT_ROOT / "app/data/books_cleaned.csv"
DEFAULT_JSON = PROJECT_ROOT / "app/data/books_cleaned.json"


def normalize_description(description: str) -> str:
    """Normalize text for retrieval while leaving the original Description unchanged."""
    normalized = unicodedata.normalize("NFKC", description or "")
    normalized = normalized.replace("\u00a0", " ")
    normalized = re.sub(r"\s+", " ", normalized).strip().lower()
    return normalized


def parse_age_range(age: str) -> tuple[str, str]:
    """Extract a numeric minimum/maximum when the source contains an age recommendation."""
    age = unicodedata.normalize("NFKC", age or "")
    range_match = re.search(r"ages?:\s*(\d+)\s*(?:-|–|to)\s*(\d+)\s*years?", age, re.I)
    if range_match:
        return range_match.group(1), range_match.group(2)

    up_match = re.search(r"ages?:\s*(\d+)\s*(?:years?)?\s*and\s*up", age, re.I)
    if up_match:
        return up_match.group(1), ""
    return "", ""


def clean_rows(source: Path) -> tuple[list[dict[str, str]], dict[str, int]]:
    with source.open(encoding="utf-8-sig", newline="") as file:
        reader = csv.DictReader(file)
        if not reader.fieldnames:
            raise ValueError("The input CSV has no header row.")
        rows = list(reader)

    seen: set[tuple[tuple[str, str], ...]] = set()
    cleaned: list[dict[str, str]] = []
    exact_duplicates = 0
    for row in rows:
        fingerprint = tuple(sorted(row.items()))
        if fingerprint in seen:
            exact_duplicates += 1
            continue
        seen.add(fingerprint)

        age_min, age_max = parse_age_range(row.get("Age", ""))
        row["description_normalized"] = normalize_description(row.get("Description", ""))
        row["age_min"] = age_min
        row["age_max"] = age_max
        cleaned.append(row)

    title_counts = Counter((row.get("Name") or "").strip().casefold() for row in rows)
    return cleaned, {
        "input_rows": len(rows),
        "exact_duplicates_removed": exact_duplicates,
        "missing_descriptions": sum(not (row.get("Description") or "").strip() for row in rows),
        "missing_ages": sum(not (row.get("Age") or "").strip() for row in rows),
        "repeated_titles": sum(count - 1 for title, count in title_counts.items() if title and count > 1),
    }


def write_outputs(rows: list[dict[str, str]], cleaned_path: Path, json_path: Path) -> None:
    cleaned_path.parent.mkdir(parents=True, exist_ok=True)
    fieldnames = list(rows[0].keys()) if rows else []
    with cleaned_path.open("w", encoding="utf-8", newline="") as file:
        writer = csv.DictWriter(file, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)

    # The JSON is the canonical application projection used by the retrieval API.
    browser_records = [
        {
            "title": row.get("Name", ""),
            "author": row.get("Author", ""),
            "description": row.get("Description", ""),
            "descriptionNormalized": row.get("description_normalized", ""),
            "age": row.get("Age", ""),
            "ageMin": int(row["age_min"]) if row.get("age_min") else None,
            "ageMax": int(row["age_max"]) if row.get("age_max") else None,
            "rating": row.get("Rating_out_of_5", ""),
            "purchaseLink": row.get("Link", ""),
        }
        for row in rows
    ]
    with json_path.open("w", encoding="utf-8") as file:
        json.dump(browser_records, file, ensure_ascii=False, separators=(",", ":"))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, default=DEFAULT_SOURCE)
    parser.add_argument("--output", type=Path, default=DEFAULT_CLEANED)
    parser.add_argument("--json-output", type=Path, default=DEFAULT_JSON)
    args = parser.parse_args()

    rows, report = clean_rows(args.input)
    write_outputs(rows, args.output, args.json_output)
    print(f"Wrote {len(rows)} records to {args.output}")
    print(f"Wrote browser data to {args.json_output}")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
