#!/usr/bin/env python3
"""Fit the offline TF-IDF model and export a JSON artifact for Next.js inference.

The generated artifact intentionally contains only primitive JSON values. Vercel can
load it directly; it does not need Python, scikit-learn, or a model server at runtime.

Usage:
    python3 scripts/train_tfidf.py
"""

from __future__ import annotations

import json
from pathlib import Path

from sklearn.feature_extraction.text import TfidfVectorizer


PROJECT_ROOT = Path(__file__).resolve().parents[1]
SOURCE = PROJECT_ROOT / "app/data/books_cleaned.json"
OUTPUT = PROJECT_ROOT / "app/data/tfidf_model.json"


def main() -> None:
    records = json.loads(SOURCE.read_text(encoding="utf-8"))
    descriptions = [record.get("descriptionNormalized", "") for record in records]

    # Bigrams retain useful short concepts such as "new school" and "make friends".
    # No stop-word list is used so the exported analyzer is simple to reproduce in TS.
    vectorizer = TfidfVectorizer(
        lowercase=True,
        ngram_range=(1, 2),
        sublinear_tf=True,
        smooth_idf=True,
        norm="l2",
    )
    matrix = vectorizer.fit_transform(descriptions).tocsr()

    artifact = {
        "formatVersion": 1,
        "documentCount": len(records),
        "vectorizer": {
            "ngramRange": [1, 2],
            "sublinearTf": True,
            "smoothIdf": True,
            "norm": "l2",
            "tokenPattern": r"(?u)\\b\\w\\w+\\b",
        },
        "vocabulary": vectorizer.vocabulary_,
        "idf": vectorizer.idf_.tolist(),
        "documents": [
            {
                "indices": matrix.indices[matrix.indptr[index] : matrix.indptr[index + 1]].tolist(),
                "values": matrix.data[matrix.indptr[index] : matrix.indptr[index + 1]].tolist(),
            }
            for index in range(matrix.shape[0])
        ],
    }
    OUTPUT.write_text(json.dumps(artifact, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Fitted {matrix.shape[0]} descriptions with {matrix.shape[1]} TF-IDF features.")
    print(f"Wrote {OUTPUT}")


if __name__ == "__main__":
    main()
