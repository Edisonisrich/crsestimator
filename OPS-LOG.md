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
