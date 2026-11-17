# Resonance books

Resonance recommends books from its checked-in children’s-book dataset. Phase 2 uses traditional TF-IDF retrieval; it does not call an LLM or any external recommendation API.

## Data and model workflow

1. `scripts/clean_books.py` reads `app/data/books_data.csv`, removes exact duplicate rows, normalizes whitespace/Unicode and case in descriptions, and extracts numeric age bounds where the source gives an age range. It writes `books_cleaned.csv` and the app-ready `books_cleaned.json`. Source descriptions and purchase links are preserved.
2. `scripts/train_tfidf.py` reads the cleaned JSON and fits scikit-learn’s `TfidfVectorizer` on `descriptionNormalized` only. It uses unigrams and bigrams, logarithmic term frequency (`sublinear_tf=True`), smoothed IDF, and L2 normalization.
3. The training script exports the vocabulary, IDF weights, and each normalized sparse document vector to `app/data/tfidf_model.json`. The Next.js server recreates the same query vector and uses its dot product with each L2-normalized document vector as cosine similarity. This keeps Vercel inference fully in TypeScript—Python is needed only to retrain the checked-in artifact.

Install training dependencies and regenerate after changing the source data:

```bash
python3 -m pip install -r requirements.txt
python3 scripts/clean_books.py
python3 scripts/train_tfidf.py
```

## Recommendations API

`POST /api/recommendations` accepts `{ "query": string, "age"?: number }` and returns up to eight scored books. The browser calls this endpoint; neither the model artifact nor the complete catalog is sent to the client.

If an age is selected, books whose known age range excludes that age are removed before ranking results are returned. Books missing both age bounds are retained and returned with `ageSuitabilityUnverified: true`; the UI explicitly labels them “Age suitability unverified.”

## Validation

Run the requested scenario checks with:

```bash
python3 scripts/evaluate_recommendations.py
```

The current data produces meaningful leading matches for a new school (`New Kid`) and extended family (`Full, Full, Full of Love`). “Making new friends” retrieves books whose descriptions mention friends, but its highest matches are broader friendship/adventure stories. That result illustrates the main limitation: lexical TF-IDF cannot understand synonyms, intent, emotional context, or whether a product description accurately captures the book’s full story. Scores also depend on sparse, retailer-supplied descriptions; age filtering is only as reliable as the source age metadata. Future semantic retrieval can address those limitations, but is intentionally out of scope for this phase.
