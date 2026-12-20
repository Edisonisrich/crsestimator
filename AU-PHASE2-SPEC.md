# Phase 2 — Australia dual-system points tool: spec & skeleton record

- Queue source: COMPETITORS.md §5 / §6 item 8; BUILD.md item 8. **Hard deadline: live before the 2027-04 SkillSelect EOI wave** (EOI updates for the new test open 2027-04-02), otherwise deprioritise.
- Status 2026-12-16: **steps 1–4 done** — dual-system engine + hand-computed tests, the calculator page skeleton at `australia/index.html` (staging: noindex, not linked from the live site, not in the sitemap; one form → both totals + per-part diff table; conditional wording for the two unpublished instruments baked in and guarded by `check.py` check 7f), the validation pass (step 3): 10 published worked examples from 3 independent sources (Settlica, CCL Ready, A2Z NAATI) reproduced as test cases — **14/14 PASS**; the pass caught and fixed a real engine bug (partnerEnglish "competent" indexed undefined in the new partner matrix), and the placement decision (step 4, `AU-PLACEMENT-DECISION.md`): publish as a section at crsestimator.com/australia/, no new domain. Remaining step below.

## The two tables (verified 2026-12-16)

Law: Migration Amendment (Points Test Reform) Regulations 2026 (F2026L01742), made 2026-12-10, registered 2026-12-15. Stage 1 (procedural changes) commenced 2026-12-16; Stage 2 replaces Schedule 6D for subclass 189/190/491 applications lodged **from 2027-07-01**. Pass mark stays 65 (LIN 19/210, unchanged). Points assessed at time of invitation; only the highest item in each part counts.

Cross-checked this run across five independent reproductions of the new Schedule 6D (Visa Plan Lawyers, Visaology, Delta Immigration, RACC, No Worries Migration), all citing F2026L01742; the current table is the standing Home Affairs points table, corroborated by the same sources' side-by-side columns.

| Factor | Current (lodged ≤ 2027-06-30) | New (lodged ≥ 2027-07-01) |
| --- | --- | --- |
| Age | 18–24: 25; 25–32: 30; 33–39: 25; 40–44: 15 | 18–20: 35; 21–29: 40; 30–33: 32; 34–36: 24; 37–39: 16; 40–41: 8; 42–43: 4; 44: 0 |
| English | Competent 0; Proficient 10; Superior 20 | Competent 0; Proficient 20; Superior 40 |
| Skilled employment | Overseas 3–4y 5 / 5–7y 10 / 8y+ 15; Australian 1–2y 5 / 3–4y 10 / 5–7y 15 / 8y+ 20; combined cap 20 | Single threshold: ≥24 months in last 10 years in nominated/closely related occupation → Skill Level 1: 20, Skill Level 2: 10; AU/overseas equal; extra years add 0 |
| Education (+priority) | Doctorate 20; bachelor 15; diploma/trade/assessing-authority 10 | One part, highest only: priority skills 50; doctorate 50; bachelor+ 20; AU diploma 10; AU trade 10; assessing-authority 10 |
| Specialist education (AU STEM research) | 10 | **Removed** |
| Professional Year | 5 | **Removed** |
| Australian study | 5 | 5 |
| Community language (CCL) | 5 | 5 |
| Regional study | 5 (189/190/491) | 5 (**190/491 only**) |
| Partner | Single / citizen-PR / skilled partner 10; competent-English partner 5 | Single / citizen-PR 20; degree×English matrix (doctorate 20/15/10, bachelor 15/10/5, none 10/5/0 by Superior/Proficient/none); no skills assessment needed; partner must be same-subclass applicant, non-citizen/PR, under 45 |
| Nomination | 190: 5; 491: 15 | 190 and 491 both: state Group 1–5 → 5/10/15/20/25 |

## Not yet knowable (instruments not made as of 2026-12-16)

1. **Priority skills occupations & requirements** (reg 2.29) — no instrument published; Home Affairs has only signalled priority housing-construction trades. Engine models this as a boolean; the UI must say "if your occupation is listed" and must not invent a list.
2. **State/territory groups** (reg 2.30) — no state assigned to Groups 1–5 yet. Engine takes `stateGroup` 1–5; the UI must present nomination points conditionally ("if your state is in Group N"), never per-state facts.
3. **Pass mark** — unchanged at 65 in law; totals under the new table run higher, so cross-table score comparisons must carry the "not comparable" caveat (Visa Plan makes the same point).

## Engine (step 1, this run)

- `australia/au-points.js` — `scoreCurrent` / `scoreNew` / `scoreBoth`, pure functions, per-part breakdown, dual browser/Node export (same pattern as `engine/crs.js`).
- `australia/tests.js` — 4 hand-computed cases covering: both age curves, the employment-cap vs threshold change, removed items (specialist/PY), regional-study 189 exclusion path, partner matrix corners, group-5 nomination, priority-skills 50. **4/4 PASS.** One engine/input-encoding inconsistency (current-table partner item) was caught by case AU-2 and fixed before commit.
- CRS side untouched and still green: `node tests/cases.js` 15/15, `python3 check.py` all PASS.

## Remaining steps (one verifiable step per ops-loop run)

2. ~~Calculator page skeleton (staging path, noindex, not in sitemap): one form → both totals side by side + per-part diff table; conditional wording for the two unknown instruments baked into the copy.~~ **DONE 2026-12-16 (ops loop 20:25 run)** — `australia/index.html` + `australia/au-page.js`; DOM-stub smoke: 11 diff rows rendered, default profile totals 55 current / 72 new reconcile by hand.
3. ~~Validation pass: reproduce published worked examples from ≥2 independent AU sources as additional test cases (the fleet's ground-truth discipline, cf. the CRS 15).~~ **DONE 2026-12-16 (ops loop 21:25 run)** — 10 cases from Settlica (5), CCL Ready (2) and A2Z NAATI (3) added to `australia/tests.js`; 14/14 PASS after fixing the partner-"competent" matrix bug the Settlica S2 case exposed.
4. ~~Placement decision gate (needs a user-visible decision only if it costs money): section on crsestimator.com vs its own domain/subdomain. No domain purchase without explicit approval.~~ **DONE 2026-12-16 (ops loop 22:25 run)** — decision in `AU-PLACEMENT-DECISION.md`: section at `/australia/` (zero cost, only option that keeps the 2027-04-02 deadline work to the go-live gate alone); subdomain rejected; own domain deferred behind explicit traffic/tracker triggers and still requires explicit user approval.
5. Go-live gate: publish + sitemap + IndexNow **before 2027-04-02**; after 2027-07-01, evaluate an invitation-rounds tracker (AU draws analogue — the unoccupied position identified in COMPETITORS.md §5).

## Presentation spec (COMPETITORS.md §S2 gap 8, 改編) — DONE 2026-12-20 (staging only)

Three-piece presentation set, verified on the staging page this run; the go-live gate above is unchanged (no sitemap entry, noindex kept, no launch before the gate):

1. **Dual totals side by side** — one form → current and new totals plus a per-part table with Current / New / Difference columns (already in place from step 2).
2. **Per-part change markers** — the Difference column carries ▲/▼ arrows with the signed delta, coloured via the existing `diff-up` / `diff-down` classes; the timeline section spells out the reading as "was X → Y".
3. **Timeline axis** — `#au-timeline` section with the three dated stages: 15–16 Dec 2026 (regulations registered / Stage 1 commenced), April 2027 (SkillSelect EOI updates open 2027-04-02), 1 Jul 2027 (new test applies to applications lodged from that date).

Guarded by `check.py` §7f (timeline phrases + arrow markers + noindex/sitemap checks).
