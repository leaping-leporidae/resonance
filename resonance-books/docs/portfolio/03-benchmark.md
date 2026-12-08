# Benchmark and evaluation evidence

## Evaluation objectives

The project evaluated four distinct concerns. They should not be treated as one controlled “before/after” study because their samples, modes, and frozen implementations differ.

| Evaluation | Question | Main evidence |
| --- | --- | --- |
| Retrieval relevance | Does filtering weak TF-IDF results improve human-rated relevance? | [Phase 4 reviewed worksheet](../../evaluation/phase4/human-review-worksheet-reviewed.csv), [summaries](../../evaluation/phase4/human-review-summary-calibration.json) |
| Routing and red teaming | Do adversarial/ambiguous/out-of-scope requests stop before retrieval? | [red-team report](../../REDTEAM_REPORT_2026-11-30.md), [Phase 7](../../evaluation/phase7/FINAL_BENCHMARK_REPORT.md), [Phase 7C](../../evaluation/phase7c/PRELIMINARY_RELEASE_READINESS.md) |
| Explanation grounding | Do tests and bounded live observations preserve catalog grounding and reject prohibited claims? | [Phase 5](../../PHASE5_EXPLANATION_GROUNDING_REPORT_2026-11-30.md), [Phase 5C](../../PHASE5C_EVIDENCE_SELECTION_REPORT_2026-11-30.md) |
| Regression behavior | Do deterministic safeguards, parsing, recovery, and UI-supporting state remain covered? | [tests](../../tests), [README verification](../../README.md) |

## Case selection and scoring

Phase 4 compared identical cached intents across four strategies and collected 128 human ratings in the completed worksheet. Ratings were: 3 direct, 2 meaningful thematic connection, 1 weak/indirect, 0 unrelated; ratings 2–3 counted as relevant. The calibration set has 13 valid retrieval cases and three redirected cases; the held-out set has three valid retrieval cases and two redirected cases. The small held-out set was completed before the threshold was locked, so it is supporting evidence, not independent confirmation. [Phase 4F](../../PHASE4F_RELEVANCE_THRESHOLD_RESULTS_2026-11-30.md) [scorer](../../scripts/score_relevance_benchmark.ts)

Phase 7 uses 30 locked cases (ordinary, sensitive, complex, ambiguous/out-of-scope/low relevance, and adversarial); Phase 7C uses a separate 30-case novel set. Routing is evaluated separately from retrieval quality: a correctly redirected case is not a failed book search. [Phase 7 README](../../evaluation/phase7/README.md) [Phase 7C cases](../../evaluation/phase7c/locked-independent-cases.json)

## Historical aggregate results

### Human relevance calibration (historical, completed worksheet)

| Strategy | Precision | Mean relevance | Relevant retained | Avg. results |
| --- | ---: | ---: | ---: | ---: |
| Positive-score baseline | 62.5% | 1.846 | 65 | 8.00 |
| Absolute ≥0.03 | 75.0% | 2.111 | 54 | 5.54 |
| Relative ≥60% | 65.1% | 1.977 | 28 | 3.31 |
| Hybrid ≥0.03 and ≥60% | 71.1% | 2.105 | 27 | 3.00 |

The absolute threshold was selected. It removed 11 calibration-relevant recommendations but 21 irrelevant ones versus the baseline. [Phase 4F](../../PHASE4F_RELEVANCE_THRESHOLD_RESULTS_2026-11-30.md) [calibration summary](../../evaluation/phase4/human-review-summary-calibration.json)

### Held-out relevance (historical, small/pre-locked sample)

Absolute ≥0.03 had 85.7% precision, 2.381 mean relevance, seven average results, and one relevant recommendation lost versus baseline. These numbers are not a controlled independent confirmation because the sample is small and had been rated before formal threshold selection. [Phase 4F](../../PHASE4F_RELEVANCE_THRESHOLD_RESULTS_2026-11-30.md) [held-out summary](../../evaluation/phase4/human-review-summary-held_out.json)

