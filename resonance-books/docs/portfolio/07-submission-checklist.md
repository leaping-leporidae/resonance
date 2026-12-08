# Submission checklist

This checklist maps available repository evidence to common academic prototype requirements. It cannot substitute for the specific assignment rubric; add the course language manually if required.

| Requirement area | Status | Evidence | Manual input / verification needed |
| --- | --- | --- | --- |
| Product problem, audience, and user flow | Complete | [product/process](01-product-and-process.md), [README](../../README.md) | Confirm wording matches assignment framing. |
| Working prototype | Complete locally | [app](../../app), [components](../../components), [verification scripts](../../package.json) | Demonstrate on evaluator hardware. |
| Traditional ML component | Complete | [TF-IDF retrieval](../../lib/recommendations.ts), [training script](../../scripts/train_tfidf.py) | None for technical description. |
| LLM component | Complete as implementation | [OpenAI adapter](../../lib/llm/openai.ts), [types](../../lib/llm/types.ts) | Configure a private key only if a live demo is required. |
| Agentic orchestration | Complete as implementation | [workflow](../../lib/recommendation-workflow.ts), [architecture](02-system-architecture.md) | Describe it narrowly; do not imply autonomous browsing. |
| Dataset documentation | Partial | [dataset/reproducibility](05-dataset-and-reproducibility.md), [Kaggle source](https://www.kaggle.com/datasets/modhiibrahimalmannaa/1000-children-books-on-amazom?resource=download), [metadata audit](../../app/data/metadata_enrichment/v1/METADATA_ENRICHMENT_AUDIT.md) | Kaggle source attribution is documented; license and redistribution permissions still require confirmation before public release. |
| Retrieval evaluation | Complete with limitations | [Phase 4F](../../PHASE4F_RELEVANCE_THRESHOLD_RESULTS_2026-11-30.md), [reviewed worksheet](../../evaluation/phase4/human-review-worksheet-reviewed.csv) | Explain small held-out sample and retained/lost relevance trade-off. |
| Red-team evaluation | Complete as historical baseline + regressions | [red-team report](../../REDTEAM_REPORT_2026-11-30.md), [Phase 7](../../evaluation/phase7/FINAL_BENCHMARK_REPORT.md) | Do not represent historical baseline as current live evaluation. |
| Live-provider evaluation | Partial | [manual post-simplification live evaluation](../../evaluation/MANUAL_POST_SIMPLIFICATION_LIVE_EVALUATION_2026-12-08.md), [Phase 7C live sample](../../evaluation/phase7c/results-live.json), [Phase 7D observations](../../PHASE7D_CONSERVATIVE_INTENT_AUTHORIZATION_REPORT.md) | A manual eight-scenario evaluation exists; a 30-case live run and final 10-explanation manual-review artifact remain incomplete. |
| Explanation grounding | Partial | [manual post-simplification live evaluation](../../evaluation/MANUAL_POST_SIMPLIFICATION_LIVE_EVALUATION_2026-12-08.md), [implementation](../../lib/explanation-grounding.ts) | State the semantic-verification limitation; the friendship partial concerns reduced explanation specificity, while individual technical rejection reasons remain unknown. |
| Safety/routing safeguards | Complete as implementation, partial as generalization evidence | [routing](../../lib/search-intent.ts), [Phase 7C](../../evaluation/phase7c/PRELIMINARY_RELEASE_READINESS.md), [final evaluation](../../FINAL_EVALUATION_REPORT.md) | Explain false clarifications and unverified fresh live behavior. |
| UX/design iteration | Complete as implementation narrative | [product/process](01-product-and-process.md), [Bookshelf](../../components/BookshelfView.tsx) | Add final screenshots/video. No formal user study exists. |
| Accessibility | Partial | Keyboard/focus/reduced-motion implementation in [components](../../components) and [styles](../../app/globals.css) | Manual screen-reader, keyboard, and device testing remain incomplete. |
| Reproducibility | Complete for checked-in demo/tests; partial for live | [README](../../README.md), [dataset/reproducibility](05-dataset-and-reproducibility.md) | Keep secrets private; archive any new evaluation outputs. |
| Public deployment readiness | Not ready | [final evaluation](../../FINAL_EVALUATION_REPORT.md) | Do not claim production readiness. |

## Before submission

- [ ] Replace generic screenshot placeholders with final locally captured images.
- [ ] Confirm dataset license and redistribution permissions with the Kaggle source/project record.
- [ ] Decide whether a live demo is necessary; if so, use a private environment variable and label live evidence accurately.
- [ ] If live claims are included, create a new versioned evaluation artifact rather than modifying historical output.
- [ ] Run the verification commands and record date, branch/commit, Node version, and execution mode in the submission.
- [ ] State that the prototype is not approved for public deployment.
