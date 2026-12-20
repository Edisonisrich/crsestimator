#!/usr/bin/env python3
"""Refresh the baked Express Entry draw data (assets/draws.js).

Fetches IRCC's official rounds feed and regenerates the local data file the
draws page renders from. Run by hand or from the ops loop after each new
round; the site itself never calls the feed at runtime.

Source: https://www.canada.ca/content/dam/ircc/documents/json/ee_rounds_123_en.json
Data licensed under the Open Government Licence – Canada. Attribution is
printed on the draws page.

Usage: python3 tools/build_draws.py [--feed /path/to/local.json]
"""
import argparse
import json
import re
import sys
import urllib.request
from datetime import date
from pathlib import Path

FEED_URL = "https://www.canada.ca/content/dam/ircc/documents/json/ee_rounds_123_en.json"
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "draws.js"
RECENT_COUNT = 25

# Pool distribution bands (dd1..dd17 in IRCC's feed). The feed carries two
# aggregate bands — dd3 = 451–500 total and dd9 = 401–450 total — whose
# 10-point sub-bands follow them (dd4..dd8 and dd10..dd14 respectively).
# Only the finest non-overlapping bands are baked here, so the counts sum
# exactly to the published pool total (dd18); verified against IRCC's
# rounds page and CIC News' 2026-12-13 distribution table on 2026-12-16.
# The previous mapping mislabelled dd9..dd17 (it treated dd9 as a fine
# band, shifted dd10..dd16 down by one range, and dropped dd17 = 0–300
# into an "other" residual) — the displayed bars never reconciled.
POOL_BANDS = [
    ("601–1200", "dd1"), ("501–600", "dd2"),
    ("491–500", "dd4"), ("481–490", "dd5"), ("471–480", "dd6"),
    ("461–470", "dd7"), ("451–460", "dd8"),
    ("441–450", "dd10"), ("431–440", "dd11"), ("421–430", "dd12"),
    ("411–420", "dd13"), ("401–410", "dd14"),
    ("351–400", "dd15"), ("301–350", "dd16"), ("0–300", "dd17"),
]

VERSION_SUFFIX = re.compile(r",?\s*\d{4}-Version\s*\d+\s*$")


def category_of(name: str) -> str:
    return VERSION_SUFFIX.sub("", name).strip().rstrip(",").strip()


def num(value):
    try:
        return int(str(value).replace(",", ""))
    except (TypeError, ValueError):
        return None


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--feed", help="local feed JSON instead of fetching")
    args = ap.parse_args()

    if args.feed:
        raw = Path(args.feed).read_bytes()
    else:
        req = urllib.request.Request(FEED_URL, headers={"User-Agent": "crsestimator-build/1.0"})
        with urllib.request.urlopen(req, timeout=60) as resp:
            raw = resp.read()
    feed = json.loads(raw)
    rounds = feed["rounds"]
    if not rounds:
        print("feed contained no rounds", file=sys.stderr)
        return 1

    def slim(r):
        d = r["drawDate"]
        return {
            "number": num(r["drawNumber"]),
            "date": d,
            "dateFull": r.get("drawDateFull", r["drawDate"]),
            "name": r["drawName"],
            "category": category_of(r["drawName"]),
            "invitations": num(r.get("drawSize")),
            "crs": num(r.get("drawCRS")),
            "cutOff": (r.get("drawCutOff") or "").strip() or None,
            # CRS grid changed on 2026-11-03: max 1,200 before, 1,270 from
            # that date (see BUILD.md / COMPETITORS.md). Label per draw so
            # the full-history table can show old/new-system tags.
            "system": "new" if d >= "2026-11-03" else "old",
        }

    recent = [slim(r) for r in rounds[:RECENT_COUNT]]
    all_draws = [slim(r) for r in rounds]

    latest_by_category = []
    seen = set()
    for r in rounds:
        s = slim(r)
        if s["category"] not in seen:
            seen.add(s["category"])
            latest_by_category.append(s)

    def pool_of(r):
        total = num(r.get("dd18"))
        if not total:
            return None
        bands = [{"label": label, "count": num(r.get(key))} for label, key in POOL_BANDS]
        band_sum = sum(b["count"] or 0 for b in bands)
        return {
            "asOn": r.get("drawDistributionAsOn"),
            "total": total,
            "bands": bands,
            # The finest bands above sum to the published total; any
            # residual (feed changes) stays explicit so the page numbers
            # always reconcile with the official total.
            "otherBands": total - band_sum,
        }

    latest = rounds[0]
    pool = pool_of(latest)
    # Previous distinct pool snapshot (COMPETITORS.md §S2 gap 7, 改編):
    # IRCC repeats the same distribution across several rounds, so the
    # previous snapshot is the first earlier round whose distribution
    # date differs. The draws page renders per-band deltas against it.
    previous_pool = None
    if pool:
        for r in rounds[1:]:
            if r.get("drawDistributionAsOn") != pool["asOn"]:
                previous_pool = pool_of(r)
                break

    data = {
        "source": FEED_URL,
        "sourcePage": "https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/rounds-invitations.html",
        "licence": "Open Government Licence – Canada",
        "bakedAt": date.today().isoformat(),
        "latestDraw": slim(latest),
        "recentDraws": recent,
        "allDraws": all_draws,
        "latestByCategory": latest_by_category,
        "pool": pool,
        "previousPool": previous_pool,
    }

    OUT.write_text(
        "/* Baked Express Entry draw data — generated by tools/build_draws.py\n"
        " * from IRCC's official rounds feed. Do not edit by hand; re-run the\n"
        " * build script (the ops loop does this after each new round). */\n"
        "window.CRS_DRAWS = " + json.dumps(data, indent=1, ensure_ascii=False) + ";\n",
        encoding="utf-8",
    )
    print(f"wrote {OUT}: latest draw #{data['latestDraw']['number']} "
          f"({data['latestDraw']['date']}), {len(recent)} recent draws, "
          f"{len(all_draws)} total draws, "
          f"{len(latest_by_category)} categories, pool total "
          f"{pool['total'] if pool else 'n/a'}, previous pool "
          f"{previous_pool['total'] if previous_pool else 'n/a'} "
          f"({previous_pool['asOn'] if previous_pool else 'n/a'})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
