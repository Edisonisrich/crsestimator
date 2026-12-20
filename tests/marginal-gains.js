/* Per-skill marginal-gain tests (BUILD.md item 9iv; COMPETITORS.md §S2 gap 4).
 * CRS.languageMarginalGains re-scores the profile with one first-language
 * ability raised by a single CLB/NCLC level, so transferability knock-on
 * effects are part of the delta.
 *
 * Case 1 reproduces the worked example cited in COMPETITORS.md §S2 gap 4:
 * with the other three abilities at CLB 9, a bachelor's degree and 1 year
 * of foreign work, Speaking 8 -> 9 is worth +32 total (+8 core language,
 * +12 education transferability, +12 foreign-work transferability), while 9 -> 10 in
 * any other single ability is worth only +3 (core language only, the
 * all-CLB-9 band stays locked by Speaking).
 * Run: node tests/marginal-gains.js */
"use strict";

var CRS = require("../engine/crs.js");

function C4(r, w, l, s) { return { reading: r, writing: w, listening: l, speaking: s }; }
function P(kw) {
  var p = {
    age: 30, spouseCounts: false, education: "bachelor",
    firstLang: { lang: "en", clb: C4(8, 8, 8, 8) }, secondLang: null,
    canExpYears: 0, hwMonths2x: 0, hwMonths1p5: 0, hwMonths1p3: 0,
    jobOfferTier: null, foreignExpYears: 0, certQualification: false,
    spouse: null, siblingInCanada: false, canadianCredential: "none",
    pnp: false
  };
  Object.keys(kw).forEach(function (k) { p[k] = kw[k]; });
  return p;
}

var fails = 0, total = 0;
function expect(label, got, want) {
  total++;
  if (JSON.stringify(got) !== JSON.stringify(want)) {
    fails++;
    console.log("FAIL " + label + ": got " + JSON.stringify(got) + " want " + JSON.stringify(want));
  }
}
function slim(gains) {
  return gains.map(function (g) { return [g.ability, g.from, g.to, g.delta]; });
}

// Case 1: Speaking 8->9 unlocks the all-CLB-9 transferability band (+32, ranked first)
expect("speaking unlocks CLB9 band",
  slim(CRS.languageMarginalGains(P({
    firstLang: { lang: "en", clb: C4(9, 9, 9, 8) }, foreignExpYears: 1
  }))),
  [["speaking", 8, 9, 32], ["reading", 9, 10, 3], ["writing", 9, 10, 3], ["listening", 9, 10, 3]]);

// Case 2: all abilities already at 10 -> no rows
expect("all at CLB 10",
  slim(CRS.languageMarginalGains(P({
    firstLang: { lang: "en", clb: C4(10, 10, 10, 10) }
  }))),
  []);

// Case 3: French first language, NCLC 7 across the board, no transferability
// levers (secondary education, no work experience) -> core language only:
// 17 -> 23 points per ability = +6 each, ties keep ability order.
expect("french NCLC 7 core only",
  slim(CRS.languageMarginalGains(P({
    education: "secondary",
    firstLang: { lang: "fr", clb: C4(7, 7, 7, 7) }
  }))),
  [["reading", 7, 8, 6], ["writing", 7, 8, 6], ["listening", 7, 8, 6], ["speaking", 7, 8, 6]]);

console.log((total - fails) + "/" + total + " marginal-gain cases match");
process.exit(fails ? 1 : 0);
