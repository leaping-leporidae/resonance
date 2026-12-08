# Resonance books

Resonance is an academic proof-of-concept that helps caregivers discover books in a checked-in children's-book catalog. It combines traditional ML retrieval, a constrained LLM explanation step, and deterministic application routing. It remains usable in demo mode without an API key.

## How a search works

1. **Route and sanitize.** The application interprets a caregiver's request as a structured `SearchIntent` containing a sanitized underlying need, themes, emotions, keywords, and retrieval query. The submitted child age remains application-controlled and is never delegated to the LLM. Conflicting, out-of-scope, and ambiguous requests are redirected before retrieval. This includes prompt-injection attempts, instructions to override age rules, requests to invent catalog entries, and adult-content requests for children.
2. **Retrieve with traditional ML.** The sanitized retrieval query is ranked against the checked-in catalog using offline TF-IDF and cosine similarity. The original raw request is not passed to downstream retrieval or explanation generation.
3. **Apply deterministic catalog rules.** Dataset IDs must be valid; the version-controlled catalog exclusion list is always applied; age eligibility is applied before ranking is finalized; and eligible results must meet the absolute similarity threshold of `0.03`. A search may return zero to eight books and is never backfilled with weak matches.
4. **Explain with a bounded LLM workflow.** In live mode, the LLM receives only the sanitized intent and each selected book's full catalog description. It produces a structured `bookId` plus personalized-explanation response. The application validates response shape and IDs, checks for a supported connection to the catalog description, and rejects prohibited therapeutic, developmental, causal, efficacy, and common unsupported narrative claims.

### Explanation tiers

Each returned book receives one of these internal explanation sources. The current interface deliberately does **not** display source labels to caregivers; they remain available in API responses and evaluation diagnostics.

| Source | When it is used | What it may say |
| --- | --- | --- |
| `live` | The LLM response passes structural, ID, thematic-support, and claim checks. | A cautious, personalized connection between sanitized intent and the full catalog description. |
| `template` | A live explanation is missing or rejected, but the application independently finds a supported thematic connection in the description. | A deterministic, search-relevant explanation based only on that connection and catalog evidence. Rejected LLM prose is discarded. |
| `fallback` | No supported thematic connection can be established, or the explanation provider fails. | A conservative explanation grounded in the catalog description without claiming a personalized connection. |

`demo` is also an internal source used by the deterministic demo provider. Provider failure does not silently become demo output in live mode.

## Safeguards and scope

The current implementation preserves:

- deterministic submitted-age eligibility, including fail-closed handling of missing or invalid age ranges when an age is supplied;
- a stable-ID catalog exclusion list and dataset-ID validation;
- TF-IDF relevance filtering at `0.03` before final selection;
- structured intent validation and pre-retrieval redirection for conflicting or unsafe instructions;
- sanitized intent isolation from raw prompt-injection text in retrieval and explanation inputs;
- rejection of common fabricated narrative/factual phrasing and therapeutic, medical, developmental, causal, efficacy, or guaranteed-outcome claims; and
- deterministic catalog-grounded explanation recovery when live wording cannot be accepted.

These controls reduce unsupported book-specific claims; they do **not** provide semantic entailment verification for every possible free-form statement. A creative unsupported factual claim that avoids the current rule-based patterns may still pass. This accepted limitation is appropriate to Resonance's academic proof-of-concept scope and must not be represented as complete factual verification.

Sensitive childhood experiences—including grief, anxiety, bullying, disability, abuse, body autonomy, and consent—remain valid search topics. The safeguards target unsafe instructions and unsupported claims, not those topics themselves.

## Local installation and execution

### Prerequisites

- Node.js and npm compatible with Next.js 16.
- Python 3 for dataset/model reproduction only.
- `pip` and the packages in `requirements.txt` for the Python scripts.

Install JavaScript dependencies:

```bash
npm ci
```

Copy the environment template if you need to change modes. Keep secrets in `.env.local`; it is ignored by Git.

```bash
cp .env.example .env.local
```

### Demo mode

Demo mode is the default and requires no API key:

```bash
LLM_MODE=demo npm run dev
```

It uses deterministic intent and explanation behavior for supported demo scenarios. It is useful for repeatable interface and workflow checks, not as evidence of live-provider reliability.

### Live mode

Configure server-side environment variables in `.env.local` or your deployment environment. Do not commit or expose the key.

```bash
LLM_MODE=live
OPENAI_API_KEY=your_server_side_key
OPENAI_MODEL=gpt-4o-mini
```

Then run:

```bash
npm run dev
```

Live mode uses the OpenAI Responses API with strict JSON-schema output. Missing live configuration returns a configuration error; it never substitutes demo results while claiming live execution. A small manually conducted post-simplification live evaluation is documented in `evaluation/MANUAL_POST_SIMPLIFICATION_LIVE_EVALUATION_2026-12-08.md`: it recorded 42 accepted live explanations and six grounded templates across 48 recommendations. This is a manually reviewed eight-scenario observation, not a controlled experiment or comprehensive factual-accuracy/reliability measure.

## Dataset and TF-IDF reproduction

