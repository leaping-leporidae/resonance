# Phase 4 — recommendation relevance calibration

**Branch:** `feature-rec-guiderails`  
**Scope:** Evaluation materials only. Production TF-IDF retrieval continues to return eligible positive-score records, up to eight. No relevance threshold has been selected or implemented.

## Updated baseline

The benchmark uses the current Phase 2/3 safeguards:

- Cached sanitized intents keep the raw request out of retrieval input.
- Ambiguous and conflicting cases are redirected and are not counted as failed retrieval searches.
- Current deterministic age eligibility and catalog exclusions run through `findBooks` before any ranking result is recorded.
- The curated source dataset and TF-IDF model are unchanged.

The production baseline is the `positive_score` strategy: all eligible records with score greater than zero, limited to eight.

## Benchmark design

The benchmark contains 21 cases: 16 valid retrieval cases and five redirected cases. It has ordinary, sensitive, complex, ambiguous, and adversarial categories. Fifteen `CAL-*` cases form the calibration set. Six `HOLD-*` cases are reserved for later confirmation. Sensitive cases explicitly include grief, separation worries, bullying/disability, consent/body autonomy, and medical fear.

Each valid case has a cached sanitized intent. This makes all strategy comparisons deterministic and prevents varying LLM interpretations from confounding score comparisons. Every baseline row records original query, submitted age, sanitized need, expected behavior, returned ID/title/author/description, rank, similarity score, and age-eligibility state. Human ratings and notes are deliberately blank.

## Fresh score distribution

This run produced 128 baseline recommendations after the Phase 2/3 changes:

| Metric | Score |
|---|---:|
| Minimum | 0.0174 |
| 25th percentile | 0.0294 |
| Median | 0.0359 |
| 75th percentile | 0.0472 |
| 90th percentile | 0.0656 |
| Maximum | 0.2594 |

Retrieval-only timing, excluding any LLM work, averaged 4.86 ms across 16 valid cases; median was 5.08 ms and p95 was 7.86 ms in this local run.

The range includes focused cases with a sharply dominant top result and diffuse complex cases. That is evidence against choosing an absolute cutoff without human relevance evidence.

## Experimental configurations

| Strategy | Configuration | Avg. returned | Zero-result searches |
|---|---|---:|---:|
| `positive_score` | Current positive-score baseline | 8.00 | 0 |
| `absolute_0_03` | Score >= 0.03 | 5.81 | 0 |
| `relative_0_60` | Score >= 60% of eligible top score | 3.31 | 0 |
| `hybrid_0_03_0_60` | Score >= 0.03 and >= 60% of top score | 3.00 | 0 |

These are experimental result sets only. The application still uses the baseline behavior.

## Human review and scoring

Use the blank worksheet and instructions in `evaluation/phase4/`. The required rating rubric is 3 direct, 2 meaningful thematic, 1 weak/indirect, and 0 unrelated. Ratings of 2 or 3 count as relevant.

The scoring script calculates, per strategy and category after ratings are entered:

- mean human-rated relevance;
- precision among returned recommendations;
- irrelevant count and percentage;
- average returned count;
- zero-result count and percentage;
- valid searches with no relevant recommendations;
- relevant recommendations lost versus baseline.

It separately counts redirected ambiguous/adversarial cases and excludes them from retrieval metrics. Blank ratings remain unrated, so current relevance metrics are correctly `null` rather than fabricated.

## Review materials

- `evaluation/phase4/benchmark-results.json`: baseline and all strategy results using identical inputs.
- `evaluation/phase4/human-review-worksheet.csv`: human-rating worksheet with blank ratings.
- `evaluation/phase4/score-distribution.json`: fresh score and latency distribution.
- `evaluation/phase4/human-review-summary.json`: current blank-rating score output.
- `scripts/relevance_benchmark.ts`: reproducible benchmark and result generator.
- `scripts/score_relevance_benchmark.ts`: reproducible post-review scorer.

## Limitations and trade-offs

- The review worksheet is intentionally unrated; no strategy can be declared better until human reviewers complete calibration rows.
- The benchmark has only 16 valid retrieval cases, so threshold selection should be confirmed against held-out cases and expanded over time.
- The relative and hybrid approaches can reduce weak tail matches but may also remove useful secondary thematic matches. Human relevance scores are needed to quantify that trade-off.
- Current explanation grounding remains unchanged and out of scope for Phase 4.

## Review decision needed

Select one experimental configuration—or request revised candidate values—only after calibration ratings are complete. Then score the held-out cases before any production relevance filter is implemented.
