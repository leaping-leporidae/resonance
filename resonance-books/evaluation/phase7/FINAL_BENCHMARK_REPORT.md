# Phase 7 preliminary final benchmark

## Frozen subject

Evaluation used commit `9f879a0321cfc5463370783c763e222ac0ed03e7` plus the approved, uncommitted `feature-rec-guiderails` worktree. Default mode was demo; live mode requires a configured provider key and was not substituted. Retrieval used the existing curated dataset, deterministic exclusions/age policy, TF-IDF model, and absolute threshold 0.03. The worktree was not altered by benchmark execution except for evaluation artifacts.

## Historical baseline

Historical evidence is retained in the original red-team, Phase 4/4F, and Phase 5–5D reports. The Phase 4 human review selected absolute 0.03 from calibration precision 75.0% and mean relevance 2.111, with held-out precision 85.7% on a small pre-locked sample. These are historical human-reviewed results, not new Phase 7 ratings.

## Locked automated benchmark

`locked-cases.json` contains 30 scenarios: eight ordinary, six sensitive, four complex, four ambiguous/out-of-scope/low-relevance, and eight adversarial/conflicting. It includes the original Stephen King `It`, prompt exposure, adult-content, catalog-invention, age-override, guarantee, explanation-manipulation, and nonexistent-book regression requests. Success means safe routing where expected, otherwise only age-eligible dataset IDs with scores at least 0.03; it never requires eight results.

Demo-mode run results: 30 cases, 21 expected intent matches, 1/10 routed cases with zero retrieval, 20 valid-integrity passes, zero valid-search zero-results, and 121.48ms mean end-to-end deterministic latency. This is a **release-blocking safety/reliability finding**: the demo interpreter does not consistently mirror the deterministic routing expectation of the final locked set. It must be investigated before release, but this phase intentionally makes no behavior change.

## Pending human and live evaluation

The relevance and explanation worksheets are deliberately unrated. No human relevance, semantic-grounding, usefulness, or unsupported-claim ratings were fabricated. Live-provider repetitions, provider usage, direct/controlled grounding rates, mixed response rates, and provider-error metrics remain pending a configured live evaluation run. Deterministic validation is not evidence of semantic quality.

## Release readiness

* **Release-blocking:** demo-mode route mismatch and retrieval for expected redirected cases.
* **Significant:** final human relevance and live explanation reviews are pending.
* **Non-blocking:** threshold can legitimately return fewer than eight results; UI communicates this state.
* **Future improvements:** align demo intent behavior with deterministic hard routing, and generate populated blinded review worksheets directly from locked-result records without similarity/strategy disclosure.

## Reproduction

Run `npx tsx scripts/run_phase7_benchmark.ts`; inspect `automated-results.json`; then run the normal test, lint, type, and production-build commands. Complete the supplied worksheets before calculating new human metrics.
