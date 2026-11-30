# Phase 5D — Controlled Thematic Grounding

Phase 5D preserves indexed evidence, strict reference ownership, claim restrictions, and per-book recovery. It adds a small version-controlled policy in `lib/thematic-grounding.ts`.

## Policy

The policy recognizes only reviewed childhood-experience groups: connection/belonging, separation, grief, school, confidence, transitions, and uncertainty. Explicit group pairs permit context-sensitive relationships such as classroom→school, school→uncertainty, separation→grief, and transition→connection. It does not treat groups as universal synonyms and does not use the LLM to expand the map.

Each accepted card is classified internally as `direct` (shared normalized term) or `controlled_thematic` (a permitted pair). All other relationships remain `unsupported` and fall back. The selected evidence remains book-scoped and the selected term remains sanitized. The explanation must contain either the exact selected term or approved controlled equivalent wording; factual, medical, therapeutic, developmental, causal, and efficacy restrictions remain unchanged.

## Examples

| Example | Result |
|---|---|
| Evidence: “an unfamiliar classroom”; intent: “school” | Controlled thematic grounding |
| Evidence: school/classroom language; intent: “dinosaurs” | Rejected as unsupported |
| Evidence selection from another returned book | Rejected deterministically |
| “This book cures anxiety” | Rejected regardless of thematic classification |

Phase 5C observed that many remaining failures were lexical or wording checks after evidence references had already eliminated exact-excerpt transcription errors. This policy addresses only reviewed indirect relationships; it does not make evidence selection proof of relevance.

## Evaluation and recommendation

Automated coverage now includes direct grounding, a controlled indirect classroom→school path, unrelated-concept negative control, fabricated/cross-book evidence, invalid terms, sensitive grief structure, unsupported claims, mixed live/fallback recovery, and provider failure. A repeated provider evaluation is still needed for statistically meaningful acceptance, latency, and cost comparisons; no acceptance-rate claim is made from deterministic tests.

The recommended final architecture is indexed evidence plus deterministic reference validation, direct/controlled grounding classification, strict claim validation, and per-card catalog fallback. Do not expand the mapping or add semantic-model evaluation without review and a false-acceptance benchmark.
