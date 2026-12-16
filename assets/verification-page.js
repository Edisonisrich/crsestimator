/*
 * Verification page renderer.
 *
 * Runs the site's real scoring engine (window.CRS, engine/crs.js) in the
 * visitor's browser against every baked case in window.CRS_VERIFICATION
 * (generated from tests/cases.js by tools/build_verification.js) and
 * compares the live output with the published expected figures. Nothing
 * here is pre-computed on the page: if the engine changed, this page
 * would show the failure.
 */
(function () {
  "use strict";

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function fmt(obj) {
    return "A " + obj.A + " · B " + obj.B + " · C " + obj.C + " · D " + obj.D + " · Total " + obj.total;
  }

  var data = window.CRS_VERIFICATION;
  var metaEl = document.getElementById("verif-meta");
  var summaryEl = document.getElementById("verif-summary");
  var bodyEl = document.getElementById("verif-body");
  if (!data || !window.CRS || !bodyEl) {
    if (summaryEl) summaryEl.textContent = "Verification data or the scoring engine failed to load, so the live check could not run.";
    return;
  }

  if (metaEl) {
    metaEl.textContent = "Cases baked " + data.bakedAt + " from the site's test suite · Grid: " +
      data.grid + " · Criteria last verified: " + data.criteriaVerified + ".";
  }

  var matched = 0, publishedMatchedFigures = 0, publishedFigures = 0;
  var rows = data.cases.map(function (c) {
    var r = window.CRS.scoreProfile(c.profile);
    var got = { A: r.A.total, B: r.B.total, C: r.C.total, D: r.D.total, total: r.total };
    var ok = ["A", "B", "C", "D", "total"].every(function (k) { return got[k] === c.expected[k]; });
    if (ok) matched++;

    // Figures as originally published (differs from expected only for the
    // documented source-error case, whose published subtotal is impossible
    // from its narrated inputs).
    var published = c.published || c.expected;
    ["A", "B", "C", "D", "total"].forEach(function (k) {
      publishedFigures++;
      if (got[k] === published[k]) publishedMatchedFigures++;
    });

    var result = ok
      ? '<span class="sys-badge sys-new">Match</span>'
      : '<span class="sys-badge sys-old">Mismatch</span>';
    if (c.published) {
      result += '<br><span class="small">Published figures differ — see the IG-634 note below.</span>';
    }
    return "<tr><td><strong>" + esc(c.id) + "</strong><br><span class=\"small\">" + esc(c.source) + "</span></td>" +
      "<td>" + esc(c.summary) + "</td>" +
      "<td>" + esc(fmt(c.expected)) + (c.published ? "<br><span class=\"small\">Published: " + esc(fmt(c.published)) + "</span>" : "") + "</td>" +
      "<td>" + esc(fmt(got)) + "</td>" +
      "<td>" + result + "</td></tr>";
  });
  bodyEl.innerHTML = rows.join("");

  if (summaryEl) {
    summaryEl.textContent = "Live result in your browser: " + matched + " of " + data.cases.length +
      " cases reproduce the validated expected figures on every section subtotal and the total; " +
      publishedMatchedFigures + " of " + publishedFigures + " originally published figures match " +
      "(the 2 non-matching figures are the documented IG-634 source error, explained below).";
  }
})();
