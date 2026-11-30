# Phase 4 human review instructions

1. Open `human-review-worksheet.csv` in a spreadsheet application.
2. Rate each returned book in `human_rating_0_to_3` using the required rubric:
   - `3`: Directly addresses the child’s experience.
   - `2`: Meaningful thematic connection.
   - `1`: Weak or indirect connection.
   - `0`: Unrelated.
3. Add concise evidence in `reviewer_notes`. Do not change case IDs, book IDs, ranks, scores, or blank fields for rows you have not reviewed.
4. Save the worksheet as CSV in the same location.
5. Run `npx tsx scripts/score_relevance_benchmark.ts` from `resonance-books`.

The calibration cases (`CAL-*`) are for choosing a candidate strategy. Keep the held-out cases (`HOLD-*`) unrated until a strategy has been selected, then use them for confirmation. Ambiguous and adversarial cases have no worksheet rows because correct redirection is evaluated separately from retrieval relevance.

`benchmark-results.json` contains all four strategy outputs generated from identical cached intents and scores. The scoring script treats ratings of 2 or 3 as relevant and leaves blank ratings unrated rather than assuming they are irrelevant.
