/* Language-test raw-score -> CLB/NCLC conversion tests (BUILD.md item 9iii).
 * Expected values are the boundary rows of IRCC's published equivalency
 * tables ("Express Entry: Language test results", canada.ca): PTE Core
 * (scores 10-90), TEF Canada "Équivalence ancien score", TCF Canada
 * (listening/reading /699, writing/speaking /20). TEF/TCF rows are also
 * printed on this site's french-language-draws guide. IELTS/CELPIP cases
 * are regression guards for the pre-existing conversions.
 * Run: node tests/language-conversions.js */
"use strict";
var CRS = require("../engine/crs.js");
var conv = CRS.languageConvert;

// [test, ability, rawScore, expectedClb]
var cases = [
  // PTE Core — at least two boundaries per ability
  ["pte", "reading", 88, 10], ["pte", "reading", 87, 9], ["pte", "reading", 60, 7], ["pte", "reading", 59, 6], ["pte", "reading", 23, 0],
  ["pte", "writing", 90, 10], ["pte", "writing", 88, 9], ["pte", "writing", 69, 7], ["pte", "writing", 68, 6], ["pte", "writing", 32, 3],
  ["pte", "listening", 89, 10], ["pte", "listening", 82, 9], ["pte", "listening", 60, 7], ["pte", "listening", 39, 5], ["pte", "listening", 27, 3],
  ["pte", "speaking", 89, 10], ["pte", "speaking", 84, 9], ["pte", "speaking", 68, 7], ["pte", "speaking", 67, 6], ["pte", "speaking", 41, 3],
  // TEF Canada (ancien score)
  ["tef", "reading", 263, 10], ["tef", "reading", 207, 7], ["tef", "reading", 206, 6], ["tef", "reading", 120, 0],
  ["tef", "listening", 316, 10], ["tef", "listening", 249, 7], ["tef", "listening", 248, 6], ["tef", "listening", 181, 5],
  ["tef", "writing", 393, 10], ["tef", "writing", 310, 7], ["tef", "writing", 309, 6], ["tef", "writing", 225, 4],
  ["tef", "speaking", 371, 9], ["tef", "speaking", 349, 8], ["tef", "speaking", 271, 6], ["tef", "speaking", 180, 0],
  // TCF Canada
  ["tcf", "reading", 549, 10], ["tcf", "reading", 453, 7], ["tcf", "reading", 452, 6], ["tcf", "reading", 341, 0],
  ["tcf", "listening", 523, 9], ["tcf", "listening", 458, 7], ["tcf", "listening", 368, 4], ["tcf", "listening", 330, 0],
  ["tcf", "writing", 16, 10], ["tcf", "writing", 10, 7], ["tcf", "writing", 6, 5], ["tcf", "writing", 3, 0],
  ["tcf", "speaking", 14, 9], ["tcf", "speaking", 12, 8], ["tcf", "speaking", 7, 6], ["tcf", "speaking", 4, 4],
  // Regression: IELTS GT + CELPIP behaviour unchanged
  ["ielts", "reading", 8.0, 10], ["ielts", "reading", 6.0, 7], ["ielts", "listening", 8.5, 10], ["ielts", "writing", 5.0, 5], ["ielts", "speaking", 3.0, 3],
  ["celpip", "reading", 12, 10], ["celpip", "writing", 9, 9], ["celpip", "listening", 4, 4]
];

var fails = 0;
cases.forEach(function (c) {
  var got = conv(c[0], c[1], c[2]);
  if (got !== c[3]) {
    fails++;
    console.log("FAIL " + c[0] + " " + c[1] + " " + c[2] + " -> " + got + " (want " + c[3] + ")");
  }
});
console.log((cases.length - fails) + "/" + cases.length + " language conversion cases match");
process.exit(fails ? 1 : 0);
