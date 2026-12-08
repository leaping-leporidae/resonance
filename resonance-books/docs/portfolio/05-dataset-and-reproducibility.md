# Dataset and reproducibility

## Dataset source, attribution, and licensing

The repository identifies `app/data/books_data.csv` as the checked-in curated source catalog, obtained from Kaggle’s [1000+ Childrens Books](https://www.kaggle.com/datasets/modhiibrahimalmannaa/1000-children-books-on-amazom?resource=download) dataset. This attribution does **not** verify the source’s license or any redistribution permission. Confirm licensing and public-reuse rights manually before release. [README](../../README.md)

The separate metadata-enrichment audit is not a source replacement. It records 1,200 Resonance records, eight previously human-confirmed Goodreads edition matches, and no Open Library requests or filled Open Library identifiers. It is a documented offline audit, not a new cover-data integration. [metadata audit](../../app/data/metadata_enrichment/v1/METADATA_ENRICHMENT_AUDIT.md)

## Dataset shape and preparation

| Artifact | Purpose |
| --- | --- |
| `app/data/books_data.csv` | Preserved source catalog. |
| `app/data/books_cleaned.csv` | Derived cleaned table. |
| `app/data/books_cleaned.json` | Application-facing projection loaded at runtime. |
| `app/data/tfidf_model.json` | Precomputed sparse TF-IDF runtime artifact. |
| `app/data/metadata_enrichment/v1/*` | Preserved, unintegrated metadata-audit artifacts. |

Documented source fields include `Name`, `Series`, `Description`, `Author`, `Age`, rating, pricing, format, publication, product-detail, bestseller, and link fields. Derived output normalizes descriptions and extracts numeric age bounds. The documented record count is 1,200. [source header](../../app/data/books_data.csv) [derived JSON](../../app/data/books_cleaned.json) [README](../../README.md)

`scripts/clean_books.py` removes exact duplicate source rows, normalizes descriptions, and parses age bounds without modifying the original source. Do not run it merely to test the application because it rewrites tracked derived files. [README](../../README.md)

## TF-IDF implementation

`scripts/train_tfidf.py` trains scikit-learn `TfidfVectorizer` on normalized descriptions using unigrams/bigrams, sublinear term frequency, smoothed IDF, and L2 normalization. It serializes the model into `app/data/tfidf_model.json`; runtime retrieval loads that artifact directly. `lib/recommendations.ts` constructs the sanitized query vector, calculates cosine similarity, applies eligibility and the 0.03 threshold, then returns at most eight records. [README](../../README.md) [training script](../../scripts/train_tfidf.py) [runtime retrieval](../../lib/recommendations.ts)

## Local setup

Prerequisites: Node.js/npm compatible with Next.js 16. Python 3 plus the repository requirements are needed only when intentionally regenerating derived data/model artifacts.

```bash
npm ci
cp .env.example .env.local
```

### Demo mode

```bash
LLM_MODE=demo npm run dev
```

Demo mode is deterministic for supported scenarios and requires no API key. It is useful for reproducible UI/workflow checks, not live-provider evidence. [README](../../README.md) [demo provider](../../lib/llm/demo.ts)

### Live mode

Use server-side variables in untracked `.env.local`:

```bash
LLM_MODE=live
OPENAI_API_KEY=your_server_side_key
OPENAI_MODEL=gpt-4o-mini
```

Then run `npm run dev`. Do not commit the key. Live mode uses the OpenAI Responses API and returns a configuration error rather than silently claiming demo output when configuration is missing. [README](../../README.md) [OpenAI adapter](../../lib/llm/openai.ts)

## Intentional data/model regeneration

Only after intentionally changing the source catalog:

```bash
python3 -m pip install -r requirements.txt
python3 scripts/clean_books.py
python3 scripts/train_tfidf.py
```

These scripts rewrite tracked derived artifacts. Archive/commit intended changes deliberately; do not run them as a routine verification command. [README](../../README.md)

## Verification and benchmarks

```bash
npm test
npx tsc --noEmit
npm run lint
npm run build -- --webpack
```

The regression suite currently contains 33 tests. The added recommendation-view state tests are in `tests/recommendation-view.test.ts`. [package scripts](../../package.json) [view tests](../../tests/recommendation-view.test.ts) [README](../../README.md)

For benchmark commands, source locations, and preservation rules, see [benchmark documentation](03-benchmark.md) and [README evaluation section](../../README.md). Always create a separately named result file or archival copy before rerunning a script that writes output.
