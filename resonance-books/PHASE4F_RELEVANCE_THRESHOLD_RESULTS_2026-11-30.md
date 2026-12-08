# Phase 4F — Relevance Threshold Selection

## Human evaluation method

The completed reviewer worksheet is preserved as `evaluation/phase4/human-review-worksheet-reviewed.csv`; the original blank worksheet remains unchanged. Ratings use the established rubric: 3 direct, 2 meaningful thematic connection, 1 weak/indirect, 0 unrelated. The scorer matches rows by case ID and stable book ID and uses original full-precision benchmark scores.

All 140 worksheet rows were present and rated data produced 128 unique case/book ratings. Redirected cases remain excluded from retrieval metrics.

## Calibration results

| Strategy | Precision | Mean relevance | Relevant retained |
|---|---:|---:|---:|
| Positive-score baseline | 62.5% | 1.846 | 65 |
| Absolute 0.03 | 75.0% | 2.111 | 54 |
| Relative 60% | 65.1% | 1.977 | 28 |
| Hybrid 0.03 + 60% | 71.1% | 2.105 | 27 |

These reproduce the supplied preliminary values to rounding. The absolute strategy removed 11 relevant recommendations relative to baseline, but retained substantially more than relative or hybrid strategies while removing 21 irrelevant recommendations.

## Held-out results

Held-out ratings were completed before the threshold was formally locked. The small held-out sample favors absolute 0.03: 85.7% precision, mean relevance 2.381, seven recommendations per search, and one relevant recommendation lost versus baseline. This is supporting evidence, not an independent confirmatory study.

## Selection and implementation

`defaultMinimumRelevanceScore = 0.03` is applied after deterministic eligibility and before selection, consistently for live, demo, and provider-failure workflows because all use `findBooks`. Scores equal to 0.03 are retained; ranking is unchanged; results may contain zero through eight books. No below-threshold backfill occurs. A valid search with no qualifying record returns `state: insufficient_relevance` and a constructive notice.

## Failure cases and limitations

The 0.03 rule loses 11 calibration-relevant and one held-out-relevant recommendations. It still retains 18 calibration irrelevant recommendations, especially in ordinary searches (58.3% precision versus 87.5% sensitive and 79.2% complex). It cannot guarantee semantic relevance: TF-IDF measures textual similarity only. The scorer and summaries in `evaluation/phase4` reproduce results from the reviewed artifact.

Run `WORKSHEET=human-review-worksheet-reviewed.csv BENCHMARK_SPLIT=calibration npx tsx scripts/score_relevance_benchmark.ts` and repeat with `held_out` to reproduce split summaries.
