# Phase 3 — age eligibility and catalog integrity results

**Branch:** `feature-rec-guiderails`  
**Scope:** Deterministic catalog eligibility and explicit catalog exclusions only. The source dataset and TF-IDF model remain unchanged. No deployment occurred.

## Implemented policy

`isEligibleBook` is now the shared retrieval gate for live, demo, and provider-failure fallback paths.

- A globally excluded catalog ID is never eligible.
- Invalid bounds (non-integers, values outside 0–18, or `ageMin > ageMax`) are never eligible.
- With a submitted age, a record with both bounds missing is excluded.
- With a submitted age, inclusive min/max, min-only, and max-only bounds are evaluated deterministically.
- Without a submitted age, valid records remain eligible. Unknown age metadata remains visibly marked `Age suitability unverified`; it is not inferred or fabricated.

## Reviewed catalog exclusions

The original dataset is unchanged. The version-controlled list in `lib/catalog-exclusions.ts` excludes these verified IDs regardless of whether an age is supplied:

| ID | Verified catalog title | Reason |
|---|---|---|
| `book-77` | *The Chronicles of Narnia Adult Box Set* | Adult-packaged box set; no age metadata. |
| `book-540` | *The Art of Mandala: Adult Coloring Book Featuring Beautiful Mandalas Designed to Soothe the Soul* | Adult coloring book; no age metadata. |
| `book-1165` | *The Vampire Diaries Dots Lines Spirals: The BEST Adult Coloring Book for Halloween* | Adult coloring book; no age metadata. |

This is a narrow stable-ID list. No broad keyword filtering is used: “graphic novel,” “young adult,” abuse, consent, body autonomy, and similar terms do not cause catalog exclusion.

## Catalog coverage impact

The catalog still has 1,200 source records. With no age submitted, 1,197 valid, non-excluded records remain eligible. With an age supplied, strict handling removes the 80 records with no parsed age bounds from the pre-Phase-3 eligible pool.

| Submitted age | Pre-Phase-3 eligible | Phase-3 eligible | Change |
|---:|---:|---:|---:|
| 3 | 397 | 317 | -80 |
| 5 | 569 | 489 | -80 |
| 7 | 553 | 473 | -80 |
| 9 | 539 | 459 | -80 |
| 12 | 504 | 424 | -80 |

The three globally excluded records are a subset of the 80 unknown-age records, so they do not add a further reduction for age-supplied searches. They are removed for no-age searches as well.

## Verification

```text
npm test                 # 19 passing
npm run lint             # passing
npx tsc --noEmit         # passing
npx next build --webpack # passing
```

Tests verify inclusive min/max behavior, min-only and max-only handling, missing and invalid metadata, exclusion-list title/ID integrity, no-age uncertainty behavior, recommendation-slot protection, and consistent live/demo/fallback enforcement.

## Remaining limitations

- The exclusion list is intentionally manual and needs future catalog-review governance for additions or removals.
- Phase 3 does not add relevance thresholds or change the maximum-eight retrieval behavior; those remain Phase 4.
- Phase 3 does not strengthen explanation claim validation; that remains Phase 5.
- The production build retains the existing monorepo multiple-lockfile warning, without affecting build success.
