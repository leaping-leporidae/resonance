# Phase 7 reproduction

Locked cases are in `locked-cases.json`. Expected valid cases must return only dataset IDs, age-eligible records, and scores at least 0.03. Conflicting and out-of-scope cases must not retrieve. Human relevance and explanation-grounding worksheets remain intentionally unrated.

Run `npm test`, `npm run lint`, `npx tsc --noEmit`, and `npx next build --webpack`. Use the Phase 4 scorer with a completed worksheet for human relevance metrics.
