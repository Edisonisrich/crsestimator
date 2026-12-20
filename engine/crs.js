/*
 * CRS scoring engine — JavaScript port of the validated Python prototype
 * (~/workspace/crs-prototype/engine/crs_engine.py).
 *
 * Implements the IRCC grid in force since 2026-11-03.
 * Source of truth for EVERY table below:
 *   IRCC, "Express Entry: Comprehensive Ranking System (CRS) criteria", Canada.ca
 *   https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/check-score/crs-criteria.html
 *   Retrieved 2026-12-15.
 *
 * Validated against published IRCC official-tool outputs and two independent
 * incumbent calculators — see tests/cases.js and BUILD.md. 14 of 15 ground-truth
 * cases match on every section subtotal; the one exception (IG-634) is a
 * documented source-narration error, not an engine defect.
 *
 * Profile object schema (mirrors the Python prototype):
 * {
 *   age: int,
 *   spouseCounts: bool,          // accompanying spouse/partner who is not a CA citizen/PR
 *   education: <EDU key>,
 *   firstLang:  { lang: "en"|"fr", clb: {reading,writing,listening,speaking} },
 *   secondLang: same or null,
 *   canExpYears: int,            // years of skilled work experience in Canada
 *   hwMonths2x: int,             // months of that Canadian experience in occupations at
 *   hwMonths1p5: int,            //   >=2x / >=1.5x (but <2x) / >=1.3x (but <1.5x) the
 *   hwMonths1p3: int,            //   national median wage — each bucket is that tier only
 *   jobOfferTier: null | "1.3x" | "1.5x" | "2x",
 *   foreignExpYears: int,
 *   certQualification: bool,
 *   spouse: { education, langClb: {reading,writing,listening,speaking}, canExpYears } | null,
 *   siblingInCanada: bool,
 *   canadianCredential: "none" | "1-2yr" | "3yr+",
 *   pnp: bool
 * }
 *
 * Pure functions, no I/O. Works in the browser (window.CRS) and Node (module.exports).
 */
