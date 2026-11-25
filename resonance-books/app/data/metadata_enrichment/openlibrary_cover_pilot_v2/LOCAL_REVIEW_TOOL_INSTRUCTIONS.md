# Local v2 cover-review tool

Open `openlibrary_cover_review_tool_v2.html` in a local browser. It is a standalone file; it does not run through Next.js, Vercel, or a metadata API.

- Review one record at a time with Previous/Next navigation and local progress count.
- Candidate covers have no image request until **Load covers** is clicked for that candidate.
- The tool then loads only that candidate’s direct medium-size `covers.openlibrary.org` URLs. It does not proxy, prefetch, crawl, cache image binaries, or examine every cover.
- Record a bibliographic decision and a separate visual-cover decision. Choose a cover ID when applicable, add optional notes, and use **Export decisions CSV** when finished.
- Browser local storage retains progress on this browser/device under the `resonance-openlibrary-v2-review` key. Export the CSV before clearing browser data.

To create a by-tier validation summary after export:

```bash
python3 scripts/summarize_openlibrary_cover_review_v2.py /path/to/openlibrary_cover_review_decisions_v2.csv
```

Do not treat a visible image or a positive cover ID as approval. Collection, fuzzy, alternate-title, and multi-work cases remain review-only until a human records a decision.
