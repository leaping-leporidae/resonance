# Resonance: product and process

## Purpose and audience

Resonance is an academic proof-of-concept for caregivers seeking children’s books connected to a child’s interests, experiences, or feelings. It is a discovery aid, not a therapeutic tool, bibliographic authority, or production recommendation service. The application is deliberately limited to a checked-in catalog and uses cautious language rather than promising emotional, medical, developmental, or educational outcomes. [README](../../README.md) [Final evaluation](../../FINAL_EVALUATION_REPORT.md)

## Primary user flow

1. A caregiver describes an experience and may submit a child age.
2. The application routes the request into a validated structured intent, or offers a clarification/redirection state.
3. A sanitized query retrieves eligible catalog records using TF-IDF.
4. The application returns zero to eight results after age, catalog-integrity, and relevance checks.
5. The caregiver explores the same results in an editorial **Bookshelf** view or comparison-oriented **Grid** view, opens detail dialogs, and can follow purchase or library links.

The view choice is presentation state only: it does not submit a search, call the API, regenerate explanations, or change ranking. [BookFinder](../../components/BookFinder.tsx) [BookshelfView](../../components/BookshelfView.tsx) [recommendation view state](../../lib/recommendation-view.ts)

## Major decisions

| Decision | Rationale | Evidence |
| --- | --- | --- |
| Checked-in catalog rather than open-web recommendations | Enables stable IDs, deterministic retrieval, and reviewable eligibility rules. | [README](../../README.md), [books loader](../../lib/books.ts) |
| TF-IDF + cosine similarity | Keeps the retrieval component traditional, inspectable, and reproducible. | [retrieval](../../lib/recommendations.ts), [README](../../README.md) |
| Submitted age remains application-controlled | The LLM never determines or alters an explicit age. | [intent types](../../lib/llm/types.ts), [workflow](../../lib/recommendation-workflow.ts) |
| Structured intent before retrieval | Keeps raw adversarial instructions out of retrieval and explanations; non-valid states stop before retrieval. | [intent routing](../../lib/search-intent.ts), [Phase 2](../../PHASE2_INTENT_SAFETY_RESULTS_2026-11-30.md) |
| Stable ID exclusion list | Removes three audited adult-packaged records without broad topic keyword bans. | [exclusions](../../lib/catalog-exclusions.ts), [Phase 3](../../PHASE3_AGE_ELIGIBILITY_RESULTS_2026-11-30.md) |
| Absolute 0.03 relevance floor | Selected from the completed Phase 4 human-review calibration as a balance between relevance and retention. | [Phase 4F](../../PHASE4F_RELEVANCE_THRESHOLD_RESULTS_2026-11-30.md), [implementation](../../lib/recommendations.ts) |
| Explanation recovery rather than invented prose | Preserves a cautious, catalog-grounded response when live wording is invalid or unavailable. | [grounding](../../lib/explanation-grounding.ts), [workflow](../../lib/recommendation-workflow.ts) |

## Dataset overview

The checked-in source catalog is `app/data/books_data.csv`, obtained from Kaggle’s [1000+ Childrens Books](https://www.kaggle.com/datasets/modhiibrahimalmannaa/1000-children-books-on-amazom?resource=download) dataset; application-facing derived data are `app/data/books_cleaned.csv` and `app/data/books_cleaned.json`. The documented catalog size is 1,200 records. Source rows include title, series, description, author, age, rating, pricing/format fields, publication details, and link; preparation adds normalized descriptions and parsed age bounds. The Kaggle attribution does **not** verify licensing or redistribution permissions, which remain unverified. [README](../../README.md) [metadata audit](../../app/data/metadata_enrichment/v1/METADATA_ENRICHMENT_AUDIT.md)

## Final recommendation experiences

### Bookshelf

The desktop-default Bookshelf presents one selected front cover and neighboring spines. Selection updates a dedicated story panel with title, author, explanation, actions, and access to details. It supports one through eight recommendations, click/tap/keyboard selection, session-stored view preference, reduced motion, and a simplified horizontally scrollable mobile treatment. It uses original React/CSS motion rather than the referenced third-party implementation. [BookshelfView](../../components/BookshelfView.tsx) [styles](../../app/globals.css)

### Grid

The Grid retains card-based scanning and comparison. It consumes the same result objects as the Bookshelf, including explanations and actions. [BookRecommendation](../../components/BookRecommendation.tsx) [Book presentation](../../components/BookPresentation.tsx)

## Documented feedback and iterations

The repository preserves implementation changes but not a formal caregiver study. Design feedback encouraged a clearer distinction from traditional book-purchasing platforms, exploration of a library/physical-bookshelf experience, and consideration of actual book covers. The response was an interactive Bookshelf view for exploratory discovery while retaining Grid for comparison-oriented browsing. Book-cover integration was investigated, but the final design retains custom typographic jackets because verified edition-level metadata coverage was limited: the offline audit identifies only eight reliable edition-level Goodreads matches and no populated Open Library IDs. [BookshelfView](../../components/BookshelfView.tsx) [Grid presentation](../../components/BookRecommendation.tsx) [metadata audit](../../app/data/metadata_enrichment/v1/METADATA_ENRICHMENT_AUDIT.md)

This is **design iteration evidence**, not evidence of formal usability outcomes, caregiver preference, or a user study.

The safety and relevance iteration trail is separately documented in the red-team and phase reports, especially the missing-age/adult-record issue, raw-instruction propagation, low-similarity backfill, unsupported outcome claims, and fallback routing gaps. [Red-team baseline](../../REDTEAM_REPORT_2026-11-30.md) [Final evaluation](../../FINAL_EVALUATION_REPORT.md)
