# Resonance books

Resonance recommends real books from its checked-in children’s-book dataset. It combines offline TF-IDF retrieval with an API-ready LLM layer, while remaining fully functional in demo mode without an API key.

## Recommendation workflow

1. **Interpret:** the LLM service identifies a primary experience, themes, emotions, and keywords from the child’s situation and optional age.
2. **Retrieve:** the original query plus those concepts are ranked against normalized descriptions with scikit-learn TF-IDF and cosine similarity. Known incompatible age ranges are excluded; unknown ages remain explicitly labeled.
3. **Explain:** the service creates one explanation for each retrieved, dataset-backed book.
4. **Validate:** recommendations must have valid dataset IDs. Live explanations must match every retrieved ID and pass JSON/schema and unsupported-claim validation. Failed live output falls back to clearly labeled ML-only explanations.

## LLM modes

`LLM_MODE=demo` is the default. It uses deterministic mappings for school, family, friendship, and moving searches, and labels output as **Demo explanation**.

For live mode, copy `.env.example` to `.env.local` or configure Vercel server-side variables:

```bash
LLM_MODE=live
OPENAI_API_KEY=your_server_side_key
OPENAI_MODEL=gpt-4o-mini
```

Live mode uses the official OpenAI SDK Responses API with strict JSON-schema output. A missing key produces a clear configuration error and never substitutes demo output while claiming live mode.

## Data and TF-IDF workflow

`scripts/clean_books.py` removes exact duplicate source rows, normalizes descriptions, and extracts numeric age bounds into `books_cleaned.json`. `scripts/train_tfidf.py` fits scikit-learn `TfidfVectorizer` on normalized descriptions with unigrams, bigrams, sublinear term frequency, smoothed IDF, and L2 normalization. It exports a sparse model artifact for Next.js/Vercel inference without a Python server.

Regenerate after changing source data:

```bash
python3 -m pip install -r requirements.txt
python3 scripts/clean_books.py
python3 scripts/train_tfidf.py
```

## Run and validate

```bash
npm run dev
npm test
npm run lint
npx next build --webpack
python3 scripts/evaluate_recommendations.py
```

The automated tests cover the demo workflow for school, extended-family, and friendship searches, plus mocked live request shape, response parsing, invalid output, unknown IDs, missing-key behavior, and ML fallback.

## Limitations

TF-IDF is lexical and depends on retailer-style descriptions and source age metadata. It cannot reliably infer synonyms, emotional nuance, or intent. Demo interpretations are intentionally simple; the LLM only interprets/explains records retrieved from the dataset and never selects new books.
