/* Australia dual-system calculator page (Phase 2, step 2 — staging).
 * Reads the form, scores the profile with window.AU_POINTS.scoreBoth and
 * renders both totals plus a per-part difference table. Removed items are
 * shown explicitly so the diff always reconciles with the two totals. */
"use strict";

(function () {
  var ROWS = [
    ["age", "Age"],
    ["english", "English language"],
    ["employment", "Skilled employment"],
    ["education", "Education (new test: includes priority skills, highest item only)"],
    ["specialistEducation", "Specialist education — removed in the new test"],
    ["australianStudy", "Australian study"],
    ["regionalStudy", "Regional study"],
    ["communityLanguage", "Community language (CCL)"],
    ["professionalYear", "Professional Year — removed in the new test"],
    ["partner", "Partner factors"],
    ["nomination", "State nomination"],
  ];

  function num(id) {
    var v = parseInt(document.getElementById(id).value, 10);
    return isNaN(v) ? 0 : v;
  }
  function val(id) { return document.getElementById(id).value; }
  function checked(id) { return document.getElementById(id).checked; }

  function profile() {
    return {
      age: num("f-age"),
      english: val("f-english"),
      visa: val("f-visa"),
      education: val("f-education"),
      prioritySkills: checked("f-priority"),
      specialistEducation: checked("f-specialist"),
      australianStudy: checked("f-austudy"),
      regionalStudy: checked("f-regional"),
      communityLanguage: checked("f-ccl"),
      professionalYear: checked("f-py"),
      overseasExpYears: num("f-overseas"),
      australianExpYears: num("f-australian"),
      employmentMonths: num("f-months"),
      employmentSkillLevel: parseInt(val("f-skill"), 10) || 0,
      partnerStatus: val("f-pstatus"),
      partnerDegree: val("f-pdegree"),
      partnerEnglish: val("f-penglish"),
      partnerSkilled: val("f-pstatus") === "skilled",
      stateGroup: parseInt(val("f-group"), 10) || 0,
    };
  }

  function fmt(n) { return n.toLocaleString("en-AU"); }
  function fmtDiff(n) { return (n > 0 ? "▲ +" : n < 0 ? "▼ " : "") + fmt(n); }

  function render() {
    var both = window.AU_POINTS.scoreBoth(profile());
    var body = document.getElementById("au-body");
    body.innerHTML = "";
    ROWS.forEach(function (row) {
      var key = row[0];
      var cur = both.current[key] || 0;
      var hasNew = Object.prototype.hasOwnProperty.call(both.new, key);
      var nw = hasNew ? both.new[key] || 0 : 0;
      var tr = document.createElement("tr");
      var diff = nw - cur;
      var diffClass = diff > 0 ? "diff-up" : diff < 0 ? "diff-down" : "";
      tr.innerHTML =
        "<td></td><td>" + fmt(cur) + "</td><td>" +
        (hasNew ? fmt(nw) : "removed") +
        '</td><td class="' + diffClass + '">' + fmtDiff(diff) + "</td>";
      tr.children[0].textContent = row[1];
      body.appendChild(tr);
    });
    document.getElementById("au-total-current").textContent = fmt(both.current.total);
    document.getElementById("au-total-new").textContent = fmt(both.new.total);
    var td = both.new.total - both.current.total;
    var el = document.getElementById("au-total-diff");
    el.textContent = fmtDiff(td);
    el.className = td > 0 ? "diff-up" : td < 0 ? "diff-down" : "";
  }

  var form = document.getElementById("au-form");
  form.addEventListener("input", render);
  form.addEventListener("change", render);
  render();
})();
