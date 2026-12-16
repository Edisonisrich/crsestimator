#!/usr/bin/env python3
"""Refresh the baked high-wage occupation data (assets/occupations.js).

Parses IRCC's official high-wage occupations page and regenerates the local
data file the occupations page renders from. Run by hand or from the ops
loop when IRCC republishes the list; the site itself never calls the page
at runtime.

Source: https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/check-score/high-wage.html
The page carries three tables, in order:
  1. median wage at least twice the average median wage        (tier "2x")
  2. at least 1.5 times, but less than twice                   (tier "1.5x")
  3. at least 1.3 times, but less than 1.5 times               (tier "1.3x")
Points (IRCC CRS criteria, grid in force 2026-11-03): experience bonus for
12+ months of Canadian work / job-offer points per tier:
  2x -> 70 / 100, 1.5x -> 40 / 70, 1.3x -> 20 / 50.
The build fails (exit 1) unless the tables parse to exactly 31 + 89 + 66 =
186 distinct NOC codes, so a changed IRCC page cannot silently bake a
partial list.

Usage: python3 tools/build_occupations.py [--feed /path/to/local.html]
"""
import argparse
import json
import sys
import urllib.request
from datetime import date
from html.parser import HTMLParser
from pathlib import Path

FEED_URL = "https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/check-score/high-wage.html"
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "occupations.js"

TIERS = [
    {"tier": "2x", "label": "At least 2× the average median wage",
     "expPoints": 70, "offerPoints": 100, "expected": 31},
    {"tier": "1.5x", "label": "At least 1.5×, but less than 2×, the average median wage",
     "expPoints": 40, "offerPoints": 70, "expected": 89},
    {"tier": "1.3x", "label": "At least 1.3×, but less than 1.5×, the average median wage",
     "expPoints": 20, "offerPoints": 50, "expected": 66},
]


class TableParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.tables = []
        self._table = None
        self._row = None
        self._cell = None

    def handle_starttag(self, tag, attrs):
        if tag == "table":
            self._table = []
        elif tag == "tr" and self._table is not None:
            self._row = []
        elif tag in ("td", "th") and self._row is not None:
            self._cell = []

    def handle_endtag(self, tag):
        if tag == "table" and self._table is not None:
            self.tables.append(self._table)
            self._table = None
        elif tag == "tr" and self._row is not None:
            if self._table is not None:
                self._table.append(self._row)
            self._row = None
        elif tag in ("td", "th") and self._cell is not None:
            self._row.append(" ".join("".join(self._cell).split()))
            self._cell = None

    def handle_data(self, data):
        if self._cell is not None:
            self._cell.append(data)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--feed", help="local copy of the IRCC page HTML instead of fetching")
    args = ap.parse_args()

    if args.feed:
        raw = Path(args.feed).read_bytes()
    else:
        req = urllib.request.Request(FEED_URL, headers={"User-Agent": "crsestimator-build/1.0"})
        with urllib.request.urlopen(req, timeout=60) as resp:
            raw = resp.read()
    parser = TableParser()
    parser.feed(raw.decode("utf-8", errors="ignore"))
    if len(parser.tables) != 3:
        print(f"expected 3 tables on IRCC page, found {len(parser.tables)}", file=sys.stderr)
        return 1

    occupations = []
    seen = set()
    for meta, table in zip(TIERS, parser.tables):
        rows = [r for r in table if len(r) >= 2 and r[0].isdigit()]
        if len(rows) != meta["expected"]:
            print(f"tier {meta['tier']}: expected {meta['expected']} rows, parsed {len(rows)}",
                  file=sys.stderr)
            return 1
        for noc, title in rows:
            if noc in seen:
                print(f"duplicate NOC {noc}", file=sys.stderr)
                return 1
            seen.add(noc)
            occupations.append({
                "noc": noc, "title": title, "tier": meta["tier"],
                "expPoints": meta["expPoints"], "offerPoints": meta["offerPoints"],
            })
    if len(occupations) != 186:
        print(f"expected 186 occupations total, parsed {len(occupations)}", file=sys.stderr)
        return 1

    data = {
        "source": FEED_URL,
        "licence": "Open Government Licence – Canada",
        "effective": "2026-11-03",
        "dataYears": "2023 to 2025",
        "bakedAt": date.today().isoformat(),
        "tiers": [{k: t[k] for k in ("tier", "label", "expPoints", "offerPoints", "expected")}
                  for t in TIERS],
        "occupations": occupations,
    }
    OUT.write_text(
        "/* Baked high-wage occupation data — generated by tools/build_occupations.py\n"
        " * from IRCC's official high-wage occupations page. Do not edit by hand;\n"
        " * re-run the build script when IRCC republishes the list. */\n"
        "window.CRS_OCCUPATIONS = " + json.dumps(data, indent=1, ensure_ascii=False) + ";\n",
        encoding="utf-8",
    )
    print(f"wrote {OUT}: {len(occupations)} occupations "
          f"({TIERS[0]['expected']} at 2x, {TIERS[1]['expected']} at 1.5x, "
          f"{TIERS[2]['expected']} at 1.3x)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
