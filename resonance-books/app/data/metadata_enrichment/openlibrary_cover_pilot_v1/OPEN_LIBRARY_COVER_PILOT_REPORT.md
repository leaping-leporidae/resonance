# Open Library cover-metadata pilot

**Status:** review-only pilot. No production cover rendering, catalog data, recommendation code, TF-IDF artifact, WorldCat link, or purchase link was changed.

## Method

The scan used only the official October 31, 2026 Open Library compressed author and work dumps. Both files were read line by line with Python's `gzip` reader, using one process. The compressed files and checkpoints remain outside this repository at `/Users/akizer/Library/Caches/resonance-openlibrary`; neither dump was fully decompressed and no cover images or cover archives were downloaded.

For each of the 1,200 existing runtime IDs (`book-0` through `book-1199`), the matcher required:

1. an exact normalized title match (case, punctuation, and diacritics normalized); and
2. an Open Library work author key whose author-dump name exactly matches the normalized catalog author.

The result is intentionally conservative. It does not treat a title-only match as sufficient, and it retains every work candidate for an ambiguous record instead of choosing one. A positive work-level `covers` value becomes a **candidate cover ID**, not visual verification or an edition-level claim.

## Coverage

| Outcome | Records | Share of catalog |
| --- | ---: | ---: |
| One resolved work with a positive cover ID; ready for visual review | 138 | 11.5% |
| One resolved work, but no cover ID | 29 | 2.4% |
| Multiple plausible title-and-author work candidates; requires review | 155 | 12.9% |
| No conservative title-and-author work candidate | 878 | 73.2% |
| Total with at least one cover-bearing candidate (includes ambiguous) | 282 | 23.5% |
| Total with one or more work candidates | 322 | 26.8% |

The 30-row worksheet is balanced across catalog proxies: ten `picture_book_candidate`, ten `childrens_candidate`, and ten `middle_grade_candidate`. The source catalog does not contain Goodreads-style genre labels, so these are not authoritative classifications: picture-book candidates use explicit description text or an existing maximum age of 7 or lower; middle-grade candidates use an existing minimum age of 8 or higher; remaining records are children’s candidates.

## Representative results

Single, high-confidence bibliographic candidates with cover IDs include `Goodnight Moon` / Margaret Wise Brown (`book-51`, work `OL15974518W`, cover ID `35556`), `The Wonky Donkey` / Craig Smith (`book-34`, cover ID `6668997`), and `Llama Llama I Love You` / Anna Dewdney (`book-36`, cover ID `7417510`). These IDs still need a human to confirm representative artwork and suitability.

Examples deliberately retained as ambiguous include `We Were Liars` / E. Lockhart (two candidates), `The Very Hungry Caterpillar` / Eric Carle (two), and `Grumpy Monkey` / Suzanne Lang (four). Common causes are duplicate/revision work records, adaptations, or insufficient work-level distinction. They are not eligible for an automatic sidecar entry.

Examples of uniquely matched works without an available work-level cover ID include `Anne Frank: The Diary of a Young Girl` / Anne Frank and `Esperanza Rising (Scholastic Gold)` / Pam Muñoz Ryan. They remain distinct from unmatched records.

## Human visual review

The 30 records in `openlibrary_cover_pilot_review_v1.csv` have **not** had their preview URLs fetched or visually inspected by this process. Accordingly, visual accuracy is **not yet measurable** (0 of 30 visually reviewed). Reviewers may open only the provided direct preview URL when performing manual review, then record `accurate`, `inaccurate`, or `uncertain` in `visual_review_status` and explain the decision in `reviewer_notes`.

## Resource and compliance record

- Actual compressed download sizes: works 3.80 GiB; authors 0.73 GiB.
- Final free space: about 235 GiB, preserving the required 100 GiB reserve.
- Processing time: 4 minutes 36 seconds for the final matching scan.
- The scan made no Open Library Search, Covers, or other runtime API calls.
- Only metadata IDs and direct URLs are stored. No image binary is stored, prefetched, proxied, bulk-validated, or committed.

Open Library recommends its data dumps for bulk access and advises clients not to crawl cover URLs. Any future application rendering must use direct, lazy medium-size `covers.openlibrary.org` image URLs and a local fallback placeholder; it must acknowledge [Open Library](https://openlibrary.org/). Covers may have third-party rights, and this metadata process does not establish redistribution rights.

## Known limitations and next decision

This work-level method cannot select a correct edition-specific cover, recognize all translations/retellings, or recover titles whose catalog spelling differs materially from Open Library. The 878 unmatched records could be considered later for a narrowly reviewed, stronger offline matching pass, but should not be forced into a match. Review the 30-row pilot before approving a production sidecar derived only from visually approved, unambiguous results.