(function (global) {
  "use strict";

  var ABILITIES = ["reading", "writing", "listening", "speaking"];

  /* ------------------------------------------- Language test conversion
   * Raw test scores -> CLB (English) / NCLC (French), per IRCC's published
   * language-test equivalency tables ("Express Entry: Language test
   * results", canada.ca; TEF/TCF rows cross-checked against this site's
   * french-language-draws guide, PTE Core rows against Pearson's PTE Core
   * Score Guide as reproduced on IRCC's page — all re-verified 2026-12-20).
   * Each table gives the MINIMUM raw score per CLB/NCLC level, per ability.
   * TEF Canada uses the "Équivalence ancien score" column (the only column
   * Express Entry reads — NOT the score out of 699). TCF Canada listening
   * and reading are out of 699; writing and speaking are out of 20. */
  var LANG_THRESHOLDS = {
    ielts: { // IELTS General Training band scores
      reading:   { 10: 8.0, 9: 7.0, 8: 6.5, 7: 6.0, 6: 5.0, 5: 4.0, 4: 3.5 },
      writing:   { 10: 7.5, 9: 7.0, 8: 6.5, 7: 6.0, 6: 5.5, 5: 5.0, 4: 4.0 },
      listening: { 10: 8.5, 9: 8.0, 8: 7.5, 7: 6.0, 6: 5.5, 5: 5.0, 4: 4.5 },
      speaking:  { 10: 7.5, 9: 7.0, 8: 6.5, 7: 6.0, 6: 5.5, 5: 5.0, 4: 4.0 }
    },
    pte: { // PTE Core, scores 10-90
      reading:   { 10: 88, 9: 78, 8: 69, 7: 60, 6: 51, 5: 42, 4: 33, 3: 24 },
      writing:   { 10: 90, 9: 88, 8: 79, 7: 69, 6: 60, 5: 51, 4: 41, 3: 32 },
      listening: { 10: 89, 9: 82, 8: 71, 7: 60, 6: 50, 5: 39, 4: 28, 3: 18 },
      speaking:  { 10: 89, 9: 84, 8: 76, 7: 68, 6: 59, 5: 51, 4: 42, 3: 34 }
    },
    tef: { // TEF Canada, Équivalence ancien score (R /300, L /360, W+S /450)
      reading:   { 10: 263, 9: 248, 8: 233, 7: 207, 6: 181, 5: 151, 4: 121 },
      writing:   { 10: 393, 9: 371, 8: 349, 7: 310, 6: 271, 5: 226, 4: 181 },
      listening: { 10: 316, 9: 298, 8: 280, 7: 249, 6: 217, 5: 181, 4: 145 },
      speaking:  { 10: 393, 9: 371, 8: 349, 7: 310, 6: 271, 5: 226, 4: 181 }
    },
    tcf: { // TCF Canada (R+L /699, W+S /20)
      reading:   { 10: 549, 9: 524, 8: 499, 7: 453, 6: 406, 5: 375, 4: 342 },
      writing:   { 10: 16, 9: 14, 8: 12, 7: 10, 6: 7, 5: 6, 4: 4 },
      listening: { 10: 549, 9: 523, 8: 503, 7: 458, 6: 398, 5: 369, 4: 331 },
      speaking:  { 10: 16, 9: 14, 8: 12, 7: 10, 6: 7, 5: 6, 4: 4 }
    }
  };
  /* Convert one ability's raw score to CLB/NCLC. Returns 0 when the score
   * is below the lowest published level (IELTS keeps its historical floor
   * of 3, matching the pre-2026-12-20 UI behaviour). CELPIP-General levels
   * map 1:1 onto CLB, capped at 10. Unknown tests return the score clamped
   * to 0-10 (the "I know my CLB/NCLC" direct-entry mode). */
  function languageConvert(test, ability, score) {
    if (test === "celpip") return score >= 10 ? 10 : Math.max(0, Math.floor(score));
    var t = LANG_THRESHOLDS[test];
    if (!t || !t[ability]) return Math.max(0, Math.min(10, Math.round(score)));
    var levels = Object.keys(t[ability]).map(Number).sort(function (a, b) { return b - a; });
    for (var i = 0; i < levels.length; i++)
      if (score >= t[ability][levels[i]]) return levels[i];
    return test === "ielts" ? 3 : 0;
  }

  /* ------------------------------------------------------ A. Core: age
   * IRCC criteria page, Age table. [withSpouse, withoutSpouse] */
  var AGE_POINTS = {
    18: [90, 99], 19: [95, 105],
    30: [95, 105], 31: [90, 99], 32: [85, 94], 33: [80, 88], 34: [75, 83],
    35: [70, 77], 36: [65, 72], 37: [60, 66], 38: [55, 61], 39: [50, 55],
    40: [45, 50], 41: [35, 39], 42: [25, 28], 43: [15, 17], 44: [5, 6]
  };

  function agePoints(age, withSpouse) {
    if (age <= 17 || age >= 45) return 0;
    if (age >= 20 && age <= 29) return withSpouse ? 100 : 110;
    var row = AGE_POINTS[age];
    return row[withSpouse ? 0 : 1];
  }

  /* ------------------------------------------------------ A. Core: education
   * [withSpouse, withoutSpouse, spouseFactorPoints] */
  var EDU_POINTS = {
    less_than_secondary: [0, 0, 0],
    secondary:           [28, 30, 2],
    one_year:            [84, 90, 6],
    two_year:            [91, 98, 7],
    bachelor:            [112, 120, 8],
    two_or_more:         [119, 128, 9],
    master_prof:         [126, 135, 10],
    phd:                 [140, 150, 10]
  };

  var EDU_LABELS = {
    less_than_secondary: "Less than secondary school",
    secondary: "Secondary school diploma",
    one_year: "One-year post-secondary credential",
    two_year: "Two-year post-secondary credential",
    bachelor: "Bachelor's degree (or three-year credential)",
    two_or_more: "Two or more credentials (one at least 3 years)",
    master_prof: "Master's / professional degree",
    phd: "Doctoral degree (PhD)"
  };

  /* --------------------------------------- A. Core: first official language
   * Per ability. IRCC criteria page, first official language table. */
  function firstLangPointsPerAbility(clb, withSpouse) {
    if (clb < 4) return 0;
    if (clb <= 5) return 6;
    if (clb === 6) return withSpouse ? 8 : 9;
    if (clb === 7) return withSpouse ? 16 : 17;
    if (clb === 8) return withSpouse ? 22 : 23;
    if (clb === 9) return withSpouse ? 29 : 31;
    return withSpouse ? 32 : 34; // CLB 10+
  }

  /* -------------------------------------- A. Core: second official language
   * Per ability; combined cap 22 (with spouse) / 24 (without). */
  function secondLangPointsPerAbility(clb) {
    if (clb <= 4) return 0;
    if (clb <= 6) return 1;
    if (clb <= 8) return 3;
    return 6; // CLB 9+
  }

  /* -------------------------------------- A. Core: Labour Market Integration
   * Work-length points (the pre-2026 Canadian work experience table, now
   * inside LMI). [withSpouse, withoutSpouse] by full years, 5 = 5 or more. */
  var LMI_LENGTH_POINTS = {
    0: [0, 0], 1: [35, 40], 2: [46, 53], 3: [56, 64], 4: [63, 72], 5: [70, 80]
  };

  function lmiLengthPoints(years, withSpouse) {
    var y = Math.min(parseInt(years, 10) || 0, 5);
    if (y < 0) y = 0;
    return LMI_LENGTH_POINTS[y][withSpouse ? 0 : 1];
  }

  /* High-wage occupation points on the experience route (max 70, same in both
   * columns). Tier wording on the IRCC page: 70 needs >=12 months in >=2x
   * occupations; 40 needs >=12 months *combined* in occupations >=1.5x (a 2x
   * occupation is also >=1.5x, so 2x months count toward the combined totals);
   * 20 likewise for >=1.3x.
   * NOTE (residual ambiguity, see VALIDATION.md item 1): no ground-truth sample
   * distinguishes this cumulative reading from a strict per-tier reading
   * (e.g. 6 months at 2x + 6 at 1.5x -> 40 cumulative, 0 strict). An
   * interactive run of IRCC's official tool is still owed before launch. */
  function lmiHighWageBonus(hwMonths2x, hwMonths1p5, hwMonths1p3) {
    if (hwMonths2x >= 12) return 70;
    if (hwMonths2x + hwMonths1p5 >= 12) return 40;
    if (hwMonths2x + hwMonths1p5 + hwMonths1p3 >= 12) return 20;
    return 0;
  }

  var JOB_OFFER_POINTS = { "2x": 100, "1.5x": 70, "1.3x": 50 };

  function jobOfferPoints(tier) {
    return Object.prototype.hasOwnProperty.call(JOB_OFFER_POINTS, tier)
      ? JOB_OFFER_POINTS[tier] : 0;
  }

  function lmiPoints(p, withSpouse) {
    var expRoute = lmiLengthPoints(p.canExpYears || 0, withSpouse) + lmiHighWageBonus(
      p.hwMonths2x || 0, p.hwMonths1p5 || 0, p.hwMonths1p3 || 0);
    var offerRoute = jobOfferPoints(p.jobOfferTier);
    // IRCC: points for EITHER the experience route OR a job offer, not both -> max.
    return {
      total: Math.max(expRoute, offerRoute),
      experienceRoute: expRoute,
      jobOfferRoute: offerRoute
    };
  }

  /* ------------------------------------------------------------- B. Spouse */
  function spouseLangPointsPerAbility(clb) {
    if (clb <= 4) return 0;
    if (clb <= 6) return 1;
    if (clb <= 8) return 3;
    return 5; // CLB 9+, max 5 per ability / 20 total
  }

  var SPOUSE_CAN_EXP = { 0: 0, 1: 5, 2: 7, 3: 8, 4: 9, 5: 10 };

  /* ------------------------------------------- C. Skill transferability
   * Education class for transferability tables:
   *   secondary_or_less -> 0/0 ; postsec (>=1yr credential incl. a lone
   *   bachelor) -> 13/25 ; two_or_more / master_prof / phd -> 25/50 */
  var TRANSFER_EDU_CLASS = {
    less_than_secondary: "secondary_or_less",
    secondary: "secondary_or_less",
    one_year: "postsec",
    two_year: "postsec",
    bachelor: "postsec",
    two_or_more: "high",
    master_prof: "high",
    phd: "high"
  };
  var TRANSFER_EDU_VALUES = { // [lower tier, higher tier]
    secondary_or_less: [0, 0],
    postsec: [13, 25],
    high: [25, 50]
  };

  function langBand(firstClb) {
    var vals = ABILITIES.map(function (a) { return firstClb[a]; });
    if (vals.every(function (v) { return v >= 9; })) return "clb9";
    if (vals.every(function (v) { return v >= 7; })) return "clb7";
    if (vals.every(function (v) { return v >= 5; })) return "clb5";
    return "low";
  }

  function transferabilityPoints(p) {
    var eduClass = TRANSFER_EDU_CLASS[p.education];
    var vals = TRANSFER_EDU_VALUES[eduClass];
    var lo = vals[0], hi = vals[1];
    var band = langBand(p.firstLang.clb);
    var canYears = parseInt(p.canExpYears, 10) || 0;
    var foreignYears = parseInt(p.foreignExpYears, 10) || 0;

    // Education group (cap 50)
    var eduLang = 0;
    if (band === "clb9") eduLang = hi;
    else if (band === "clb7") eduLang = lo;
    var eduCan = 0;
    if (canYears === 1) eduCan = lo;
    else if (canYears >= 2) eduCan = hi;
    var eduGroup = Math.min(eduLang + eduCan, 50);

    // Foreign work group (cap 50)
    var fRows;
    if (foreignYears === 0) fRows = [0, 0];
    else if (foreignYears <= 2) fRows = [13, 25];
    else fRows = [25, 50];
    var fwLang = 0;
    if (band === "clb9") fwLang = fRows[1];
    else if (band === "clb7") fwLang = fRows[0];
    var fwCan = 0;
    if (canYears === 1) fwCan = fRows[0];
    else if (canYears >= 2) fwCan = fRows[1];
    var foreignGroup = Math.min(fwLang + fwCan, 50);

    // Certificate of qualification (gate: CLB 5+ on all first-language abilities)
    var cert = 0;
    if (p.certQualification) {
      if (band === "clb7" || band === "clb9") cert = 50;
      else if (band === "clb5") cert = 25;
    }

    var total = Math.min(eduGroup + foreignGroup + cert, 100);
    return {
      eduLang: eduLang, eduCan: eduCan, eduGroup: eduGroup,
      fwLang: fwLang, fwCan: fwCan, foreignGroup: foreignGroup,
      cert: cert, total: total
    };
  }

  /* ------------------------------------------------------- D. Additional points */
  function langScores(p, lang) {
    var entries = [p.firstLang, p.secondLang];
    for (var i = 0; i < entries.length; i++) {
      if (entries[i] && entries[i].lang === lang) return entries[i].clb;
    }
    return null;
  }

  function additionalPoints(p) {
    var sibling = p.siblingInCanada ? 15 : 0;

    var french = 0;
    var fr = langScores(p, "fr");
    if (fr && ABILITIES.every(function (a) { return fr[a] >= 7; })) {
      var en = langScores(p, "en");
      if (en && ABILITIES.every(function (a) { return en[a] >= 5; })) {
        french = 50;
      } else {
        // NCLC 7+ French with English CLB 4 or lower (any ability below 5
        // fails the 50-point test) or no English test at all -> 25.
        french = 25;
      }
    }

    var canCred = { "none": 0, "1-2yr": 15, "3yr+": 30 }[p.canadianCredential || "none"];
    var pnp = p.pnp ? 600 : 0;
    var total = Math.min(sibling + french + canCred + pnp, 600);
    return { sibling: sibling, french: french, canadianCredential: canCred, pnp: pnp, total: total };
  }

  /* ------------------------------------------------------------- Main entry */
  function scoreProfile(p) {
    var withSpouse = !!p.spouseCounts;
    var col = withSpouse ? 0 : 1;

    var aAge = agePoints(parseInt(p.age, 10), withSpouse);
    var aEdu = EDU_POINTS[p.education][col];
    var fl = p.firstLang.clb;
    var aLangFirst = ABILITIES.reduce(function (sum, a) {
      return sum + firstLangPointsPerAbility(fl[a], withSpouse);
    }, 0);
    var aLangSecond = 0;
    if (p.secondLang) {
      var sl = p.secondLang.clb;
      var raw = ABILITIES.reduce(function (sum, a) {
        return sum + secondLangPointsPerAbility(sl[a]);
      }, 0);
      aLangSecond = Math.min(raw, withSpouse ? 22 : 24);
    }
    var lmi = lmiPoints(p, withSpouse);
    var aTotal = aAge + aEdu + aLangFirst + aLangSecond + lmi.total;

    var b = { education: 0, language: 0, canExp: 0, total: 0 };
    if (withSpouse && p.spouse) {
      var sp = p.spouse;
      b.education = EDU_POINTS[sp.education][2];
      b.language = ABILITIES.reduce(function (sum, a) {
        return sum + spouseLangPointsPerAbility(sp.langClb[a]);
      }, 0);
      b.canExp = SPOUSE_CAN_EXP[Math.min(parseInt(sp.canExpYears, 10) || 0, 5)];
      b.total = b.education + b.language + b.canExp;
    }

    var c = transferabilityPoints(p);
    var d = additionalPoints(p);

    return {
      A: {
        age: aAge, education: aEdu, firstLanguage: aLangFirst,
        secondLanguage: aLangSecond, lmi: lmi.total,
        lmiExperienceRoute: lmi.experienceRoute, lmiJobOfferRoute: lmi.jobOfferRoute,
        total: aTotal
      },
      B: b,
      C: c,
      D: d,
      total: aTotal + b.total + c.total + d.total
    };
  }

  /* ------------------------------------------- FSW 67-point selection grid
   * Federal Skilled Worker Program selection factors (a DIFFERENT grid from
   * CRS: 100 points, pass mark 67). Source: IRCC, "Express Entry: Federal
   * Skilled Worker Program", Canada.ca (selection factors section), and
   * IRCC operational bulletin "Federal skilled workers selection criteria:
   * Education" for the education table. Retrieved 2026-12-20.
   * extras = { arrangedEmployment, principalStudyCanada,
   *            spouseStudyCanada, relativeInCanada } (booleans).
   * Work years reuse the CRS profile fields: canExpYears + foreignExpYears
   * (the UI's foreign ranges count at their low end: "1-2 years" = 1,
   * "3 years or more" = 3). */
  var FSW_EDU_POINTS = {
    less_than_secondary: 0, secondary: 5, one_year: 15, two_year: 19,
    bachelor: 21, two_or_more: 22, master_prof: 23, phd: 25
  };

  function fswAgePoints(age) {
    age = parseInt(age, 10) || 0;
    if (age < 18 || age >= 47) return 0;
    if (age <= 35) return 12;
    return 12 - (age - 35); // 36 -> 11 ... 46 -> 1
  }

  function fswFirstLangPoints(clb) {
    var total = 0, below7 = false;
    ABILITIES.forEach(function (a) {
      var v = clb[a] || 0;
      if (v >= 9) total += 6;
      else if (v === 8) total += 5;
      else if (v === 7) total += 4;
      else below7 = true; // below CLB 7: 0 points AND fails the FSW minimum
    });
    return { points: total, below7: below7 };
  }

  function fswExperiencePoints(years) {
    years = parseInt(years, 10) || 0;
    if (years <= 0) return 0;
    if (years === 1) return 9;
    if (years <= 3) return 11;
    if (years <= 5) return 13;
    return 15;
  }

  function fsw67(p, extras) {
    extras = extras || {};
    var fl = fswFirstLangPoints(p.firstLang.clb);
    var second = 0;
    if (p.secondLang && ABILITIES.every(function (a) { return (p.secondLang.clb[a] || 0) >= 5; }))
      second = 4;
    var workYears = (parseInt(p.canExpYears, 10) || 0) + (parseInt(p.foreignExpYears, 10) || 0);
    var arranged = extras.arrangedEmployment ? 10 : 0;

    var adapt = { spouseLanguage: 0, principalStudy: 0, spouseStudy: 0,
                  principalWork: 0, spouseWork: 0, arrangedEmployment: 0, relative: 0 };
    if (p.spouseCounts && p.spouse &&
        ABILITIES.every(function (a) { return (p.spouse.langClb[a] || 0) >= 4; }))
      adapt.spouseLanguage = 5;
    if (extras.principalStudyCanada) adapt.principalStudy = 5;
    if (p.spouseCounts && extras.spouseStudyCanada) adapt.spouseStudy = 5;
    if ((parseInt(p.canExpYears, 10) || 0) >= 1) adapt.principalWork = 10;
    if (p.spouseCounts && p.spouse && (parseInt(p.spouse.canExpYears, 10) || 0) >= 1)
      adapt.spouseWork = 5;
    if (arranged) adapt.arrangedEmployment = 5;
    if (extras.relativeInCanada) adapt.relative = 5;
    var adaptRaw = adapt.spouseLanguage + adapt.principalStudy + adapt.spouseStudy +
                   adapt.principalWork + adapt.spouseWork + adapt.arrangedEmployment +
                   adapt.relative;
    var adaptability = Math.min(adaptRaw, 10);

    var r = {
      languageFirst: fl.points, languageSecond: second,
      language: fl.points + second,
      education: FSW_EDU_POINTS[p.education] || 0,
      experience: fswExperiencePoints(workYears), workYears: workYears,
      age: fswAgePoints(p.age),
      arranged: arranged,
      adaptability: adaptability, adaptabilityParts: adapt,
      firstLangBelow7: fl.below7
    };
    r.total = r.language + r.education + r.experience + r.age + r.arranged + r.adaptability;
    r.pass = r.total >= 67 && !r.firstLangBelow7;
    return r;
  }

  /* --------------------------------- Per-skill marginal gains (next level)
   * For each first-language ability below CLB/NCLC 10, the total-score
   * delta of raising that one ability by exactly one level, everything
   * else held constant — computed by re-scoring the cloned profile, so
   * transferability and additional-points knock-on effects are included.
   * Sorted high -> low (ties keep reading/writing/listening/speaking
   * order). Abilities already at 10 are omitted. */
  function languageMarginalGains(p) {
    var base = scoreProfile(p).total;
    var gains = [];
    ABILITIES.forEach(function (a, idx) {
      var cur = p.firstLang.clb[a] || 0;
      if (cur >= 10) return;
      var q = JSON.parse(JSON.stringify(p));
      q.firstLang.clb[a] = cur + 1;
      gains.push({ ability: a, order: idx, from: cur, to: cur + 1,
                   delta: scoreProfile(q).total - base });
    });
    gains.sort(function (x, y) { return (y.delta - x.delta) || (x.order - y.order); });
    return gains;
  }

  var CRS = {
    ABILITIES: ABILITIES,
    EDU_LABELS: EDU_LABELS,
    scoreProfile: scoreProfile,
    languageMarginalGains: languageMarginalGains,
    fsw67: fsw67,
    agePoints: agePoints,
    firstLangPointsPerAbility: firstLangPointsPerAbility,
    secondLangPointsPerAbility: secondLangPointsPerAbility,
    lmiLengthPoints: lmiLengthPoints,
    lmiHighWageBonus: lmiHighWageBonus,
    languageConvert: languageConvert,
    LANG_THRESHOLDS: LANG_THRESHOLDS
  };

  global.CRS = CRS;
  if (typeof module !== "undefined" && module.exports) module.exports = CRS;
})(typeof window !== "undefined" ? window : globalThis);
