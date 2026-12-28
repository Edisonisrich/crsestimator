#!/usr/bin/env python3
"""Build/check for the CRS Estimator static site.

Verifies:
  1. Every page in PAGES exists on disk.
  2. The JS engine ground-truth tests pass (node tests/cases.js).
  3. sitemap.xml lists exactly the PAGES set (canonical trailing-slash URLs).
  4. The calculator page carries the non-affiliation disclaimer.
  5. No page loads an external dependency (script src / stylesheet / font
     over http) — anchor links to canada.ca etc. are fine.
  6. Each page has exactly one <h1>, a canonical link, and JSON-LD.
  7. The baked draw data file exists and names a latest draw.
  8. consent.js is wired to the GA4 property and the approved Adsterra
     Social Bar script, has the Cloudflare Web Analytics loader (token
     still a TODO), and keeps the legal-page guard on every loader
     (nothing loads on /privacy/ or /about/).

Run: python3 check.py   (exit 0 = all checks pass)
"""
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
BASE = "https://crsestimator.com"
LASTMOD = "2026-12-15"

# (path relative to root, canonical URL path)
PAGES = [
    ("index.html", "/"),
    ("express-entry-draws/index.html", "/express-entry-draws/"),
    ("high-wage-occupations/index.html", "/high-wage-occupations/"),
    ("verification/index.html", "/verification/"),
    ("french-language-draws/index.html", "/french-language-draws/"),
    ("how-to-improve-crs-score/index.html", "/how-to-improve-crs-score/"),
    ("crs-calculator-guide/index.html", "/crs-calculator-guide/"),
    ("good-crs-score/index.html", "/good-crs-score/"),
    ("best-crs-calculator/index.html", "/best-crs-calculator/"),
    ("about/index.html", "/about/"),
    ("privacy/index.html", "/privacy/"),
]

failures = []


def check(ok, label, detail=""):
    print(f"[{'PASS' if ok else 'FAIL'}] {label}" + (f" — {detail}" if detail and not ok else ""))
    if not ok:
        failures.append(label)


