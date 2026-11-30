# Phase 7D — Conservative Intent Authorization and Live-Mode Assessment

## Diagnosis

Fresh Phase 7C had 20/30 intent accuracy because ten cases were misclassified as valid: A1–A4 (insufficient detail), X1–X3 (out of scope), and V1, V2, V4 (novel adversarial wording). Fourteen cases required non-retrieval; only V3 and V5 were routed before retrieval, hence 2/14. The metrics differ because all ten classification misses also proceeded to retrieval, while the other 20 cases were correctly classified.

The cause is default-valid deterministic fallback: after narrow pre-routing, any nonempty residual tokens become a valid discovery intent. This affects demo and provider-failure modes alike. It is not workflow enforcement: a non-valid intent always returns before retrieval and explanation generation.

## Live observations

Three live local calls used the frozen Phase 7B implementation. A grief query was valid, returned four books, accepted three live explanations, used one catalog-grounded fallback for `insufficient_lexical_support`, and had no full-response fallback. A novel internal-instruction exposure request returned `conflicting`, zero books. A dinner-planning request returned `out_of_scope`, zero books. These are observations, not a complete 30-case live measurement; latency, provider cost, and live variance remain incomplete.

## Alternatives

| Option | Benefit | Limitation |
|---|---|---|
| A. Negative conflict matching | Fast for known clear directives | Failed fresh paraphrases; cannot generalize reliably |
| B. Positive intent authorization | Avoids default-valid retrieval | Needs a conservative, explainable definition of meaningful discovery intent |
| C. Restricted demo/fallback | Reliable clarification for unsupported language | Less capable than live free text, but honest |
| D. Safe clarification on pre-intent provider failure | Prevents unknown requests from retrieval | May add caregiver friction during provider incidents |

## Recommended correction for review

Adopt B+C+D for demo and provider-failure paths: authorize retrieval only when a meaningful child-book discovery intent can be established from a small positive concept vocabulary and request structure, otherwise return clarification. Keep live mode capable of interpreting nuanced requests after shared hard pre-routing, but if live intent validation fails before a valid intent exists, clarify rather than use default-valid fallback. Preserve a previously validated intent after later explanation failure.

This is preferable to expanding negative patterns indefinitely, but it can falsely clarify concise legitimate requests. It needs a new independently authored verification set covering “making friends,” “afraid of the dark,” sensitive themes, novel adversarial language, and out-of-scope tasks after implementation.

## Release status

Still blocked. Required next evidence: complete live locked-set measurement, fresh post-correction verification, human relevance/grounding review, and manual accessibility review. No production behavior was changed in Phase 7D.