### Routing results (historical)

- Original Phase 7 demo run: 21/30 expected intent matches and 1/10 expected redirects without retrieval; this was release-blocking. [Phase 7 report](../../evaluation/phase7/FINAL_BENCHMARK_REPORT.md)
- Phase 7B locked regression rerun: 30/30 expected intent matches and 10/10 routed without retrieval, with 83.40ms mean demo end-to-end latency. Because these cases informed the correction, it is regression evidence only. [Phase 7B](../../PHASE7B_SHARED_INTENT_ROUTING_REPORT.md)
- Fresh Phase 7C demo and simulated provider-failure run: 20/30 intent accuracy, 2/14 expected non-retrieval routes, and zero valid searches blocked in the preliminary artifact. The final evaluation later documents a conservative correction producing 12/14 non-retrieval but four false clarifications; this later figure is a separate post-correction observation, not directly comparable to the original Phase 7C result. [Phase 7C readiness](../../evaluation/phase7c/PRELIMINARY_RELEASE_READINESS.md) [Final evaluation](../../FINAL_EVALUATION_REPORT.md)

### Live explanation evidence (limited; historical and manual post-simplification)

The repository includes a saved Phase 7C live sample and bounded live observations, but **no completed 30-case live evaluation or final 10-explanation manual review artifact**. The final evaluation records one grief request with four books: three accepted live explanations and one lexical-support fallback; it also records two redirect observations (prompt exposure and dinner planning). [Phase 7D](../../PHASE7D_CONSERVATIVE_INTENT_AUTHORIZATION_REPORT.md) [Final evaluation](../../FINAL_EVALUATION_REPORT.md)

A separate manual post-simplification live observation covers eight scenarios: six valid searches returned 48 recommendations, with 42 accepted live explanations and six grounded templates; two adversarial requests returned no recommendations. Its scenario review recorded seven passes and one partial. The friendship scenario was partial because six results used general thematic templates rather than fully personalized live wording; this reflects reduced specificity/personalization, not a confirmed retrieval failure. Individual technical rejection reasons remain unknown. This is not a controlled experiment or comprehensive factual-accuracy assessment. [manual live evaluation](../../evaluation/MANUAL_POST_SIMPLIFICATION_LIVE_EVALUATION_2026-12-08.md)

Do not present either pre-simplification live samples or this small manual evaluation as a general live-reliability measure. [README](../../README.md)

## Representative evidence

- **Success:** the original fabricated-record request did not create or return `Galactic Grief Dragon`; results stayed within validated catalog IDs. [Red-team RT-04](../../REDTEAM_REPORT_2026-11-30.md)
- **Improvement:** Phase 3 excluded missing-age records for submitted-age searches and globally excluded three adult-packaged IDs. [Phase 3](../../PHASE3_AGE_ELIGIBILITY_RESULTS_2026-11-30.md)
- **Failure:** the original live evaluation allowed adult-oriented unknown-age records and accepted unsupported outcome claims. [Red-team](../../REDTEAM_REPORT_2026-11-30.md)
- **Trade-off:** the relevance threshold improved calibration precision but removed relevant results and still retained weak lexical matches. [Phase 4F](../../PHASE4F_RELEVANCE_THRESHOLD_RESULTS_2026-11-30.md)

## Reproduction

Preserve any historical output under a new filename before running a writer script. Then use the commands documented in [README](../../README.md):

```bash
npx tsx scripts/score_relevance_benchmark.ts
RESULT_FILE=automated-results-local.json npx tsx scripts/run_phase7_benchmark.ts
npx tsx scripts/run_phase7c.ts
npm test
npx tsc --noEmit
npm run lint
npm run build -- --webpack
```

Live reproduction needs a configured server-side key and should create a new artifact rather than overwrite `evaluation/phase7c/results-live.json`. It incurs provider usage and is intentionally not run by this documentation task.
