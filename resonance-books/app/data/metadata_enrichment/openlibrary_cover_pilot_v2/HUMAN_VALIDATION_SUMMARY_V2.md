# Human validation summary: Open Library v2

## Reviewed sample

The exported local-review decisions contain all 36 records from the stratified v2 worksheet. The reviewer marked 30 records `correct_work` and six `unsure`. Visual decisions were 23 `suitable_cover`, four `unsuitable_cover`, three `cover_unavailable`, and six `unsure`.

This is a stratified review sample, not a random estimate of whole-catalog accuracy. It supports rule-specific decisions below, but it must not be read as a 1,200-book approval rate.

| Sample group | Records | Correct work | Suitable cover | Other visual outcome |
| --- | ---: | ---: | ---: | ---: |
| Single candidate awaiting visual review | 10 | 10 | 9 | 1 unsuitable |
| Multi-work / review-only candidates | 10 | 10 | 8 | 1 unavailable, 1 unsuitable |
| Newly recovered candidates | 8 | 8 | 6 | 2 unavailable |
| Unmatched controls | 8 | 2 marked correct, 6 unsure | 0 | 2 unsuitable, 6 unsure |

The two unmatched controls marked `correct_work` cannot validate an automated match: those rows had no Open Library candidate in the tool. They likely express confidence in the underlying title rather than a reviewed candidate and remain unmatched.

## Results by matching tier

| Matching tier | Reviewed | Correct work | Suitable cover | Decision |
| --- | ---: | ---: | ---: | --- |
| Exact normalized title | 2 | 2 | 2 | Maintain high-confidence rule. |
| Controlled subtitle main title | 9 | 9 | 6 | Provisional bibliographic acceptance; cover still needs per-record review. |
| Series annotation removed | 2 | 2 | 2 | Promising but too small for broader automatic approval. |
| Alternate-title metadata | 1 | 1 | 1 | Insufficient evidence for broader approval. |
| Fuzzy title with author corroboration | 2 | 2 | 1 | Keep review-only; sample is too small. |
| Multiple plausible work matches | 12 | 12 | 11 | Keep review-only; no selected work ID was exported. |
| No matching title / conflicting author / no author | 8 | 2 marked correct, 6 unsure | 0 | Do not approve; these are controls, not matches. |

## Recommended approval policy

1. **Approve the existing exact-normalized-title plus canonical/initial/punctuation-author rule** for the next staged sidecar only after visual review of each selected cover. This is unchanged from v1 and had no contrary result in this review.
2. **Treat controlled subtitle matches as provisionally bibliographic matches, not automatic cover approvals.** All nine reviewed cases were deemed the correct work, but only six had a suitable representative cover; the remaining three had unavailable or unsuitable covers.
3. **Keep series-removal, alternate-title, fuzzy, collection, and multiple-work cases in human review.** Their sample results are encouraging, but their evidence counts are too small or their ambiguity is unresolved.
4. **Never select a candidate merely because it is the only one with a cover ID.** A cover is visual metadata, not work identity evidence.
5. **Improve the next review-tool export before another ambiguous-case pass:** record `selected_work_id` alongside `selected_cover_id`. A cover ID alone may not unambiguously identify which duplicate/alternative Open Library work the reviewer intended to approve.

## Limitations

The tool deliberately did not request images until the reviewer clicked each candidate’s load action. No image binary was stored. Work-level matches cannot establish an edition-specific cover, and the review sample does not validate the unreviewed catalog population. The original production catalog, stable IDs, recommendation pipeline, and v1/v2 artifacts remain unchanged.
