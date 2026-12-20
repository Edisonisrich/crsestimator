/* Worked examples printed on the calculator page (BUILD.md item 9ii).
 * Recomputes the four profiles with the real engine and asserts the
 * A/B/C/D/total figures shown in index.html's #points-tables section.
 * Run: node tests/worked-examples.js */
"use strict";
const CRS = require("../engine/crs.js");
const base = { spouseCounts: false, secondLang: null, canExpYears: 0,
  hwMonths2x: 0, hwMonths1p5: 0, hwMonths1p3: 0, jobOfferTier: null,
  foreignExpYears: 0, certQualification: false, spouse: null,
  siblingInCanada: false, canadianCredential: "none", pnp: false };
const clb = n => ({ reading: n, writing: n, listening: n, speaking: n });
const cases = [
  ["Young graduate", { ...base, age: 28, education: "bachelor",
    firstLang: { lang: "en", clb: clb(9) }, foreignExpYears: 1 },
    { A: 354, B: 0, C: 50, D: 0, total: 404 }],
  ["Experienced professional", { ...base, age: 32, education: "master_prof",
    firstLang: { lang: "en", clb: clb(8) }, foreignExpYears: 3 },
    { A: 321, B: 0, C: 50, D: 0, total: 371 }],
  ["Canadian experience", { ...base, age: 30, education: "bachelor",
    firstLang: { lang: "en", clb: clb(9) }, canExpYears: 2, foreignExpYears: 3 },
    { A: 402, B: 0, C: 100, D: 0, total: 502 }],
  ["French speaker", { ...base, age: 29, education: "two_or_more",
    firstLang: { lang: "fr", clb: clb(8) },
    secondLang: { lang: "en", clb: clb(6) }, foreignExpYears: 2 },
    { A: 334, B: 0, C: 38, D: 50, total: 422 }],
];
let fails = 0;
for (const [name, profile, exp] of cases) {
  const r = CRS.scoreProfile(profile);
  const got = { A: r.A.total, B: r.B.total, C: r.C.total, D: r.D.total, total: r.total };
  const ok = JSON.stringify(got) === JSON.stringify(exp);
  if (!ok) fails++;
  console.log(`[${ok ? "PASS" : "FAIL"}] ${name}: engine ${JSON.stringify(got)} vs printed ${JSON.stringify(exp)}`);
}
console.log(`${cases.length - fails}/${cases.length} worked examples match.`);
process.exit(fails ? 1 : 0);
