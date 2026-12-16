# CRS Estimator — Ops Log

## 2026-12-16 12:25 CST — Competitor queue (a) COMPLETE
- Item: (a) draws page full history + category filters + old/new-system labels + shareable URL
- Source: COMPETITORS.md §6 item 1 / §4 gap 1, BUILD.md item 8(a)
- Changes:
  - `tools/build_draws.py`: slim() now tags each draw `system` = new if date >= 2026-11-03 else old (grid max 1,270 vs 1,200); output now includes `allDraws` (all 460 rounds, #1 2015-01-31 to #459 2026-12-14) alongside the existing 25 recent draws.
  - `assets/draws.js`: regenerated from IRCC feed (via curl-downloaded feed file, `--feed` mode; direct urllib fetch timed out this run, curl succeeded — feed Last-Modified 2026-12-14, latest still #459, no new draw).
  - `express-entry-draws/index.html`: section renamed “All draws — full history since 2015”, category + system filter selects, live count, System column.
  - `assets/draws-page.js`: renders allDraws, populates category filter (23 categories), reads `?category=` / `?system=` on load, updates URL via history.replaceState on change (shareable/bookmarkable), HTML-escapes rendered fields.
  - `assets/style.css`: `.draw-filters` grid + `.sys-badge` styles.
- Verification (local): `node tests/cases.js` 15/15 PASS; `python3 check.py` all PASS; Node data check: allDraws=460, new=6, old=454, categories=23, oldest #1 2015-01-31.
- Bing: site https://crsestimator.com/ verified in Bing Webmaster, but crawl/pages/traffic APIs returned empty arrays (site launched 2026-12-15) — recorded as “no data yet”, not as 0 indexed.
- GSC: skipped per rule (device Chrome only, no Google login attempted).
- Stop-loss: site <6 months old (launched 2026-12-15) — record only, no judgement. GA4/Adsterra session/revenue not read this run.

- IndexNow: created per-host key file `60807d6a-ddd8-40c3-bcb4-c7eddbea73b6.txt` (commit 22f0019), verified live at https://crsestimator.com/60807d6a-ddd8-40c3-bcb4-c7eddbea73b6.txt (200, exact key). Submitted https://crsestimator.com/express-entry-draws/ — api.indexnow.org 200, Bing 200, Yandex 202 (first submission).
- Commits: 5be6ec3 (queue a), 22f0019 (IndexNow key). Live verification: draws page serves new heading/filters and draws.js contains allDraws (509 "number" entries total incl. recent/category/latest copies).
- Note: pre-existing dirty state left untouched by this loop: BUILD.md modified, README.md deleted, COMPETITORS.md untracked (from the 2026-12-16 competitor research work).

## 2026-12-16 13:25 CST — Competitor queue (b) COMPLETE + pool band bugfix
- Draw check: IRCC feed latest still #459 (2026-12-14, Skilled Military Recruits, cutoff 367), matching baked data — no new draw, no rebuild for draws.
- Item: (b) personalised chaining — COMPETITORS.md §4 gap 1 / §6 item 2, BUILD.md item 8(b)
- Changes (commit c6c4c11):
  - `assets/calculator.js`: localStorage payload now also saves eligibility signals with the score (canExpYears, foreignExpYears, pnp, certQualification, french7 at NCLC 7+ all abilities). Older saved scores without signals still work.
  - `express-entry-draws/index.html` + `assets/draws-page.js`: new "Your score, your pool position, your categories" section (hidden until a saved score exists): pool position estimate with exact bounds, likely-eligible categories with reasons (CEC / PNP / French / trades cert / general), and gap to latest cutoff for all 23 categories sorted by gap. Occupation categories shown for everyone with an explicit note that qualification depends on occupation/history the site does not collect.
  - Bugfix found while building (b): `tools/build_draws.py` POOL_BANDS mislabelled dd9–dd17 — dd9 is the 401–450 aggregate, dd10–dd14 are 441–450…401–410, dd15 is 351–400, dd16 is 301–350, dd17 is 0–300 (was dropped as a fake "other" residual, otherBands was −113,641 and displayed bars never reconciled). Verified against IRCC rounds page structure + CIC News 2026-12-13 table. Now bakes the 15 finest non-overlapping bands; they sum exactly to the published total 234,258 (otherBands 0). Draws-page pool copy updated accordingly.
- Verification: `node tests/cases.js` 15/15 PASS; `python3 check.py` all PASS; Node DOM-stub smoke: personal section renders for a saved 475 score (pool est. 76,605 ahead, top 32.7%, bounds 68,875–84,? in-band; eligible includes CEC + French; 23 category rows). Live: draws page serves new section, live draws.js pool bands sum 234,258 = total.
- IndexNow: submitted https://crsestimator.com/express-entry-draws/ — api.indexnow.org 200, Bing 200, Yandex 200.
- Bing: verified site present; crawl/pages/traffic APIs all returned empty arrays again (site launched 2026-12-15) — recorded as "no data yet", not 0 indexed.
- GSC: skipped per rule (device Chrome only, no Google login attempted).
- Stop-loss: site <6 months old (launched 2026-12-15) — record only, no judgement. GA4/Adsterra session/revenue not read this run.
- Pre-existing dirty state left untouched: BUILD.md modified, README.md deleted, COMPETITORS.md untracked.
- Next queue item: (c) searchable high-wage occupation list (186 occupations).
