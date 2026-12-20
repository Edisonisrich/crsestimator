/* CRS calculator UI: form -> profile -> window.CRS.scoreProfile -> render.
   Everything runs in the browser; answers are never sent anywhere.
   The improvement moves and the cutoff comparison are computed live from
   the same validated engine (engine/crs.js) and the baked IRCC draw data
   (assets/draws.js) — no numbers are hard-coded in the UI. */
(function () {
  "use strict";

  var ABILITIES = ["reading", "writing", "listening", "speaking"];
  var EDU_ORDER = ["less_than_secondary", "secondary", "one_year", "two_year",
                   "bachelor", "two_or_more", "master_prof", "phd"];

  /* Raw-score -> CLB/NCLC conversion lives in the engine
     (CRS.languageConvert, engine/crs.js) so the UI and the conversion
     tests share one source: IELTS GT, CELPIP, PTE Core, TEF Canada
     (ancien score) and TCF Canada. */

  function el(id) { return document.getElementById(id); }
  function num(id, fallback) {
    var v = parseFloat(el(id).value);
    return isNaN(v) ? (fallback || 0) : v;
  }
  function intVal(id, fallback) { return Math.round(num(id, fallback)); }

  function firstLangClb() {
    var mode = el("f-fl-test").value;
    var out = {};
    ABILITIES.forEach(function (a) {
      out[a] = CRS.languageConvert(mode, a, num("f-fl-" + a, 0));
    });
    return out;
  }
  function clbFromSelects(prefix) {
    var out = {};
    ABILITIES.forEach(function (a) { out[a] = intVal(prefix + a, 0); });
    return out;
  }

  function readProfile() {
    var spouseCounts = el("f-status").value === "spouse";
    var flLang = el("f-fl-lang").value;
    var p = {
      age: intVal("f-age", 30),
      spouseCounts: spouseCounts,
      education: el("f-edu").value,
      firstLang: { lang: flLang, clb: firstLangClb() },
      secondLang: null,
      canExpYears: intVal("f-canexp", 0),
      hwMonths2x: intVal("f-hw2", 0),
      hwMonths1p5: intVal("f-hw15", 0),
      hwMonths1p3: intVal("f-hw13", 0),
      jobOfferTier: el("f-offer").value || null,
      foreignExpYears: intVal("f-foreign", 0),
      certQualification: el("f-cert").checked,
      spouse: null,
      siblingInCanada: el("f-sibling").checked,
      canadianCredential: el("f-cancred").value,
      pnp: el("f-pnp").checked
    };
    if (el("f-sl-enable").checked) {
      p.secondLang = { lang: flLang === "en" ? "fr" : "en", clb: clbFromSelects("f-sl-") };
    }
    if (spouseCounts) {
      p.spouse = {
        education: el("f-sp-edu").value,
        langClb: clbFromSelects("f-sp-"),
        canExpYears: intVal("f-sp-canexp", 0)
      };
    }
    return p;
  }

  function clone(p) { return JSON.parse(JSON.stringify(p)); }
  function setAll(clb, v) {
    var o = {}; ABILITIES.forEach(function (a) { o[a] = v; }); return o;
  }

  function improvementMoves(p, baseTotal) {
    var moves = [];
    function tryMove(label, mutate) {
      var q = clone(p); mutate(q);
      var delta = CRS.scoreProfile(q).total - baseTotal;
      if (delta > 0) moves.push({ label: label, delta: delta });
    }
    if (!p.pnp) tryMove("Get a provincial nomination (PNP)", function (q) { q.pnp = true; });
    var fl = p.firstLang.clb;
    if (ABILITIES.some(function (a) { return fl[a] < 9; }))
      tryMove("Raise your first language to CLB 9 in every ability", function (q) { q.firstLang.clb = setAll(fl, 9); });
    if (ABILITIES.some(function (a) { return fl[a] < 10; }))
      tryMove("Raise your first language to CLB 10 in every ability", function (q) { q.firstLang.clb = setAll(fl, 10); });
    var hasFrench7 = [p.firstLang, p.secondLang].some(function (e) {
      return e && e.lang === "fr" && ABILITIES.every(function (a) { return e.clb[a] >= 7; });
    });
    if (!hasFrench7) {
      if (p.firstLang.lang === "fr")
        tryMove("Raise your French to NCLC 7 in every ability", function (q) { q.firstLang.clb = setAll(q.firstLang.clb, 7); });
      else
        tryMove("Add French at NCLC 7+ in every ability", function (q) {
          q.secondLang = { lang: "fr", clb: setAll({}, 7) };
        });
    }
    if ((p.canExpYears || 0) < 5)
      tryMove("Add one more year of skilled work in Canada", function (q) { q.canExpYears = (q.canExpYears || 0) + 1; });
    if (p.jobOfferTier !== "2x")
      tryMove("Hold a job offer in a ≥2× median-wage occupation", function (q) { q.jobOfferTier = "2x"; });
    var eduIdx = EDU_ORDER.indexOf(p.education);
    if (eduIdx >= 0 && eduIdx < EDU_ORDER.length - 1)
      tryMove("Upgrade your education to the next level", function (q) { q.education = EDU_ORDER[eduIdx + 1]; });
    if (p.spouseCounts && p.spouse &&
        ABILITIES.some(function (a) { return p.spouse.langClb[a] < 9; }))
      tryMove("Raise your spouse's language to CLB 9 in every ability", function (q) { q.spouse.langClb = setAll(q.spouse.langClb, 9); });
    moves.sort(function (a, b) { return b.delta - a.delta; });
    return moves.slice(0, 4);
  }

  function fmt(n) { return n.toLocaleString("en-CA"); }

  function render() {
    var p = readProfile();
    var r = CRS.scoreProfile(p);
    el("score-total").innerHTML = fmt(r.total) + " <small>/ 1,270</small>";
    var chip = el("score-chip-num");
    if (chip) chip.textContent = fmt(r.total);

    var rows = [];
    function section(label, value) {
      rows.push("<tr class=\"section\"><td>" + label + "</td><td>" + fmt(value) + "</td></tr>");
    }
    function sub(label, value) {
      rows.push("<tr class=\"sub\"><td>" + label + "</td><td>" + fmt(value) + "</td></tr>");
    }
    section("A. Core / human capital", r.A.total);
    sub("Age", r.A.age);
    sub("Education", r.A.education);
    sub("First official language", r.A.firstLanguage);
    if (r.A.secondLanguage) sub("Second official language", r.A.secondLanguage);
    sub("Labour Market Integration", r.A.lmi);
    if (p.spouseCounts) {
      section("B. Spouse factors", r.B.total);
      sub("Spouse education", r.B.education);
      sub("Spouse language", r.B.language);
      sub("Spouse Canadian experience", r.B.canExp);
    }
    section("C. Skill transferability", r.C.total);
    sub("Education combinations", r.C.eduGroup);
    sub("Foreign work combinations", r.C.foreignGroup);
    if (r.C.cert) sub("Certificate of qualification", r.C.cert);
    section("D. Additional points", r.D.total);
    if (r.D.sibling) sub("Sibling in Canada", r.D.sibling);
    if (r.D.french) sub("French-language skills", r.D.french);
    if (r.D.canadianCredential) sub("Post-secondary education in Canada", r.D.canadianCredential);
    if (r.D.pnp) sub("Provincial nomination", r.D.pnp);
    el("breakdown-body").innerHTML = rows.join("");

    // FSW 67-point selection grid (a separate IRCC eligibility grid, not CRS).
    var f = CRS.fsw67(p, {
      arrangedEmployment: el("f-fsw-offer").checked,
      principalStudyCanada: el("f-fsw-study").checked,
      spouseStudyCanada: el("f-fsw-sp-study").checked,
      relativeInCanada: el("f-fsw-relative").checked
    });
    el("fsw-total").innerHTML = fmt(f.total) + " <small>/ 100</small>";
    var frows = [];
    function fsub(label, value) {
      frows.push("<tr class=\"sub\"><td>" + label + "</td><td>" + fmt(value) + "</td></tr>");
    }
    fsub("Language (first " + fmt(f.languageFirst) + " + second " + fmt(f.languageSecond) + ")", f.language);
    fsub("Education", f.education);
    fsub("Skilled work experience (" + fmt(f.workYears) + " yrs, Canada + abroad)", f.experience);
    fsub("Age", f.age);
    fsub("Arranged employment", f.arranged);
    fsub("Adaptability", f.adaptability);
    el("fsw-body").innerHTML = frows.join("");
    el("fsw-verdict").innerHTML = f.firstLangBelow7
      ? "<strong>Below the FSW minimum:</strong> the Federal Skilled Worker Program requires at least CLB/NCLC 7 in every first-language ability, whatever the total."
      : f.pass
        ? "<strong>Meets the 67-point pass mark</strong> on the answers given — you may qualify for the Federal Skilled Worker Program (other minimum requirements still apply)."
        : "<strong>" + fmt(67 - f.total) + " points short</strong> of the 67-point pass mark on the answers given.";

    // Comparison with the latest real cutoffs (baked IRCC draw data).
    var cmp = [];
    if (window.CRS_DRAWS) {
      var want = ["Canadian Experience Class", "French-Language proficiency",
                  "Provincial Nominee Program", "Healthcare and Social Services Occupations"];
      var byCat = {};
      window.CRS_DRAWS.latestByCategory.forEach(function (d) { byCat[d.category] = d; });
      want.forEach(function (cat) {
        var d = byCat[cat];
        if (!d) return;
        var diff = r.total - d.crs;
        cmp.push("<div class=\"move\"><span>" + cat + " — draw #" + d.number +
                 " (" + d.dateFull + "), cutoff " + fmt(d.crs) + "</span><b class=\"" +
                 (diff >= 0 ? "diff-up" : "diff-down") + "\">" +
                 (diff >= 0 ? "+" : "−") + fmt(Math.abs(diff)) + "</b></div>");
      });
      var latest = window.CRS_DRAWS.latestDraw;
      el("draw-note").innerHTML = "Latest round overall: #" + latest.number + " (" +
        latest.dateFull + ") — " + latest.name + ", cutoff " + fmt(latest.crs) +
        ". Full history on the <a href=\"express-entry-draws/\">draw tracker</a>.";
    }
    el("compare-list").innerHTML = cmp.length ? cmp.join("") :
      "<p class=\"small\">Draw comparison unavailable.</p>";

    var moves = improvementMoves(p, r.total);
    el("moves-list").innerHTML = moves.length ? moves.map(function (m) {
      return "<div class=\"move\"><span>" + m.label + "</span><b>+" + fmt(m.delta) + "</b></div>";
    }).join("") : "<p class=\"small\">No single change improves this profile further — it is at or near the practical maximum for its factor combination.</p>";

    // Per-skill marginal gains: +1 CLB/NCLC level in one first-language
    // ability at a time, ranked high -> low (engine-computed, includes
    // transferability knock-on effects).
    var levelWord = p.firstLang.lang === "fr" ? "NCLC" : "CLB";
    var gains = CRS.languageMarginalGains(p);
    el("marginal-list").innerHTML = gains.length ? gains.map(function (g) {
      var name = g.ability.charAt(0).toUpperCase() + g.ability.slice(1);
      return "<div class=\"move\"><span>" + name + " " + levelWord + " " + g.from +
             " → " + g.to + "</span><b>+" + fmt(g.delta) + "</b></div>";
    }).join("") : "<p class=\"small\">Every first-language ability is already at " + levelWord + " 10 — no single-level language gain remains.</p>";

    try {
      var french7 = [p.firstLang, p.secondLang].some(function (e) {
        return e && e.lang === "fr" && ABILITIES.every(function (a) { return e.clb[a] >= 7; });
      });
      localStorage.setItem("crsestimator-last-score",
        JSON.stringify({
          score: r.total, ts: Date.now(),
          canExpYears: p.canExpYears || 0,
          foreignExpYears: p.foreignExpYears || 0,
          pnp: !!p.pnp,
          certQualification: !!p.certQualification,
          french7: french7
        }));
    } catch (e) {}
    return p;
  }

  /* ---- form behaviour -------------------------------------------------- */
  /* Per-mode input ranges and sensible defaults (a CLB/NCLC 7-ish profile),
     keyed by ability where the test's scales differ per ability. */
  var TEST_CFG = {
    ielts:  { step: 0.5, max: { reading: 9, writing: 9, listening: 9, speaking: 9 },
              def: { reading: 7, writing: 7, listening: 7, speaking: 7 } },
    celpip: { step: 1, max: { reading: 12, writing: 12, listening: 12, speaking: 12 },
              def: { reading: 8, writing: 8, listening: 8, speaking: 8 } },
    pte:    { step: 1, max: { reading: 90, writing: 90, listening: 90, speaking: 90 },
              def: { reading: 60, writing: 69, listening: 60, speaking: 68 } },
    tef:    { step: 1, max: { reading: 300, writing: 450, listening: 360, speaking: 450 },
              def: { reading: 207, writing: 310, listening: 249, speaking: 310 } },
    tcf:    { step: 1, max: { reading: 699, writing: 20, listening: 699, speaking: 20 },
              def: { reading: 453, writing: 10, listening: 458, speaking: 10 } },
    clb:    { step: 1, max: { reading: 10, writing: 10, listening: 10, speaking: 10 },
              def: { reading: 8, writing: 8, listening: 8, speaking: 8 } }
  };
  var TEST_HINTS = {
    ielts: "Enter your IELTS General Training band scores; we convert them to CLB using IRCC's table.",
    celpip: "Enter your CELPIP-General levels; they map directly to CLB.",
    pte: "Enter your PTE Core scores (10–90 per ability); we convert them to CLB using IRCC's table.",
    tef: "Enter your TEF Canada scores from the “Équivalence ancien score” column only (reading /300, listening /360, writing and speaking /450) — IRCC does not read the score out of 699. We convert them to NCLC.",
    tcf: "Enter your TCF Canada scores (reading and listening /699, writing and speaking /20); we convert them to NCLC using IRCC's table.",
    clb: "Enter your CLB / NCLC level (0–10) for each ability."
  };
  var prevMode = null;
  function syncConditional() {
    var spouse = el("f-status").value === "spouse";
    el("spouse-fields").style.display = spouse ? "" : "none";
    el("sl-fields").style.display = el("f-sl-enable").checked ? "" : "none";
    var fr = el("f-fl-lang").value === "fr";
    var testSel = el("f-fl-test");
    var valid = fr ? ["tef", "tcf", "clb"] : ["ielts", "celpip", "pte", "clb"];
    for (var i = 0; i < testSel.options.length; i++)
      testSel.options[i].disabled = valid.indexOf(testSel.options[i].value) < 0;
    var forced = valid.indexOf(testSel.value) < 0;
    if (forced) testSel.value = fr ? "tef" : "ielts";
    var mode = testSel.value;
    var cfg = TEST_CFG[mode] || TEST_CFG.clb;
    var switched = forced || (prevMode !== null && prevMode !== mode);
    ABILITIES.forEach(function (a) {
      var input = el("f-fl-" + a);
      input.min = 0; input.max = cfg.max[a]; input.step = cfg.step;
      if (switched) input.value = cfg.def[a];
    });
    prevMode = mode;
    el("fl-test-hint").textContent = TEST_HINTS[mode] || TEST_HINTS.clb;
    el("sl-lang-label").textContent = fr ? "English" : "French";
  }

  var FIELD_IDS = ["f-status", "f-age", "f-edu", "f-fl-lang", "f-fl-test",
    "f-fl-reading", "f-fl-writing", "f-fl-listening", "f-fl-speaking",
    "f-sl-enable", "f-sl-reading", "f-sl-writing", "f-sl-listening", "f-sl-speaking",
    "f-canexp", "f-hw2", "f-hw15", "f-hw13", "f-offer", "f-foreign",
    "f-cert", "f-sibling", "f-cancred", "f-pnp",
    "f-sp-edu", "f-sp-reading", "f-sp-writing", "f-sp-listening", "f-sp-speaking", "f-sp-canexp",
    "f-fsw-offer", "f-fsw-study", "f-fsw-sp-study", "f-fsw-relative"];

  function applyQuery() {
    var q = new URLSearchParams(location.search);
    FIELD_IDS.forEach(function (id) {
      if (!q.has(id)) return;
      var input = el(id);
      if (input.type === "checkbox") input.checked = q.get(id) === "1";
      else input.value = q.get(id);
    });
  }
  function copyLink() {
    var q = new URLSearchParams();
    FIELD_IDS.forEach(function (id) {
      var input = el(id);
      q.set(id, input.type === "checkbox" ? (input.checked ? "1" : "0") : input.value);
    });
    var url = location.origin + location.pathname + "?" + q.toString();
    function done() {
      var b = el("copy-link-btn");
      b.textContent = "Link copied";
      setTimeout(function () { b.textContent = "Copy a link to this result"; }, 2000);
    }
    if (navigator.clipboard && navigator.clipboard.writeText)
      navigator.clipboard.writeText(url).then(done, function () { window.prompt("Copy this link:", url); });
    else window.prompt("Copy this link:", url);
  }

  document.addEventListener("DOMContentLoaded", function () {
    applyQuery();
    syncConditional();
    render();
    document.querySelectorAll("input, select").forEach(function (input) {
      input.addEventListener("input", function () { syncConditional(); render(); });
      input.addEventListener("change", function () { syncConditional(); render(); });
    });
    el("copy-link-btn").addEventListener("click", copyLink);
  });
})();
