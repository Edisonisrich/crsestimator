/* Try-it sample links on the calculator page (COMPETITORS.md §S2 gap 5):
 * the homepage carries three published verification cases with prefilled
 * share links. This test parses those links out of index.html, rebuilds
 * each profile exactly the way assets/calculator.js readProfile() does
 * (CLB direct-entry mode; the foreign-work select passes its bucket value
 * through as years, which the engine buckets identically), runs the real
 * engine, and checks the A/B/C/D subtotals and total against the figures
 * published for the case and printed in the homepage table.
 * Run: node tests/try-it-samples.js */
"use strict";
const fs = require("fs");
const path = require("path");
global.window = {};
require(path.join(__dirname, "..", "engine", "crs.js"));
require(path.join(__dirname, "..", "assets", "verification.js"));
const CRS = global.window.CRS;
const CASES = global.window.CRS_VERIFICATION.cases;

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const section = html.match(/id="try-it"[\s\S]*?<\/section>/);
if (!section) { console.error("FAIL: no #try-it section in index.html"); process.exit(1); }

const links = [...section[0].matchAll(/href="(\.\/\?[^"]+)"[^>]*>([^<]+)<\/a>/g)]
  .map(m => ({ href: m[1], label: m[2] }));
const samples = links.filter(l => l.label.startsWith("Try "));
if (samples.length !== 3) {
  console.error(`FAIL: expected 3 Try-it links, found ${samples.length}`);
  process.exit(1);
}

// Case id is carried in the row text next to each link; pair by order with
// the three documented samples below and cross-check against verification data.
const EXPECTED_IDS = ["RL-EX1", "RL-EX2", "FB-576"];

function profileFromQuery(qs) {
  const q = new URLSearchParams(qs);
  const g = id => q.get(id);
  const n = id => parseInt(g(id), 10) || 0;
  const clb = prefix => ({
    reading: n(prefix + "reading"), writing: n(prefix + "writing"),
    listening: n(prefix + "listening"), speaking: n(prefix + "speaking"),
  });
  if (g("f-fl-test") !== "clb") throw new Error("sample must use CLB direct entry");
  const spouseCounts = g("f-status") === "spouse";
  const p = {
    age: n("f-age"),
    spouseCounts,
    education: g("f-edu"),
    firstLang: { lang: g("f-fl-lang"), clb: clb("f-fl-") },
    secondLang: g("f-sl-enable") === "1"
      ? { lang: g("f-fl-lang") === "en" ? "fr" : "en", clb: clb("f-sl-") } : null,
    canExpYears: n("f-canexp"),
    hwMonths2x: n("f-hw2"), hwMonths1p5: n("f-hw15"), hwMonths1p3: n("f-hw13"),
    jobOfferTier: g("f-offer") || null,
    foreignExpYears: n("f-foreign"),
    certQualification: g("f-cert") === "1",
    spouse: null,
    siblingInCanada: g("f-sibling") === "1",
    canadianCredential: g("f-cancred"),
    pnp: g("f-pnp") === "1",
  };
  if (spouseCounts) {
    p.spouse = {
      education: g("f-sp-edu"), langClb: clb("f-sp-"),
      canExpYears: n("f-sp-canexp"),
    };
  }
  return p;
}

let fails = 0;
samples.forEach((s, i) => {
  const id = EXPECTED_IDS[i];
  const published = CASES.find(c => c.id === id);
  if (!section[0].includes(id)) { console.error(`FAIL: ${id} not named in #try-it`); fails++; return; }
  const r = CRS.scoreProfile(profileFromQuery(s.href.slice(3).replace(/&amp;/g, "&")));
  const got = { A: r.A.total, B: r.B.total, C: r.C.total, D: r.D.total, total: r.total };
  const ok = ["A", "B", "C", "D", "total"].every(k => got[k] === published.expected[k]);
  console.log(`${ok ? "PASS" : "FAIL"} ${id}: link reproduces ${JSON.stringify(got)} vs published ${JSON.stringify(published.expected)}`);
  if (!ok) fails++;
});
if (fails) process.exit(1);
console.log("3/3 try-it sample links match their published cases");
