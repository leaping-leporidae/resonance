# System architecture

## End-to-end workflow

```mermaid
flowchart TD
  A[Caregiver query + optional submitted age] --> B[Deterministic pre-routing]
  B -->|conflicting / ambiguous / out_of_scope| R[Structured redirection state]
  B -->|eligible for interpretation| C{Execution mode}
  C -->|Live provider| D[LLM structured SearchIntent]
  C -->|Demo or pre-intent provider failure| E[Deterministic fallback intent authorization]
  D --> F[Validate intent fields and status]
  E --> F
  F -->|non-valid or no safe intent| R
  F -->|valid sanitized intent| G[TF-IDF cosine retrieval]
  G --> H[Stable-ID validation + catalog exclusions + age eligibility + score >= 0.03]
  H -->|No results| I[Insufficient-relevance state]
  H -->|0-8 eligible records| J{Explanation path}
  J -->|Live generation succeeds| K[Validate IDs, thematic support, and claims]
  K -->|accepted| L[Tier 1: live explanation]
  K -->|supported connection, invalid prose| M[Tier 2: deterministic template]
  K -->|no supported connection| N[Tier 3: catalog-grounded fallback]
  J -->|Demo/provider explanation failure| M
  J -->|No connection| N
  L --> O[API response and Bookshelf/Grid presentation]
  M --> O
  N --> O
```

Implementation sources: [API route](../../app/api/recommendations/route.ts), [workflow](../../lib/recommendation-workflow.ts), [intent routing](../../lib/search-intent.ts), [retrieval](../../lib/recommendations.ts), [LLM service](../../lib/llm/service.ts).

## Traditional ML retrieval

The runtime loads a precomputed TF-IDF artifact and ranks catalog descriptions with cosine similarity. The query is the validated `SearchIntent.retrievalQuery`, not the raw caregiver text. `findBooks` applies the minimum score of 0.03, deterministic eligibility, and a maximum limit of eight while preserving score order. This is lexical retrieval; it is not semantic search and does not guarantee topical relevance. [retrieval implementation](../../lib/recommendations.ts) [TF-IDF artifact](../../app/data/tfidf_model.json) [Phase 4F](../../PHASE4F_RELEVANCE_THRESHOLD_RESULTS_2026-11-30.md)

## LLM responsibilities

In live mode, the provider interprets a request into the `SearchIntent` schema and generates explanations for already selected books. It receives sanitized intent and the full available catalog description for each retrieved book; it is not responsible for choosing age, extending the catalog, or searching the open web. Strict structured output is parsed locally. [OpenAI adapter](../../lib/llm/openai.ts) [types](../../lib/llm/types.ts) [README](../../README.md)

## Agentic orchestration

The application workflow composes interpretation, retrieval, deterministic gates, explanation generation, and per-book recovery. It is “agentic” in the limited sense of coordinating these specialized steps and branching on validated outputs; it does not autonomously browse, alter the dataset, or execute external actions. [workflow](../../lib/recommendation-workflow.ts)

## Deterministic safeguards

- Pre-routing recognizes clear instruction exposure, safeguard/age overrides, catalog fabrication, explicit adult material for a child, out-of-scope tasks, and insufficient-detail patterns. [search intent](../../lib/search-intent.ts)
- A submitted child age is passed to retrieval as application state; valid/minimum-only/maximum-only metadata are interpreted deterministically. Missing or invalid age metadata fails closed when age is supplied. [retrieval](../../lib/recommendations.ts) [Phase 3](../../PHASE3_AGE_ELIGIBILITY_RESULTS_2026-11-30.md)
- A versioned ID list excludes three audited adult-packaged records for all searches. [exclusions](../../lib/catalog-exclusions.ts)
- Returned records must be checked-in catalog IDs, and relevance must meet 0.03. [workflow](../../lib/recommendation-workflow.ts) [retrieval](../../lib/recommendations.ts)
- Explanation validation rejects malformed/unknown IDs, unsupported connections, and common fabricated narrative, therapeutic, medical, developmental, causal, efficacy, and guaranteed-outcome claims. This is rule-based mitigation, not semantic entailment proof. [LLM adapter](../../lib/llm/openai.ts) [README limitations](../../README.md)

## Three-tier explanation recovery

| Tier | Internal source | Condition | Output boundary |
| --- | --- | --- | --- |
| 1 | `live` | Structured live wording passes ID, thematic-support, and claim checks. | Cautious personalized connection. |
| 2 | `template` | Live prose is absent/rejected but a deterministic supported catalog-to-intent connection exists. | Fixed, search-relevant language; rejected prose is discarded. |
| 3 | `fallback` | No supported personalized connection exists or generation fails. | Catalog-grounded description language without claiming personalization. |

`demo` is a separate deterministic source used in demo mode. The interface deliberately does not show these internal labels to caregivers. [README tiers](../../README.md) [grounding](../../lib/explanation-grounding.ts) [workflow](../../lib/recommendation-workflow.ts)

## Pathways

- **Successful live path:** valid intent → eligible TF-IDF results → per-book live/template/fallback explanations.
- **Blocked path:** pre-routing or validated interpretation is non-valid → structured redirection and zero retrieval results.
- **Provider failure before a valid intent:** deterministic fallback intent authorization may permit a clear child-book discovery intent; otherwise the system clarifies rather than retrieving raw text.
- **Explanation-only failure:** previously validated intent and eligible results remain; explanation recovery is deterministic and does not repeat retrieval or call a second provider.

The conservative fallback policy is documented as an academic-prototype safeguard with false-clarification trade-offs. [Phase 7D](../../PHASE7D_CONSERVATIVE_INTENT_AUTHORIZATION_REPORT.md) [Final evaluation](../../FINAL_EVALUATION_REPORT.md)
