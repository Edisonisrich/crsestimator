# Phase 2 — Australia tool placement decision (step 4)

- Queue source: COMPETITORS.md §5 / §6 item 8; BUILD.md item 8; plan in `AU-PHASE2-SPEC.md` step 4.
- Date: 2026-12-16. Decided by the ops loop under the standing rule: **no domain purchase without explicit user approval**. This gate therefore decides only among the zero-cost options now, and defers any paid option until demand evidence exists.

## Decision

**Publish the Australia dual-system tool as a section of crsestimator.com at `/australia/` — the path the staging skeleton already uses.** No new domain, no subdomain project, no purchase.

## Options compared

| Option | Cost | Time to live | SEO / authority | Ops burden | Verdict |
| --- | --- | --- | --- | --- | --- |
| **Section: crsestimator.com/australia/** | $0 | Immediate — staging page, engine and tests already live in this repo at this path (steps 1–3) | Inherits the existing domain and its internal links; the CA↔AU cross-traffic pattern is already observed in the market (COMPETITORS.md §5: ApplyOn, an AU operator, runs a Canada calculator; Settlica runs CA + AU tools on one platform domain) | None new: same Pages project, same consent/GA4/Adsterra wiring, same ops loop | **Chosen** |
| Subdomain (e.g. au.crsestimator.com) | $0 DNS | Slower — separate Pages project + verification | Treated substantially as a separate site by search engines; splits what little authority a 2026-12-15-launched domain has; "au." also reads as a country label for a tool whose audience is global would-be migrants | New project, new sitemap/verification/analytics wiring to maintain | Rejected — pays the separation cost for no user-visible benefit |
| Own domain | Registration + renewal (paid; exact price not quoted here — no purchase is authorised) | Slowest — repo/Pages/analytics/consent/Bing verification all rebuilt | Clean AU-only brand, and the only option that could later support an AU invitation-rounds tracker as a standalone property | A second site to run in the ops loops | **Deferred, not rejected** — revisit only on the triggers below, and only with explicit user approval at that time |

## Why a section wins now

1. **The deadline is the binding constraint.** Go-live must precede the 2027-04-02 SkillSelect EOI wave (`AU-PHASE2-SPEC.md`). The section is the only option whose remaining work is just the go-live gate (step 5): remove `noindex`, link from live pages, add to sitemap, IndexNow. Every other option inserts setup work in front of the same gate.
2. **Demand is not yet proven for this tool.** Steps 1–3 prove correctness (14/14 AU tests incl. 10 published worked examples), not traffic. Spending on a domain before the April EOI wave shows whether AU queries convert would invert the fleet's cheap-asset discipline (judge by return, spend after evidence).
3. **The two unpublished instruments cut the same way.** When the priority-skills list (reg 2.29) and state groups (reg 2.30) are published, the update lands in the existing bake/check pipeline either way; a separate property adds a second place to keep in sync during exactly the highest-churn period.
4. **Nothing is foreclosed.** A section can later be migrated to its own domain with redirects if the triggers below fire; the reverse migration (own domain back into a section) wastes the registration and the accumulated links.

## Revisit triggers (any one reopens this gate, as a proposal to the user — never an automatic purchase)

- The AU section reaches a sustained traffic level comparable to the Canada tool's early growth, or AU queries appear in Bing/GSC top queries for the domain.
- The AU invitation-rounds tracker (spec step 5, post-2027-07-01) is approved to build — a data product with its own return visits is the strongest case for a standalone AU property.
- A brand-confusion signal appears (e.g. AU visitors bouncing to Canada pages, or feedback that an AU tool on a "CRS" brand is untrusted).

## Consequence for step 5 (go-live gate)

- Canonical path stays `https://crsestimator.com/australia/`; on go-live: drop `noindex, nofollow`, add the page to `check.py` PAGES + sitemap, link it from the homepage/guide footers with plain "Australia points test" wording (no "fastest/new-table-first" claims — that edge is gone, per COMPETITORS.md §5), submit IndexNow, and verify live. Target: before 2027-04-02.
