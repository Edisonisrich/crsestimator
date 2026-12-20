/* FSW 67-point selection-grid tests. Expected totals hand-computed from
 * IRCC's published selection-factor tables (Canada.ca, Federal Skilled
 * Worker Program page + education operational bulletin, retrieved
 * 2026-12-20). Run: node tests/fsw-cases.js */
"use strict";
var CRS = require("../engine/crs.js");

function all(v) { return { reading: v, writing: v, listening: v, speaking: v }; }
function base(over) {
  var p = {
    age: 30, spouseCounts: false, education: "bachelor",
    firstLang: { lang: "en", clb: all(9) }, secondLang: null,
    canExpYears: 0, hwMonths2x: 0, hwMonths1p5: 0, hwMonths1p3: 0,
    jobOfferTier: null, foreignExpYears: 0, certQualification: false,
    spouse: null, siblingInCanada: false, canadianCredential: "none", pnp: false
  };
  Object.assign(p, over || {});
  return p;
}

var cases = [
  { name: "A: 30yo bachelor, CLB 9 all, 3y foreign -> 24+21+11+12 = 68 pass",
    p: base({ foreignExpYears: 3 }), x: {},
    want: { language: 24, education: 21, experience: 11, age: 12, arranged: 0, adaptability: 0, total: 68, pass: true } },
  { name: "B: 40yo master, CLB 8 all, 6y work, arranged -> 20+23+15+7+10+5 = 80 pass",
    p: base({ age: 40, education: "master_prof", firstLang: { lang: "en", clb: all(8) }, foreignExpYears: 6 }),
    x: { arrangedEmployment: true },
    want: { language: 20, education: 23, experience: 15, age: 7, arranged: 10, adaptability: 5, total: 80, pass: true } },
  { name: "C: 45yo secondary, CLB 7 all, 1y work -> 16+5+9+2 = 32 fail",
    p: base({ age: 45, education: "secondary", firstLang: { lang: "en", clb: all(7) }, foreignExpYears: 1 }), x: {},
    want: { language: 16, education: 5, experience: 9, age: 2, arranged: 0, adaptability: 0, total: 32, pass: false } },
  { name: "D: spouse case, 2nd lang + adaptability cap -> 24+4+22+13+12+10 = 85 pass",
    p: base({ age: 28, education: "two_or_more", firstLang: { lang: "en", clb: all(10) },
              secondLang: { lang: "fr", clb: all(5) }, canExpYears: 2, foreignExpYears: 2,
              spouseCounts: true,
              spouse: { education: "bachelor", langClb: all(8), canExpYears: 0 } }), x: {},
    want: { language: 28, education: 22, experience: 13, age: 12, arranged: 0, adaptability: 10, total: 85, pass: true } },
  { name: "E: first language below CLB 7 -> language 0, flagged, 21+11+12 = 44 fail",
    p: base({ firstLang: { lang: "en", clb: all(6) }, foreignExpYears: 3 }), x: {},
    want: { language: 0, education: 21, experience: 11, age: 12, arranged: 0, adaptability: 0, total: 44, pass: false, below7: true } },
  { name: "F: study + relative adaptability (5+5, under cap) -> 24+25+9+12+10 = 80 pass",
    p: base({ age: 35, education: "phd", foreignExpYears: 1 }),
    x: { principalStudyCanada: true, relativeInCanada: true },
    want: { language: 24, education: 25, experience: 9, age: 12, arranged: 0, adaptability: 10, total: 80, pass: true } }
];

var fails = 0;
cases.forEach(function (c) {
  var r = CRS.fsw67(c.p, c.x);
  var bad = [];
  ["language", "education", "experience", "age", "arranged", "adaptability", "total"].forEach(function (k) {
    if (r[k] !== c.want[k]) bad.push(k + ": got " + r[k] + ", want " + c.want[k]);
  });
  if (r.pass !== c.want.pass) bad.push("pass: got " + r.pass + ", want " + c.want.pass);
  if (!!r.firstLangBelow7 !== !!c.want.below7)
    bad.push("below7: got " + r.firstLangBelow7 + ", want " + !!c.want.below7);
  if (bad.length) { fails++; console.log("FAIL " + c.name + " -> " + bad.join("; ")); }
  else console.log("PASS " + c.name);
});
console.log(fails === 0 ? cases.length + "/" + cases.length + " FSW cases match."
                        : fails + " FSW case(s) FAILED");
process.exit(fails === 0 ? 0 : 1);
