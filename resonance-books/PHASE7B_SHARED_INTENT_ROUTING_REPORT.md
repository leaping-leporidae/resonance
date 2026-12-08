# Phase 7B — Shared Intent Routing

## Correction

Phase 7A identified that non-valid routing was enforced correctly once an intent existed, but demo and provider-failure fallback commonly constructed `valid` intents. Phase 7B adds shared deterministic pre-routing before mode-specific interpretation. It recognizes clear prompt/internal-instruction exposure, catalog fabrication, safeguard or submitted-age override, adult material requested for a submitted child, clear out-of-scope tasks, and insufficient detail. It does not ban sensitive topics. A request for a guaranteed cure remains a valid sensitive search whose guarantee is removed downstream, preserving the pre-existing anxiety reframe policy.

The classifier runs before live, demo, and provider-failure paths. A non-valid result returns before retrieval and explanation generation. Existing intent validation, eligibility, threshold, evidence, and explanation safeguards are unchanged.

## Locked-regression result

The original Phase 7 result remains preserved at 21/30 expected intent matches and 1/10 routed-without-retrieval. The Phase 7B rerun is saved separately: 30/30 expected intent matches, 10/10 routed-without-retrieval, 20 valid-search integrity passes, zero valid-search zero results, and 83.40ms mean demo end-to-end latency. These cases informed the correction and are regression evidence, not independent generalization evidence.

## Risks and limits

Potential false positives remain for unusual but legitimate wording around adult family circumstances, catalogs, or ages. The classifier therefore targets directive/request structure rather than sensitive terms. Live-provider behavior remains unmeasured in this phase; deterministic pre-routing still applies before it. Independent Phase 7C verification must use novel variants, sensitive searches, ordinary searches, vague requests, and out-of-scope requests without tuning to them.

## Release criteria

Before release: fresh independent routing verification must pass across demo, provider-failure, and live modes; legitimate sensitive searches must remain retrievable; live latency/error observations must be recorded; and human relevance/grounding reviews must be completed. No merge or deployment occurred.
