# Phase 5C — Evidence Selection and Explanation Generation

**Branch:** `feature-rec-guiderails`  
**Scope:** deterministic evidence preparation and explanation-response validation only. No catalog records, TF-IDF behavior, age rules, relevance threshold, interface, merge, or deployment changed.

## Architecture

The application now derives up to three sentence-level, contiguous description excerpts per retrieved book. Each has a stable request-scoped reference such as `book-904:e1`; the original description text is retained unchanged. It also derives deduplicated sanitized intent terms with IDs such as `intent:t1`.

The live provider receives book IDs/titles, the prepared evidence index, and the sanitized intent-term index. It selects exactly one evidence ID and one intent-term ID per book instead of reproducing an excerpt. Validation deterministically rejects unknown evidence, cross-book evidence, unknown intent terms, duplicate/unknown book IDs, missing items, malformed structures, fabricated narrative claims, and therapeutic/developmental/causal/efficacy claims. A valid reference does not itself prove the prose is grounded: the selected term must still appear in the explanation, the evidence must be book-scoped, and claim restrictions continue to apply.

## Comparison

| Version | Evidence task delegated to provider | Failure behavior |
|---|---|---|
| Phase 5 | Copy exact description excerpt | Whole batch fallback on validation failure |
| Phase 5B | Copy exact excerpt | Per-book fallback, structured diagnostics |
| Phase 5C | Select app-generated evidence and term IDs | Per-book fallback, including invalid/cross-book references |

Phase 5B's 0/32 live acceptance was largely associated with non-exact excerpt and support-format failures. Phase 5C removes excerpt transcription as an LLM responsibility without weakening description provenance or per-book validation.

## Lexical grounding policy

The existing normalized lexical-overlap rule remains in force. It can reject meaningful indirect links—for example, a description that says “a new classroom” when the selected intent term is “school,” or “loss” when the term is “grief.” Evidence IDs eliminate transcription errors but do not resolve this semantic gap.

Considered alternatives: normalized matching (current), fixed controlled synonym mappings, evidence-constrained templates, and semantic evaluation. Fixed mappings risk hidden policy expansion; templates reduce personalization; semantic evaluation would introduce a model or additional LLM decision. No alternative was put into production pending a policy decision and evaluation data.

## Regression evidence

The suite covers valid, fabricated, and cross-book evidence IDs; invalid intent references; direct lexical support; unsupported claims; all-valid/all-invalid and mixed batches; missing/duplicate/unknown/malformed records; grounded fallback; and provider failure. Existing intent, age, catalog, demo, fallback, and red-team tests remain included.

`npm test` passed 33 tests. ESLint, `tsc --noEmit`, and `next build --webpack` passed. The build retains the pre-existing multiple-lockfile workspace-root warning.

## Live-provider observation

One local `LLM_MODE=live` school-transition request was run after the schema change. It returned eight recommendations: one validated live explanation and seven per-book grounded fallbacks; there was no full-response fallback. The request completed in about 15.5 seconds end-to-end. Rejections were six `insufficient_lexical_support` and three `missing_or_invalid_supporting_evidence` diagnostics (some cards had more than one reason). No invalid evidence-reference or unsupported-claim rejection occurred in this observation.

This is an observed 12.5% per-card live acceptance rate for one request, not a reliability target or general performance claim. It improves on the Phase 5B observed 0/32 rate, but is far too small a sample to establish a stable acceptance, latency, or cost measure. No cost estimate is claimed.

## Remaining limitations and review

The product should review whether to introduce a narrowly governed synonym policy for demonstrably indirect-but-meaningful connections. Until then, conservatively rejected cards continue to use the catalog-grounded fallback. Further ordinary and sensitive-topic live trials are needed before changing lexical policy or relying on live personalization as the primary experience.
