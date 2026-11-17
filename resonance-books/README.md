# Resonance books

Resonance recommends real books from the checked-in children’s-book dataset. The app combines an offline TF-IDF retrieval model with an API-ready LLM layer. It starts in fully functional demo mode and does not require an API key.

## Recommendation workflow

1. **Interpret.** The LLM service turns a child’s natural-language situation and optional age into a primary experience, themes, emotions, and search keywords.
2. **Retrieve.** The original query plus those concepts are scored against cleaned book descriptions using the existing scikit-learn TF-IDF artifact and cosine similarity. Known incompatible age ranges are filtered; unknown age records remain and are explicitly labeled in the UI.
3. **Explain.** The selected service produces one explanation for each retrieved, dataset-backed book.
4. **Validate.** Every recommendation must have a stable dataset ID. Live explanations must map exactly to those IDs, cover every returned book, and pass JSON/schema validation. Invalid or failed live output never introduces a book; the app returns clearly labeled ML-only fallback explanations instead.

## Demo mode (default)

Set `LLM_MODE=demo` (or leave it unset). Deterministic keyword mappings interpret school, family, friendship, and moving-related searches. Explanations are local templates and the UI labels them **Demo explanation**. Retrieval, age filtering, titles, descriptions, and purchase links are always real dataset data.

## Live OpenAI mode

Copy the environment template and configure server-side variables:

```bash
cp .env.example .env.local
# Set these values in .env.local or in your Vercel project settings:
LLM_MODE=live
OPENAI_API_KEY=your_server_side_key
OPENAI_MODEL=gpt-4o-mini
```

Live mode uses the official OpenAI SDK and the Responses API with strict JSON-schema output for both interpretation and explanations. `gpt-4o-mini` is the configured cost-efficient default. If `LLM_MODE=live` is selected without a key, the API reports a clear configuration error; it never claims that demo output is live output.

## Data and TF-IDF workflow

`scripts/clean_books.py` removes exact duplicate source rows, normalizes description text, and extracts known numeric age bounds into `books_cleaned.json`. `scripts/train_tfidf.py` fits scikit-learn’s `TfidfVectorizer` on normalized descriptions with unigrams, bigrams, sublinear term frequency, smoothed IDF, and L2 normalization. It exports vocabulary, IDF weights, and sparse document vectors to `app/data/tfidf_model.json` for Next.js/Vercel inference without a Python server.

Retrain after source-data changes:

```bash
python3 -m pip install -r requirements.txt
python3 scripts/clean_books.py
python3 scripts/train_tfidf.py
```

## Run and test

```bash
npm run dev
npm test
npm run lint
npx next build --webpack
```

`npm test` covers demo-mode workflow searches for starting a new school, meeting extended family, and making new friends. It also uses a mocked OpenAI client to test live structured request shape, successful parsing, invalid output, unknown book IDs, and missing-key handling.

## Limitations

TF-IDF is lexical: it cannot reliably infer synonyms, emotional nuance, or intent, and results are limited by retailer-style descriptions and source age metadata. Demo interpretations and explanations are deliberately simple simulations. Live mode has automated request/response validation, but a real OpenAI call still needs to be verified with your project key and deployment environment. The LLM never chooses books; it only interprets a query and explains TF-IDF-retrieved dataset books.
