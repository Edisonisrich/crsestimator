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

  /* IELTS General Training -> CLB thresholds (minimum band score per CLB
     level), per IRCC's published language-test equivalence table. */
  var IELTS = {
    reading:   { 10: 8.0, 9: 7.0, 8: 6.5, 7: 6.0, 6: 5.0, 5: 4.0, 4: 3.5 },
    writing:   { 10: 7.5, 9: 7.0, 8: 6.5, 7: 6.0, 6: 5.5, 5: 5.0, 4: 4.0 },
    listening: { 10: 8.5, 9: 8.0, 8: 7.5, 7: 6.0, 6: 5.5, 5: 5.0, 4: 4.5 },
    speaking:  { 10: 7.5, 9: 7.0, 8: 6.5, 7: 6.0, 6: 5.5, 5: 5.0, 4: 4.0 }
  };
  function ieltsToClb(ability, score) {
    var t = IELTS[ability];
    for (var clb = 10; clb >= 4; clb--) if (score >= t[clb]) return clb;
    return 3;
  }
  function celpipToClb(score) { return score >= 10 ? 10 : Math.max(0, Math.floor(score)); }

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
      var raw = num("f-fl-" + a, 0);
      if (mode === "ielts") out[a] = ieltsToClb(a, raw);
      else if (mode === "celpip") out[a] = celpipToClb(raw);
      else out[a] = Math.max(0, Math.min(10, Math.round(raw)));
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
  function syncConditional() {
    var spouse = el("f-status").value === "spouse";
    el("spouse-fields").style.display = spouse ? "" : "none";
    el("sl-fields").style.display = el("f-sl-enable").checked ? "" : "none";
    var fr = el("f-fl-lang").value === "fr";
    var testSel = el("f-fl-test");
    if (fr && testSel.value !== "clb") testSel.value = "clb";
    testSel.disabled = fr;
    var mode = testSel.value;
    var cfg = mode === "ielts" ? { min: 0, max: 9, step: 0.5, def: 7 }
            : mode === "celpip" ? { min: 0, max: 12, step: 1, def: 8 }
            : { min: 0, max: 10, step: 1, def: 8 };
    ABILITIES.forEach(function (a) {
      var input = el("f-fl-" + a);
      input.min = cfg.min; input.max = cfg.max; input.step = cfg.step;
    });
    el("fl-test-hint").textContent = fr
      ? "Enter your NCLC level for each ability. TEF/TCF scores convert to NCLC using IRCC's table — see the guide."
      : mode === "ielts" ? "Enter your IELTS General Training band scores; we convert them to CLB."
      : mode === "celpip" ? "Enter your CELPIP-General levels; they map directly to CLB."
      : "Enter your CLB level (0–10) for each ability.";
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