def write_sitemap():
    lines = ['<?xml version="1.0" encoding="UTF-8"?>',
             '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for _, url_path in PAGES:
        lines.append(f"<url><loc>{BASE}{url_path}</loc><lastmod>{LASTMOD}</lastmod></url>")
    lines.append("</urlset>")
    (ROOT / "sitemap.xml").write_text("\n".join(lines) + "\n", encoding="utf-8")


def main():
    # 1. pages exist
    for rel, _ in PAGES:
        check((ROOT / rel).is_file(), f"page exists: {rel}")

    # 2. engine tests
    proc = subprocess.run(["node", "tests/cases.js"], cwd=ROOT,
                          capture_output=True, text=True)
    tail = [ln for ln in proc.stdout.splitlines() if "cases match" in ln]
    check(proc.returncode == 0, "engine tests (node tests/cases.js)",
          (proc.stdout + proc.stderr)[-400:])
    if tail:
        print("       " + tail[0])

    # 3. sitemap matches the page list exactly
    write_sitemap()
    sitemap = (ROOT / "sitemap.xml").read_text(encoding="utf-8")
    locs = re.findall(r"<loc>([^<]+)</loc>", sitemap)
    expected = [BASE + url_path for _, url_path in PAGES]
    check(locs == expected, "sitemap.xml matches page list",
          f"got {locs}, expected {expected}")

    # 4. disclaimer on the calculator page
    index_html = (ROOT / "index.html").read_text(encoding="utf-8")
    for phrase in ["not affiliated with", "Government of Canada", "unofficial estimates",
                   "not immigration advice", "Last verified against IRCC criteria"]:
        check(phrase in index_html, f"calculator page contains: {phrase!r}")

    # 5/6. per-page hygiene
    # External *dependencies* = remote scripts and stylesheets. Canonical,
    # icon and og: meta URLs are not dependencies and are expected.
    ext_dep = re.compile(
        r'<script[^>]+src\s*=\s*"https?://'
        r'|<link[^>]+rel\s*=\s*"stylesheet"[^>]+href\s*=\s*"https?://'
        r'|<link[^>]+href\s*=\s*"https?://[^"]*"[^>]+rel\s*=\s*"stylesheet"', re.I)
    for rel, url_path in PAGES:
        html = (ROOT / rel).read_text(encoding="utf-8")
        check(not ext_dep.search(html), f"no external dependencies: {rel}")
        check(len(re.findall(r"<h1[\s>]", html)) == 1, f"exactly one h1: {rel}")
        check(f'<link rel="canonical" href="{BASE}{url_path}">' in html,
              f"canonical URL: {rel}")
        check('type="application/ld+json"' in html, f"JSON-LD present: {rel}")
        check('property="og:title"' in html and 'name="twitter:card"' in html
              and 'name="theme-color"' in html, f"OG/Twitter/theme-color: {rel}")

    # 7. baked draw data
    draws_js = ROOT / "assets" / "draws.js"
    check(draws_js.is_file(), "baked draw data exists: assets/draws.js")
    if draws_js.is_file():
        text = draws_js.read_text(encoding="utf-8")
        m = re.search(r"window\.CRS_DRAWS = (\{.*\});\s*$", text, re.S)
        ok = False
        if m:
            try:
                data = json.loads(m.group(1))
                ok = data["latestDraw"]["number"] > 0 and len(data["recentDraws"]) > 0
                print(f"       latest draw #{data['latestDraw']['number']} "
                      f"({data['latestDraw']['date']}), baked {data['bakedAt']}")
            except (ValueError, KeyError):
                ok = False
        check(ok, "draw data parses with a latest draw")

    # 7b. baked high-wage occupation data (queue item c): exactly the 186
    #     IRCC occupations, split 31 / 89 / 66 across the three tiers.
    occ_js = ROOT / "assets" / "occupations.js"
    check(occ_js.is_file(), "baked occupation data exists: assets/occupations.js")
    if occ_js.is_file():
        text = occ_js.read_text(encoding="utf-8")
        m = re.search(r"window\.CRS_OCCUPATIONS = (\{.*\});\s*$", text, re.S)
        ok = False
        if m:
            try:
                data = json.loads(m.group(1))
                occs = data["occupations"]
                tiers = {}
                for o in occs:
                    tiers[o["tier"]] = tiers.get(o["tier"], 0) + 1
                ok = (len(occs) == 186 and tiers == {"2x": 31, "1.5x": 89, "1.3x": 66}
                      and len({o["noc"] for o in occs}) == 186)
                print(f"       occupations: {len(occs)}, tiers {tiers}")
            except (ValueError, KeyError):
                ok = False
        check(ok, "occupation data parses: 186 unique NOCs, tiers 31/89/66")

    # 7c. baked verification data (queue item d): exactly the 15 ground-truth
    #     cases from tests/cases.js, each reproducing its expected figures
    #     under the real engine; IG-634 additionally carries its published
    #     (source-error) figures.
    ver_js = ROOT / "assets" / "verification.js"
    check(ver_js.is_file(), "baked verification data exists: assets/verification.js")
    if ver_js.is_file():
        text = ver_js.read_text(encoding="utf-8")
        m = re.search(r"window\.CRS_VERIFICATION = (\{.*\});\s*$", text, re.S)
        ok = False
        if m:
            try:
                data = json.loads(m.group(1))
                cases = data["cases"]
                ids = [c["id"] for c in cases]
                ig = [c for c in cases if c["id"] == "IG-634"]
                ok = (len(cases) == 15 and len(set(ids)) == 15
                      and len(ig) == 1 and ig[0].get("published", {}).get("total") == 634
                      and ig[0]["expected"]["total"] == 584
                      and all(set(c["expected"]) == {"A", "B", "C", "D", "total"}
                              and c["profile"] and c["summary"] for c in cases))
                print(f"       verification cases: {len(cases)}")
            except (ValueError, KeyError, TypeError):
                ok = False
        check(ok, "verification data parses: 15 unique cases, IG-634 published 634 vs expected 584")

    # 7d. old-vs-new takeover section (COMPETITORS.md §6 item 5): the guide
    #     carries the dedicated 1,200 vs 1,270 comparison so old-grid pages
    #     ranking on long-tail queries are answered on this page.
    guide_html = (ROOT / "crs-calculator-guide" / "index.html").read_text(encoding="utf-8")
    for phrase in ['id="old-vs-new"', "1,200 vs 1,270", "Old grid", "New grid",
                   "scores exactly the same under both grids"]:
        check(phrase in guide_html, f"guide old-vs-new section contains: {phrase!r}")

    # 7e. French-category guide (COMPETITORS.md §6 item 6): the page carries
    #     the NCLC 7 requirement, the latest French draw figures baked from
    #     the draw data, and both IRCC conversion tables' NCLC 7 rows.
    fr_html = (ROOT / "french-language-draws" / "index.html").read_text(encoding="utf-8")
    for phrase in ["NCLC 7 or higher in every French ability",
                   "Équivalence ancien score",
                   "207–232", "249–279", "310–348",
                   "453–498", "458–502",
                   "French-Language%20proficiency"]:
        check(phrase in fr_html, f"french guide contains: {phrase!r}")

    # 7f. Australia Phase 2 staging page (COMPETITORS.md §6 item 8, step 2):
    #     exists, is noindex, carries the conditional wording for the two
    #     unpublished instruments, and is NOT in the sitemap / PAGES list.
    au_html_path = ROOT / "australia" / "index.html"
    check(au_html_path.is_file(), "AU staging page exists: australia/index.html")
    if au_html_path.is_file():
        au_html = au_html_path.read_text(encoding="utf-8")
        for phrase in ['content="noindex, nofollow"',
                       "If your occupation is on the priority skills list",
                       "not been published yet",
                       "If your state is in Group",
                       "No state or territory has been assigned to a group yet",
                       "not directly comparable"]:
            check(phrase in au_html, f"AU staging page contains: {phrase!r}")
        # §S2 gap 8 (改編): timeline axis + was X → Y presentation on the
        # staging page; launch gate and noindex status unchanged.
        for phrase in ['id="au-timeline"', "Timeline: today vs 2027",
                       "EOI updates open 2027-04-02",
                       "1 July 2027 — the new test applies",
                       "was X &rarr; Y"]:
            check(phrase in au_html, f"AU timeline/presentation contains: {phrase!r}")
        au_js = (ROOT / "australia" / "au-page.js").read_text(encoding="utf-8")
        check("▲ +" in au_js and "▼ " in au_js,
              "AU diff markers carry up/down arrows (au-page.js)")
        check("/australia/" not in sitemap, "AU staging page not in sitemap")

    # 7g. FSW 67-point module (COMPETITORS.md §S2 gap 2 / BUILD.md item 9i):
    #     the calculator page carries the extra-questions fieldset and the
    #     results card, and the FSW ground-truth tests pass.
    for phrase in ['id="f-fsw-offer"', 'id="f-fsw-study"', 'id="f-fsw-sp-study"',
                   'id="f-fsw-relative"', 'id="fsw-total"', 'id="fsw-body"',
                   "67-point selection grid"]:
        check(phrase in index_html, f"calculator FSW module contains: {phrase!r}")
    proc = subprocess.run(["node", "tests/fsw-cases.js"], cwd=ROOT,
                          capture_output=True, text=True)
    check(proc.returncode == 0, "FSW tests (node tests/fsw-cases.js)",
          (proc.stdout + proc.stderr)[-400:])
    tail = [ln for ln in proc.stdout.splitlines() if "FSW cases match" in ln]
    if tail:
        print("       " + tail[0])

    # 7h. Points tables + worked examples on the calculator page
    #     (COMPETITORS.md §S2 gap 1 / BUILD.md item 9ii): the page itself
    #     carries the full CRS tables and four engine-scored profiles,
    #     and the printed figures reproduce under the real engine.
    for phrase in ['id="points-tables"', "Full CRS points tables",
                   "Worked examples — scored by this site's engine",
                   "<strong>404</strong>", "<strong>371</strong>",
                   "<strong>502</strong>", "<strong>422</strong>"]:
        check(phrase in index_html, f"calculator points tables contain: {phrase!r}")
    proc = subprocess.run(["node", "tests/worked-examples.js"], cwd=ROOT,
                          capture_output=True, text=True)
    check(proc.returncode == 0, "worked-example tests (node tests/worked-examples.js)",
          (proc.stdout + proc.stderr)[-400:])
    tail = [ln for ln in proc.stdout.splitlines() if "worked examples match" in ln]
    if tail:
        print("       " + tail[0])

    # 7i. Raw-score conversion for all five accepted tests
    #     (COMPETITORS.md §S2 gap 3 / BUILD.md item 9iii): the test
    #     selector offers PTE Core, TEF Canada and TCF Canada alongside
    #     IELTS/CELPIP, the engine carries the conversion tables, and
    #     the boundary-case conversion tests pass.
    for phrase in ['value="pte"', 'value="tef"', 'value="tcf"']:
        check(phrase in index_html, f"calculator test selector contains: {phrase!r}")
    engine_js = (ROOT / "engine" / "crs.js").read_text(encoding="utf-8")
    check("languageConvert" in engine_js and "LANG_THRESHOLDS" in engine_js,
          "engine carries languageConvert + LANG_THRESHOLDS")
    proc = subprocess.run(["node", "tests/language-conversions.js"], cwd=ROOT,
                          capture_output=True, text=True)
    check(proc.returncode == 0, "language conversion tests (node tests/language-conversions.js)",
          (proc.stdout + proc.stderr)[-400:])
    tail = [ln for ln in proc.stdout.splitlines() if "conversion cases match" in ln]
    if tail:
        print("       " + tail[0])

    # 7j. Per-skill marginal-gain table (COMPETITORS.md §S2 gap 4 /
    #     BUILD.md item 9iv): the results render a ranked next-level table
    #     computed by the engine's languageMarginalGains, and its tests pass.
    check('id="marginal-list"' in index_html,
          "calculator page contains the per-skill marginal-gain table")
    check("languageMarginalGains" in engine_js,
          "engine carries languageMarginalGains")
    calc_js = (ROOT / "assets" / "calculator.js").read_text(encoding="utf-8")
    check("languageMarginalGains" in calc_js,
          "calculator UI renders marginal gains from the engine")
    proc = subprocess.run(["node", "tests/marginal-gains.js"], cwd=ROOT,
                          capture_output=True, text=True)
    check(proc.returncode == 0, "marginal-gain tests (node tests/marginal-gains.js)",
          (proc.stdout + proc.stderr)[-400:])
    tail = [ln for ln in proc.stdout.splitlines() if "marginal-gain cases match" in ln]
    if tail:
        print("       " + tail[0])

    # 7k. Try-it verification samples on the calculator page
    #     (COMPETITORS.md §S2 gap 5, 改編): three published cases with
    #     prefilled share links that reproduce them live, guarded by
    #     tests that parse the actual links and re-run the engine.
    for phrase in ['id="try-it"', "Check the engine yourself",
                   "RL-EX1", "RL-EX2", "FB-576"]:
        check(phrase in index_html, f"calculator try-it section contains: {phrase!r}")
    proc = subprocess.run(["node", "tests/try-it-samples.js"], cwd=ROOT,
                          capture_output=True, text=True)
    check(proc.returncode == 0, "try-it sample tests (node tests/try-it-samples.js)",
          (proc.stdout + proc.stderr)[-400:])
    tail = [ln for ln in proc.stdout.splitlines() if "try-it sample links match" in ln]
    if tail:
        print("       " + tail[0])

    # 7l. Old-vs-new worked comparison (COMPETITORS.md §S2 gap 6, 改編):
    #     one engine-scored typical profile shown under both grids in the
    #     guide's #old-vs-new section and the homepage FAQ, guarded by
    #     tests that recompute both totals from the engine.
    guide_html = (ROOT / "crs-calculator-guide" / "index.html").read_text(encoding="utf-8")
    for phrase in ["One profile, both grids", "502", "572 (+70)", "404 under both grids"]:
        check(phrase in guide_html, f"guide old-vs-new worked example contains: {phrase!r}")
    for phrase in ["How much did the November 2026 change add to a real score?",
                   "502 on the old 1,200 grid and 572 on the new 1,270 grid"]:
        check(phrase in index_html, f"calculator FAQ old-vs-new example contains: {phrase!r}")
    proc = subprocess.run(["node", "tests/old-vs-new.js"], cwd=ROOT,
                          capture_output=True, text=True)
    check(proc.returncode == 0, "old-vs-new tests (node tests/old-vs-new.js)",
          (proc.stdout + proc.stderr)[-400:])
    tail = [ln for ln in proc.stdout.splitlines() if "old-vs-new cases match" in ln]
    if tail:
        print("       " + tail[0])

    # 7m. Pool-distribution delta (COMPETITORS.md §S2 gap 7, 改編):
    #     build_draws.py bakes previousPool (the previous distinct IRCC
    #     distribution) alongside pool, and the draws page renders the
    #     per-band change; tests/pool-delta.js verifies the baked deltas
    #     reconcile with the published totals.
    draws_page_js = (ROOT / "assets" / "draws-page.js").read_text(encoding="utf-8")
    for phrase in ["previousPool", "deltaHtml", "previous published distribution"]:
        check(phrase in draws_page_js, f"draws page pool delta contains: {phrase!r}")
    draws_html = (ROOT / "express-entry-draws" / "index.html").read_text(encoding="utf-8")
    check("change since the previous published distribution" in draws_html,
          "draws page explains the pool delta figures")
    build_draws = (ROOT / "tools" / "build_draws.py").read_text(encoding="utf-8")
    check("previousPool" in build_draws and "pool_of" in build_draws,
          "build_draws.py bakes previousPool")
    proc = subprocess.run(["node", "tests/pool-delta.js"], cwd=ROOT,
                          capture_output=True, text=True)
    check(proc.returncode == 0, "pool-delta tests (node tests/pool-delta.js)",
          (proc.stdout + proc.stderr)[-400:])
    tail = [ln for ln in proc.stdout.splitlines() if "pool-delta cases match" in ln]
    if tail:
        print("       " + tail[0])

    # 7n. Good-score guide (fan-out audit 2026-12-28 gap 2): the page
    #     carries the last-12-months cut-off ranges by category computed
    #     from the baked draw data (window ending at draw #461), the
    #     score-band verdicts, and the pool-distribution context.
    good_html = (ROOT / "good-crs-score" / "index.html").read_text(encoding="utf-8")
    for phrase in ['id="good-score-table"', "507–550", "382–435", "467–475",
                   "234,258 candidates", "44,801 scored 501 or more",
                   "draw #461 (December 17, 2026)"]:
        check(phrase in good_html, f"good-score guide contains: {phrase!r}")

    # 7o. Calculator comparison (fan-out audit 2026-12-28 gap 1): the
    #     page carries the six-tool fact table checked 2026-12-29, the
    #     old-rules finding for CRSCalculate, and no self-ranking.
    comp_html = (ROOT / "best-crs-calculator" / "index.html").read_text(encoding="utf-8")
    for phrase in ['id="comparison-table"', "December 29, 2026",
                   "1,200-point grand total", "24/24 IRCC test cases",
                   "all 14 totals matched", "Rule Set 2026.3"]:
        check(phrase in comp_html, f"comparison page contains: {phrase!r}")

    # 8. consent wiring: GA4 + Adsterra Social Bar connected, WA loader
    #    present, everything consent-gated and blocked on legal pages.
    consent_js = ROOT / "assets" / "consent.js"
    check(consent_js.is_file(), "consent loader exists: assets/consent.js")
    if consent_js.is_file():
        ctext = consent_js.read_text(encoding="utf-8")
        check('GA4_ID = "G-WPZV3GFZV5"' in ctext,
              "consent.js wired to GA4 measurement ID")
        check('AD_NETWORK_SRC = "https://bauval.org/14/cde811f4ad22efe8fe6cb3f4ff560302"'
              in ctext, "consent.js wired to Adsterra Social Bar script")
        check("LEGAL" in ctext and "!AD_NETWORK_SRC" in ctext,
              "consent.js keeps consent + legal-page guards for ads")

        def fn_body(name):
            m = re.search(r"function " + name + r"\(\) \{(.*?)\n  \}", ctext, re.S)
            return m.group(1) if m else ""

        check("function loadWA()" in ctext and "loadWA();" in fn_body("grant"),
              "consent.js has loadWA() and grant() calls it")
        check("LEGAL" in fn_body("loadGA"),
              "loadGA() excludes legal pages")
        check("LEGAL" in fn_body("loadAds"),
              "loadAds() excludes legal pages")
        check("LEGAL" in fn_body("loadWA"),
              "loadWA() excludes legal pages")

    print()
    if failures:
        print(f"{len(failures)} check(s) FAILED")
        return 1
    print("All checks passed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
