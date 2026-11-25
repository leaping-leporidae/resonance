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

## Open Library cover metadata policy

Resonance’s catalog does not make runtime Open Library Search API requests. When cover metadata is approved, it is prepared offline from the official [Open Library data dumps](https://openlibrary.org/developers/dumps) and stored as a small sidecar keyed by the existing Resonance book ID. The sidecar may contain a work ID, a positive cover ID, a direct `https://covers.openlibrary.org/b/id/<cover-id>-M.jpg?default=false` URL, provenance, confidence, and review status; it never contains downloaded image binaries.

Cover IDs establish only that Open Library associates an image with a matched work. They do not establish that the artwork is the correct edition or visually appropriate, so uncertain matches require human review. Once cover rendering is approved, images must be requested directly from `covers.openlibrary.org` (not proxied through Next.js or Vercel image optimization), loaded lazily at medium size, and replaced with a local placeholder on failure. Resonance does not send caregiver searches, child ages, or personal experiences to Open Library.

This approach follows Open Library’s guidance to use [bulk dumps](https://openlibrary.org/developers/dumps) for bulk metadata work and its [Covers API guidance](https://openlibrary.org/dev/docs/api/covers) not to crawl cover URLs. Covers remain subject to the rights of their respective owners; Open Library/Internet Archive’s data availability does not grant a blanket right to redistribute cover-image binaries. The product UI should acknowledge and link to [Open Library](https://openlibrary.org/) when this metadata is shown.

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
