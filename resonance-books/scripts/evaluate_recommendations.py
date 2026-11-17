#!/usr/bin/env python3
"""Run the three Phase 2 retrieval checks against the scikit-learn model."""

from __future__ import annotations

import json
from pathlib import Path

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity


PROJECT_ROOT = Path(__file__).resolve().parents[1]
records = json.loads((PROJECT_ROOT / "app/data/books_cleaned.json").read_text(encoding="utf-8"))
queries = ("Starting a new school", "Meeting extended family", "Making new friends")


def main() -> None:
    vectorizer = TfidfVectorizer(lowercase=True, ngram_range=(1, 2), sublinear_tf=True, smooth_idf=True, norm="l2")
    matrix = vectorizer.fit_transform([record["descriptionNormalized"] for record in records])
    for query in queries:
        scores = cosine_similarity(vectorizer.transform([query]), matrix).ravel()
        top_indices = scores.argsort()[-5:][::-1]
        assert scores[top_indices[0]] > 0, f"No TF-IDF match for {query!r}"
        print(f"\n{query}")
        for index in top_indices:
            print(f"  {scores[index]:.3f}  {records[index]['title']} — {records[index]['author']}")


if __name__ == "__main__":
    main()
