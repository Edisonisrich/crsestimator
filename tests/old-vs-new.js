/* Old-grid vs new-grid worked comparison (COMPETITORS.md §S2 gap 6, 改編).
 * The static comparison printed in the guide's #old-vs-new section and the
 * homepage FAQ is derived here from the real engine: the new-grid total
 * comes from CRS.scoreProfile, and the old-grid total replaces the LMI
 * factor with the pre-2026 standalone Canadian work experience table
 * (the same length points the engine keeps inside LMI, with no high-wage
 * bonus and no job-offer route — Sections B, C and D are unchanged).
 * Run: node tests/old-vs-new.js */
"use strict";
const CRS = require("../engine/crs.js");
const base = { spouseCounts: false, secondLang: null, canExpYears: 0,
  hwMonths2x: 0, hwMonths1p5: 0, hwMonths1p3: 0, jobOfferTier: null,
  foreignExpYears: 0, certQualification: false, spouse: null,
  siblingInCanada: false, canadianCredential: "none", pnp: false };
const clb = n => ({ reading: n, writing: n, listening: n, speaking: n });

function oldGridTotal(p) {
  const r = CRS.scoreProfile(p);
  const oldLmi = CRS.lmiLengthPoints(p.canExpYears || 0, !!p.spouseCounts);
  return { oldTotal: r.total - r.A.lmi + oldLmi, oldA: r.A.total - r.A.lmi + oldLmi,
           newA: r.A.total, newTotal: r.total };
}

const cases = [
  // Printed example: age 30, bachelor's, CLB 9 in every ability, 2 years of
  // Canadian experience — all 24 months in a >=2x high-wage occupation —
  // plus 3 years of foreign skilled work, no spouse.
  ["Canadian high-wage experience",
   { ...base, age: 30, education: "bachelor",
     firstLang: { lang: "en", clb: clb(9) },
     canExpYears: 2, hwMonths2x: 24, foreignExpYears: 3 },
   { oldA: 402, oldTotal: 502, newA: 472, newTotal: 572 }],
  // Control: no Canadian experience and no job offer — both grids agree.
  ["Young graduate (no Canadian experience)",
   { ...base, age: 28, education: "bachelor",
     firstLang: { lang: "en", clb: clb(9) }, foreignExpYears: 1 },
   { oldA: 354, oldTotal: 404, newA: 354, newTotal: 404 }],
];
let fails = 0;
for (const [name, profile, exp] of cases) {
  const got = oldGridTotal(profile);
  const ok = got.oldA === exp.oldA && got.oldTotal === exp.oldTotal &&
             got.newA === exp.newA && got.newTotal === exp.newTotal;
  if (!ok) fails++;
  console.log(`[${ok ? "PASS" : "FAIL"}] ${name}: old ${got.oldTotal} (A ${got.oldA}) vs new ${got.newTotal} (A ${got.newA}), expected ${JSON.stringify(exp)}`);
}
console.log(`${cases.length - fails}/${cases.length} old-vs-new cases match.`);
process.exit(fails ? 1 : 0);
