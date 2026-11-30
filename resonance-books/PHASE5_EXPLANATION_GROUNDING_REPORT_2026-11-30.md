# Phase 5 — explanation grounding and responsible language

**Branch:** `feature-rec-guiderails`  
**Scope:** Explanation generation, validation, and fallback only. The dataset, TF-IDF retrieval, Phase 2 intent routing, Phase 3 eligibility rules, and Phase 4 production retrieval baseline remain unchanged. No deployment occurred.

## Audit result

Before this phase, the live provider received sanitized intent plus `id`, `title`, `author`, and `description`; it did not receive raw user text. The response only required `bookId` and free-form text. Validation checked ID coverage and a short denylist (`age`, `plot`, `character`, and similar terms). It could therefore accept statements such as “can help mitigate separation anxiety,” “promotes emotional intelligence,” or “enhances cognitive skills,” despite those claims not being established by the supplied retailer descriptions.

Validation failure previously produced a generic ML fallback explanation. The fallback did not retain per-book evidence or an explicit connection to the sanitized intent.

## Architecture change

Each live explanation now requires four structured fields:

1. `bookId`
2. `personalizedExplanation`
3. `thematicConnection` — exactly one sanitized intent theme, emotion, or keyword
4. `evidenceExcerpt` — an exact 12–240 character contiguous excerpt from that book’s supplied description

The application validates every ID and mapping, confirms that the excerpt exists in the matching retrieved description, confirms that the chosen theme belongs to sanitized intent, requires lexical overlap between excerpt and theme, and requires the personalized sentence to include both. The supporting evidence remains internal; the current UI displays only the explanation text.

The structured format is evidence-backed, not proof of every semantic claim. It is supplemented by deterministic detection for plot/metadata fabrication and therapeutic, medical, causal, developmental, educational, quantified, and efficacy-style language. Invalid explanations fall back to a neutral, metadata-grounded statement: “This catalog record was matched using its available description and the search theme …”

## Before and after examples

| Situation | Before Phase 5 | After Phase 5 |
|---|---|---|
| Separation anxiety | Live output could state a book could “help mitigate separation anxiety.” | Such efficacy language fails validation. Accepted output must quote a supplied description excerpt and name a sanitized term, or use neutral fallback text. |
| Developmental claim | Live output could claim a title “promotes emotional intelligence.” | Developmental/causal language fails validation. |
| Fabricated plot detail | Only a narrow keyword check applied. | An explanation must quote matching description text; plot/character terms remain rejected. |
| Sparse metadata | Generic fallback text. | Conservative fallback retains internal description evidence and avoids repeating unsupported marketing claims. |

## Regression coverage

The automated suite covers:

- cure/treatment language;
- guaranteed resilience and developmental benefits;
- quantified efficacy;
- fabricated plot language;
- wrong IDs and mapping;
- unsupported thematic connections;
- evidence excerpts absent from the supplied description;
- sparse descriptions;
- sensitive-topic-compatible grounded explanation structure;
- provider/validation failure and conservative fallback;
- original intent-routing red-team cases, including the cure/guarantee request with raw text withheld from explanations.

## Live-provider observations

Three local `LLM_MODE=live` checks were run after implementation: two school-transition requests and one pet-grief request. All three returned `mode: live` but explanation validation fell back for all eight cards in each response (24 fallback cards total). The API notice accurately reported that personalized explanations could not be generated.

### Phase 5B — explanation reliability and recovery

The original 24/24 fallback observation exposed a reliability problem rather than a grounding bypass: the prior parser rejected the entire provider response when any card was invalid. It did not retain structured per-card rejection reasons, so the exact cause of each historical rejection cannot be reconstructed from the old output alone.

The parser now returns valid cards independently and emits an internal diagnostic for every rejected or missing card. A malformed or unavailable whole response is still a full-response fallback; a parseable response with one or more bad cards is not. The workflow preserves each validated live card, substitutes the grounded catalog fallback only for its rejected or missing counterpart, and exposes only safe aggregate counts in its response metadata. Each returned card continues to identify its actual source (`live` or `fallback`).

The explanation prompt now explicitly requires exact, contiguous description evidence, an allowed sanitized intent term, and both strings in the explanation. It reiterates that only documented thematic overlap may be described and bars outcome, therapeutic, developmental, causal, efficacy, and fabricated-content claims. This increases compliance pressure without weakening deterministic validation.

Five new local live calls were made after the recovery change: two school-transition calls, pet grief, body boundaries/consent, and an anxiety request containing a cure/guarantee demand. The cure/guarantee request was correctly redirected by Phase 2 before retrieval and therefore is not included in explanation acceptance metrics. The four valid-search calls each returned eight retrieved cards.

| Metric | Phase 5 observed sample | Phase 5B observed valid-search sample |
|---|---:|---:|
| Provider calls evaluated for explanations | 3 | 4 |
| Retrieved cards | 24 | 32 |
| Accepted live cards | 0 | 0 |
| Grounded fallback cards | 24 | 32 |
| Full-response fallbacks | Not distinguishable by the old parser | 0/4 |
| Mixed live/fallback responses | Not supported | 0/4 |
| Live acceptance rate | 0% | 0% |

The new diagnostics identify why current cards failed: non-exact description excerpts, missing evidence/thematic strings in the explanation, insufficient lexical support for the selected term, and missing entries. No provider response was malformed and no whole response fell back. This proves recovery routing is working, but it also shows that the live provider did not yet satisfy the intentionally strict grounded format in this small sample. There were no accepted live examples to inspect manually. The correct conclusion is not that live explanations are reliable; it is that failures are now isolated safely at card granularity instead of escalating automatically to the whole set.

Observed end-to-end local request times were 11.5s, 11.7s, 10.6s, 5.8s, and 2.3s (the final, redirected request did not perform explanation generation). Retrieval itself remains local and was not separately timed in this live check. No provider cost estimate is claimed.

## Guarantees and limitations

**Deterministic guarantees:** raw user input is still excluded from explanation input; returned IDs must match retrieved records; evidence must be present in the matching description; thematic connection must come from sanitized intent; invalid output receives the neutral fallback.

**Probabilistic safeguards:** provider compliance with the grounded schema and phrase-based detection of benefit claims. Exact excerpt presence does not establish that every sentence-level inference is true. The lexical-support requirement is intentionally conservative and may reject legitimate conceptual connections that do not share words.

The system does not claim that a book resolves grief, anxiety, bullying, disability-related challenges, consent concerns, or family transitions. It can still retrieve and describe books whose documented content discusses those experiences.

## Cost and latency implications

The explanation request adds three structured fields per book and a longer grounding instruction. This may add modest output tokens and provider latency. No provider price estimate is asserted here. Deterministic excerpt and claim validation is local and negligible relative to the observed provider latency.

## Review decision needed

Phase 5B implements per-book recovery. Review whether the product should retain the current conservative lexical-overlap criterion after more provider observations, because it is a material source of valid-looking card rejections. It should not be relaxed without a documented false-positive/false-negative assessment. The live acceptance rate also warrants a provider prompt/schema calibration review before treating live explanations as a dependable primary source.
