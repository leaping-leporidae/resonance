#!/usr/bin/env python3
"""Build a local-only, human-operated cover-review HTML tool from the v2 sample."""
from __future__ import annotations

import csv
import gzip
import html
import json
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
CACHE = Path("/Users/akizer/Library/Caches/resonance-openlibrary/downloads")
SAMPLE = ROOT / "app/data/metadata_enrichment/openlibrary_cover_pilot_v2/openlibrary_cover_review_sample_v2.csv"
OUT = ROOT / "app/data/metadata_enrichment/openlibrary_cover_pilot_v2/openlibrary_cover_review_tool_v2.html"


def row(line: str) -> tuple[str, str, dict[str, Any]] | None:
    parts = line.rstrip("\n").split("\t", 4)
    if len(parts) != 5:
        return None
    try:
        return parts[0], parts[1], json.loads(parts[4])
    except json.JSONDecodeError:
        return None


def main() -> None:
    with SAMPLE.open(encoding="utf-8", newline="") as handle:
        records = list(csv.DictReader(handle))
    books = json.loads((ROOT / "app/data/books_cleaned.json").read_text(encoding="utf-8"))
    descriptions = {f"book-{i}": book.get("description", "") for i, book in enumerate(books)}
    wanted = {work_id for record in records for work_id in record["candidate_work_ids"].split(";") if work_id}
    works: dict[str, dict[str, Any]] = {}
    work_dump = CACHE / "ol_dump_works_2026-10-31.txt.gz"
    with gzip.open(work_dump, "rt", encoding="utf-8", errors="replace") as handle:
        for line in handle:
            parsed = row(line)
            if parsed and parsed[0] == "/type/work" and parsed[1].rsplit("/", 1)[-1] in wanted:
                works[parsed[1].rsplit("/", 1)[-1]] = parsed[2]
    author_ids = {
        entry.get("author", {}).get("key", "")
        for work in works.values() for entry in work.get("authors", []) if isinstance(entry, dict) and isinstance(entry.get("author"), dict)
    }
    authors: dict[str, str] = {}
    author_dump = CACHE / "ol_dump_authors_2026-10-31.txt.gz"
    with gzip.open(author_dump, "rt", encoding="utf-8", errors="replace") as handle:
        for line in handle:
            parsed = row(line)
            if parsed and parsed[0] == "/type/author" and parsed[1] in author_ids:
                authors[parsed[1]] = str(parsed[2].get("name", "Unknown author"))
    for record in records:
        candidates = []
        cover_map = {}
        for item in record["candidate_cover_ids_by_work"].split(" | "):
            work_id, _, covers = item.partition(":")
            cover_map[work_id] = [cover for cover in covers.split(",") if cover]
        for work_id in filter(None, record["candidate_work_ids"].split(";")):
            work = works.get(work_id, {})
            keys = [entry.get("author", {}).get("key", "") for entry in work.get("authors", []) if isinstance(entry, dict) and isinstance(entry.get("author"), dict)]
            candidates.append({
                "workId": work_id, "title": work.get("title", "Work metadata unavailable"),
                "authors": [authors.get(key, key) for key in keys], "coverIds": cover_map.get(work_id, []),
            })
        record["description"] = descriptions.get(record["book_id"], "")
        record["candidates"] = candidates
    data = json.dumps(records, ensure_ascii=False).replace("</", "<\\/")
    template = """<!doctype html><meta charset=\"utf-8\"><title>Resonance Open Library Cover Review v2</title>
<style>body{font:16px system-ui;max-width:1000px;margin:28px auto;padding:0 18px;color:#20342e}button,select,textarea{font:inherit;padding:8px;margin:4px}textarea{width:98%;min-height:70px}.meta{color:#52645e}.candidate{border:1px solid #c8d5cf;border-radius:8px;padding:12px;margin:14px 0}.covers img{max-width:150px;max-height:220px;margin:8px;border:1px solid #aaa}.hidden{display:none}#progress{font-weight:bold}details{margin:12px 0}label{display:block;margin:8px 0}</style>
<h1>Resonance cover review — v2</h1><p>Local-only review tool. Decisions are stored in this browser’s local storage. Covers load only after you click <em>Load covers</em>; no images, metadata API requests, or decisions are sent anywhere.</p>
<p id=progress></p><button onclick=prev()>Previous</button><button onclick=next()>Next</button><button onclick=download()>Export decisions CSV</button><hr><main id=app></main>
<script>const records=""" + data + """;const key='resonance-openlibrary-v2-review';let i=+localStorage.getItem(key+'-index')||0;let decisions=JSON.parse(localStorage.getItem(key)||'{}');
function esc(s){return String(s||'').replace(/[&<>\"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;'}[c]))}function current(){return records[i]}
function save(){let r=current(),d=decisions[r.book_id]||{};d.work=document.querySelector('#work').value;d.cover=document.querySelector('#cover').value;d.coverId=document.querySelector('#coverid').value;d.notes=document.querySelector('#notes').value;decisions[r.book_id]=d;localStorage.setItem(key,JSON.stringify(decisions));localStorage.setItem(key+'-index',i);render()}
function render(){let r=current(),d=decisions[r.book_id]||{};document.querySelector('#progress').textContent=`${i+1} / ${records.length} — ${Object.keys(decisions).filter(k=>decisions[k].work||decisions[k].cover).length} reviewed`;let candidates=r.candidates.map((c,n)=>`<section class=candidate><b>${esc(c.title)}</b><div class=meta>${esc(c.authors.join('; ')||'Author unavailable')} · ${esc(c.workId)}</div><div>Cover IDs: ${esc(c.coverIds.join(', ')||'none')}</div>${c.coverIds.length?`<button onclick="load(${n})">Load covers</button><div class=covers id=c${n}></div>`:''}</section>`).join('')||'<p>No work candidate was found for this record.</p>';document.querySelector('#app').innerHTML=`<h2>${esc(r.original_title)}</h2><p><b>${esc(r.original_author)}</b> · ${esc(r.book_id)}</p><details><summary>Original description</summary><p>${esc(r.description)}</p></details><p class=meta>Tier: ${esc(r.title_match_tier||'multiple candidates')} · Author evidence: ${esc(r.author_match_tier||'see candidates')} · Confidence: ${esc(r.bibliographic_confidence)}<br>${esc(r.match_evidence||r.diagnostic)}</p>${candidates}<hr><label>Bibliographic decision <select id=work onchange=save()><option value="">Choose…</option><option value="correct_work" ${d.work==='correct_work'?'selected':''}>Correct work</option><option value="incorrect_work" ${d.work==='incorrect_work'?'selected':''}>Incorrect work</option><option value="unsure" ${d.work==='unsure'?'selected':''}>Unsure / needs further review</option></select></label><label>Visual cover decision <select id=cover onchange=save()><option value="">Choose…</option><option value="suitable_cover" ${d.cover==='suitable_cover'?'selected':''}>Correct work and suitable cover</option><option value="unsuitable_cover" ${d.cover==='unsuitable_cover'?'selected':''}>Correct work but unsuitable cover</option><option value="cover_unavailable" ${d.cover==='cover_unavailable'?'selected':''}>Cover unavailable</option><option value="unsure" ${d.cover==='unsure'?'selected':''}>Unsure / needs further review</option></select></label><label>Selected cover ID <input id=coverid value="${esc(d.coverId||'')}" onchange=save() placeholder="Optional cover ID"></label><label>Notes<textarea id=notes onchange=save()>${esc(d.notes||'')}</textarea></label>`}
function load(n){let c=current().candidates[n],box=document.querySelector('#c'+n);box.innerHTML=c.coverIds.map(id=>`<button onclick="pick('${id}')">Select ${id}</button><img loading=lazy alt="Candidate cover ${id}" src="https://covers.openlibrary.org/b/id/${id}-M.jpg?default=false">`).join('')}
function pick(id){document.querySelector('#coverid').value=id;save()}function next(){save();if(i<records.length-1)i++;render()}function prev(){save();if(i)i--;render()}function download(){save();let h=['book_id','original_title','original_author','bibliographic_decision','visual_cover_decision','selected_cover_id','reviewer_notes'];let out=[h.join(',')];for(let r of records){let d=decisions[r.book_id]||{};out.push([r.book_id,r.original_title,r.original_author,d.work||'',d.cover||'',d.coverId||'',d.notes||''].map(x=>'"'+String(x).replaceAll('"','""')+'"').join(','))}let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([out.join('\\n')],{type:'text/csv'}));a.download='openlibrary_cover_review_decisions_v2.csv';a.click()}render()</script>"""
    OUT.write_text(template, encoding="utf-8")
    print(f"Wrote {OUT} with {len(records)} review records and {len(works)} locally resolved work records.")

if __name__ == "__main__": main()
