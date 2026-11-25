# Local Resource Assessment for Offline Open Library Enrichment

## Result

This computer can run a conservative, streaming Open Library enrichment job without
material disk risk **if the job is limited to one worker and a 100 GiB free-space
reserve is maintained**. No datasets, cover archives, packages, or other software
were downloaded or installed for this assessment.

## Observed resources

| Resource | Observed value | Assessment |
| --- | ---: | --- |
| Computer | Apple M3 Pro MacBook Pro | Suitable for sequential parsing. |
| CPU | 11 cores (5 performance, 6 efficiency) | Use one process; do not maximize cores. |
| Installed memory | 36 GB | More than sufficient for a memory-bounded stream. |
| Current free memory | 41% system-wide | Safe to plan, but recheck immediately before processing. |
| Available disk space | 241 GiB | Sufficient for compressed dumps plus conservative workspace. |
| Current repository size | 1.2 GB | Large downloads must remain outside this directory. |

## Input-size and peak-usage estimate

Open Library documents approximate compressed sizes of 9.2 GB for editions, 2.9 GB
for works, and 0.5 GB for authors. The proposed first pass needs editions and works;
authors remain optional.

| Component | Estimated disk use | Notes |
| --- | ---: | --- |
| Editions dump, compressed | ~9.2 GB | Keep as `.txt.gz`; never fully decompress. |
| Works dump, compressed | ~2.9 GB | Keep as `.txt.gz`; never fully decompress. |
| Optional authors dump, compressed | ~0.5 GB | Download only if author-key resolution proves necessary. |
| Candidate database, logs, checkpoints | 1–5 GB budget | Store only matched/ambiguous candidate records, not every dump row. |
| Partial/resumable downloads | Up to ~10 GB budget | A `.part` file can coexist with a prior download during retry/replacement. |
| **Conservative peak without authors** | **~28 GB** | Includes a generous temporary-workspace allowance. |
| **Conservative peak with authors** | **~30 GB** | Still leaves roughly 211 GiB free at current capacity. |

The plan reserves at least **100 GiB free at all times**. If available space drops
below 130 GiB before starting a download, stop and clean validated temporary outputs
before continuing.

## Memory and concurrency policy

- Use Python's standard-library `gzip` stream or an already installed local tool; do
  not install DuckDB, databases, or other dependencies without approval.
- Parse one compressed line at a time, decode only that record's JSON payload, and
  discard it after comparing it to the in-memory index of 1,200 Resonance books.
- Keep the in-memory index, candidate buffer, and output batch below a 1 GB process
  budget. Flush candidates incrementally to SQLite/CSV only if a local tool is already
  available; otherwise use append-only CSV checkpoints.
- Run one download and one parser process only. Do not parallelize across CPU cores.
- Do not open a full dump in a spreadsheet, editor, or browser.

## Expected duration

These are conservative estimates, not guarantees. Network download time depends on
the connection and must be measured during a small initial transfer.

| Stage | Single-process estimate | Constraint |
| --- | --- | --- |
| Download editions + works | Network-dependent; likely tens of minutes to several hours | Resume-capable transfer only. |
| Scan editions dump | ~2–6 hours | Gzip decompression, JSON parsing, and local disk throughput. |
| Scan works dump | ~1–3 hours | Same constraints, usually smaller input. |
| Optional authors scan | ~15–60 minutes | Only if needed after reviewing edition/work candidates. |
| Human review/export | Variable | Must occur before metadata reaches production. |

Schedule the job while the computer is on power and idle. Recheck `df` and memory
pressure before each stage. Pause if memory pressure turns yellow/red, free disk falls
below the reserve, or the computer is needed for other work.

## Storage layout and resumability

Use a path outside the repository, for example:

```text
~/Library/Caches/resonance-openlibrary/
  downloads/       # .txt.gz and resumable .part files
  checkpoints/     # completed-stage manifests and candidate CSV batches
  work/            # temporary local index/database, never committed
  exports/         # reviewed sidecar candidates only
```

Do not use `app/data/`, `node_modules/`, `.next/`, or any Git-tracked directory for
raw dumps, temporary databases, or cover images.

For every stage, write a small manifest with source URL, dump date, byte size, checksum
when supplied, completed input offset/record count, output path, and timestamp. Write
checkpoint files atomically (temporary filename, then rename) so interruption leaves
the last completed checkpoint intact. Resume only after verifying the retained partial
file and manifest agree; otherwise restart that single file, not the whole job.

## Cleanup plan

1. Retain compressed dumps and the local working index only until the generated sidecar
   has been manually reviewed and validated.
2. Keep the final small metadata sidecar, review CSV, method/report, and provenance
   manifest in the repository; never commit raw dumps, temporary indexes, or images.
3. Remove `work/`, download `.part` files, and unneeded compressed dumps using a
   reviewed cleanup command after approval of the exported sidecar.
4. Recheck free space after cleanup and record the result in the final run manifest.

## Go/no-go gate

Proceed only after the user approves downloading the editions and works dumps, and only
when the preflight check confirms at least 130 GiB free disk space and acceptable memory
pressure. The current assessment meets these requirements. No download is authorized by
this report.
