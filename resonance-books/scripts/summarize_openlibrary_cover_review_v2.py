#!/usr/bin/env python3
"""Summarize an exported local v2 human-review CSV by matching tier."""
from __future__ import annotations
import argparse, csv
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SAMPLE = ROOT / "app/data/metadata_enrichment/openlibrary_cover_pilot_v2/openlibrary_cover_review_sample_v2.csv"

def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("decisions", type=Path, help="CSV exported by the local review tool")
    args = parser.parse_args()
    with SAMPLE.open(encoding="utf-8", newline="") as handle:
        sample = {row["book_id"]: row for row in csv.DictReader(handle)}
    with args.decisions.open(encoding="utf-8", newline="") as handle:
        decisions = list(csv.DictReader(handle))
    groups: dict[str, Counter[str]] = defaultdict(Counter)
    for decision in decisions:
        source = sample.get(decision.get("book_id", ""))
        if not source:
            continue
        tier = source["title_match_tier"] or source["diagnostic"]
        groups[tier][f"bibliographic:{decision.get('bibliographic_decision') or 'blank'}"] += 1
        groups[tier][f"visual:{decision.get('visual_cover_decision') or 'blank'}"] += 1
    print("Open Library v2 human-review summary")
    for tier in sorted(groups):
        print(f"\n{tier}")
        for outcome, count in sorted(groups[tier].items()): print(f"  {outcome}: {count}")

if __name__ == "__main__": main()