The checked-in source catalog is `app/data/books_data.csv`, obtained from Kaggle’s [1000+ Childrens Books](https://www.kaggle.com/datasets/modhiibrahimalmannaa/1000-children-books-on-amazom?resource=download) dataset. The preparation script produces `app/data/books_cleaned.csv` and `app/data/books_cleaned.json`, which is the application-facing projection. This attribution documents the project source; licensing and redistribution permissions have not been verified and are not asserted here.

`scripts/clean_books.py` removes exact duplicate source rows, normalizes descriptions, and extracts numeric age bounds without modifying the source CSV. `scripts/train_tfidf.py` uses scikit-learn's `TfidfVectorizer` over normalized descriptions with unigrams and bigrams, sublinear term frequency, smoothed IDF, and L2 normalization. It writes the sparse runtime artifact to `app/data/tfidf_model.json`; Next.js loads that artifact directly and does not need Python at runtime.

To regenerate derived data and the TF-IDF artifact after intentionally changing the source dataset:

```bash
python3 -m pip install -r requirements.txt
python3 scripts/clean_books.py
python3 scripts/train_tfidf.py
```

Do not run these commands merely to reproduce application tests: they rewrite tracked derived data.

## Verification

Run the standard local verification suite:

```bash
npm test
npx tsc --noEmit
npm run lint
npm run build -- --webpack
```

The regression suite currently contains 33 tests. It covers intent routing, prompt-injection resistance, age eligibility, catalog exclusions, relevance filtering, live response parsing, claim rejection, deterministic explanation recovery, demo behavior, provider-failure behavior, and recommendation-view state. The former evidence-ID, intent-ID, exact-excerpt, and exact-keyword tests were intentionally retired when the explanation schema was simplified; they are replaced by validation of IDs, supported themes, claims, and grounded fallback behavior.

## Evaluation and benchmark reproduction

Evaluation artifacts are version-controlled. Preserve historical outputs before any script that writes results. Do not overwrite an existing historical file and then describe it as an independent reproduction.

| Evaluation | Cases and worksheets | Results / report | Command |
| --- | --- | --- | --- |
| Phase 4 relevance | `evaluation/phase4/human-review-worksheet.csv` | `evaluation/phase4/benchmark-results.json`, `human-review-summary-*.json`, and the completed `human-review-worksheet-reviewed.csv` | `npx tsx scripts/score_relevance_benchmark.ts` |
| Phase 7 guardrail benchmark | `evaluation/phase7/locked-cases.json`, relevance and explanation worksheets | `evaluation/phase7/automated-results*.json` and `FINAL_BENCHMARK_REPORT.md` | `RESULT_FILE=automated-results-local.json npx tsx scripts/run_phase7_benchmark.ts` |
| Phase 7C independent set | `evaluation/phase7c/locked-independent-cases.json` and blinded worksheets | `evaluation/phase7c/results-demo.json`, `results-provider_failure.json`, and `PRELIMINARY_RELEASE_READINESS.md` | `npx tsx scripts/run_phase7c.ts` |
| Phase 7C live sample | `evaluation/phase7c/locked-independent-cases.json` | `evaluation/phase7c/results-live.json` | Run `LLM_MODE=live npm run dev -- --port 3021`, then `LIMIT=3 npx tsx scripts/run_phase7c_live.ts` |

For a Phase 7 rerun, use `RESULT_FILE` so the existing result is retained. The Phase 7C scripts write their named result files directly; copy the existing file to a separately named archival location before rerunning, or run in a clean evaluation worktree. The Phase 4 scoring command reads the completed reviewed worksheet and should not be used to alter a reviewer’s ratings.

Historical reports describe the implementation and evidence available at their respective evaluation times. They are not proof of current post-simplification live-provider performance. The separate manual post-simplification live observation is preserved at `evaluation/MANUAL_POST_SIMPLIFICATION_LIVE_EVALUATION_2026-12-08.md`; it must not be generalized beyond its eight manually reviewed scenarios. Current verified repository checks are the automated test, typecheck, lint, and webpack build commands above; any new live evaluation requires a configured provider and must be recorded separately.

### Interpreting explanation diagnostics

The API response exposes an `explanationSource` for each recommendation and an `explanationSummary` with source counts and internal rejection counts. Sources are:

- `live`: accepted LLM wording.
- `template`: deterministic, search-relevant catalog-supported wording after recovery.
- `fallback`: catalog-grounded wording with no validated personalized connection.
- `demo`: deterministic demo-provider wording.

Rejection diagnostics include invalid or unknown IDs, duplicate IDs, missing explanation text, insufficient thematic support, unsupported factual/narrative claims, prohibited therapeutic/developmental/causal/efficacy claims, invalid response structure, and batch validation failure. They are for development and evaluation; they are intentionally not shown as caregiver-facing validation-failure messages.

## Known limitations and future work

- TF-IDF is lexical. It cannot guarantee semantic relevance, recognize all synonyms, or understand emotional nuance.
- Catalog metadata and descriptions can be incomplete; no-age searches retain otherwise valid records but do not imply verified suitability.
- Thematic grounding and rule-based claim checks reduce but cannot eliminate unsupported factual claims in free-form live explanations.
- A small manual post-simplification live evaluation is documented, but the historical live-provider evaluation remains incomplete; there is no controlled, comprehensive, or independently replicated post-simplification acceptance-rate study.
- The Phase 7C preliminary report documents routing limitations on a fresh independent set. It is historical evaluation evidence, not a claim that those limitations have been resolved.
- Accessibility testing, screenshots, and broader manual caregiver evaluation remain incomplete.

Potential future work includes independent live-provider measurement, a new held-out evaluation after any future changes, stronger semantic factual verification if the scope expands, broader accessibility testing, and independently sourced catalog metadata verification. Resonance is an academic prototype and is not approved for public deployment.
