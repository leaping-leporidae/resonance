# Phase 6 — UX Redirection and Result States

## State audit and implementation

Previously, BookFinder displayed a single generic message plus either cards or an empty placeholder. The API already supplied structured `intent.status`, `state: insufficient_relevance`, notices, recommendations, and explanation-source metadata. Phase 6 renders those values directly rather than inferring a safety outcome from an empty result set.

| API outcome | Caregiver-facing treatment |
|---|---|
| Recommendations | Exact returned count and existing book cards; no empty placeholders |
| Insufficient relevance | “Let’s explore another direction” and safe search-direction guidance |
| Ambiguous | “Tell us a little more” prompt |
| Conflicting | Child-focused redirection to spooky adventures, mysteries, or facing fears |
| Out of scope | Brief Resonance-purpose guidance |
| Technical failure | Separate retry panel; never presented as weak relevance |
| Mixed/complete explanation fallback | Existing notice plus per-card source label |

Suggested searches populate the editable input only; they never submit automatically or overwrite the original query. The submitted age remains untouched.

## Accessibility

Outcome panels have descriptive headings and polite status announcements. Retry and suggestions are native keyboard-operable buttons with visible focus treatment. Text, not color alone, identifies outcome and explanation source. Existing reduced-motion handling remains in place for loading animation. The card grid remains one column on phone, two at intermediate sizes, and follows the existing full-width layout at larger breakpoints.

## Limitations

UI state coverage is component-driven; browser-device screenshots and manual assistive-technology review remain appropriate before release. No API schema change was required: Phase 6 consumes existing structured fields.

## Verification

`npm test` passed 35 tests. ESLint, TypeScript checking, and `next build --webpack` passed. The existing multiple-lockfile workspace-root warning remains non-blocking.
