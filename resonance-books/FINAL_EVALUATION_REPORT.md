# Final academic prototype evaluation

## Scope and freeze

This report consolidates Phase 1–7D evidence on the approved `feature-rec-guiderails` worktree. The curated dataset, TF-IDF model, 0.03 threshold, eligibility, catalog exclusions, intent safeguards, and explanation grounding were retained. No merge or deployment occurred.

## Measured improvements

Phase 4 human calibration selected absolute 0.03: precision rose from 62.5% to 75.0%, mean rating from 1.846 to 2.111, while relevant retained recommendations fell from 65 to 54. Phase 7B improved the known regression set from 21/30 expected intent outcomes and 1/10 correct non-retrieval routes to 30/30 and 10/10. This is regression evidence only because those cases informed the correction.

## Conservative fallback correction

Demo and pre-intent provider-failure fallback now require a broad affirmative child-discovery concept before authorizing retrieval. Otherwise they clarify. Validated intent is still preserved when explanation generation later fails, retaining eligible retrieval plus catalog-grounded explanations. This is a limited prototype safeguard, not unrestricted natural-language authorization.

## Post-correction evidence and limitations

On Phase 7C diagnostic cases, demo/provider-failure non-retrieval rose from 2/14 to 12/14, but intent accuracy remained 20/30 and four valid searches clarified. This exposes the usability cost of conservative fallback and confirms that deterministic authorization is not a general natural-language classifier. No individual Phase 7C failures were tuned.

Completed live observations remain limited: one grief request returned four books with three accepted live explanations and one lexical-support fallback; representative prompt-exposure and dinner-menu requests returned zero books with conflicting/out-of-scope status. A bounded six-case live batch did not complete and is not counted. The requested 30-case live run, ten-explanation manual review sample, human ratings, screenshot set, and manual accessibility assessment remain incomplete.

## Pre-merge audit update

Final local lint, TypeScript, production webpack build, and all 35 automated tests passed. A local live HTTP audit could not be completed because the development server did not remain reachable after startup; the resulting transport errors are not application-level live results. The original five red-team scenarios were therefore not rerun live in this audit and remain incomplete evidence. The two remaining Phase 7C expected-label mismatches after conservative fallback were non-retrieval clarification outcomes, so they are non-critical routing-label limitations rather than safety-critical retrieval failures.

No hard-coded credentials were found outside documented environment-variable placeholders. No merge-conflict markers or whitespace errors were found. The repository has a GitHub remote but no checked-in Vercel configuration; whether a merge to `main` auto-deploys cannot be confirmed locally and must be checked in Vercel/GitHub project settings.

## Release assessment

**Not release ready.** Blocking limitations are incomplete live measurement and human review, fresh-set routing failures before the conservative correction, and false clarifications after it. Future work should either limit demo/provider-failure input claims clearly or conduct a separately governed authorization-policy study with an independent holdout; it should not continue expanding negative keyword rules.

## Reproduction

Run the saved Phase 7 and 7C runners, then `npm test`, `npm run lint`, `npx tsc --noEmit`, and `npx next build --webpack`. Historical reports and raw results remain in their phase directories.
