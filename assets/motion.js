/* Motion polish layer (2026-12-23): reveal-on-scroll, number count-ups,
   pool-bar grow-in and a subtle score pulse — vanilla CSS/JS equivalents
   of the React Bits / Aceternity-style micro-interactions, adapted for a
   static site. Purely decorative: it never touches the scoring engine,
   form state or any rendered figure's final value, and it disables
   itself entirely when the visitor prefers reduced motion. If this
   script fails or is blocked, every element stays fully visible —
   the hidden pre-reveal state is only ever applied by this script. */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduceMotion) return;

  var root = document.documentElement;
  root.classList.add("motion");

  function fmt(n) { return Math.round(n).toLocaleString("en-CA"); }
  function easeOut(t) { return 1 - Math.pow(1 - t, 3); }

  /* Tween an element's leading number from `from` to `to`, preserving
     any suffix markup (e.g. the "<small>/ 1,270</small>" on score totals)
     exactly as the page's own renderer produced it. */
  function tweenNumber(el, from, to, duration, suffixHTML) {
    if (!el || from === to) return null;
    var start = null;
    var cancelled = false;
    function frame(ts) {
      if (cancelled) return;
      if (start === null) start = ts;
      var t = Math.min((ts - start) / duration, 1);
      var v = from + (to - from) * easeOut(t);
      el.innerHTML = fmt(v) + (suffixHTML ? " " + suffixHTML : "");
      if (t < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    return function cancel() { cancelled = true; };
  }

  document.addEventListener("DOMContentLoaded", function () {
    if (root.getAttribute("data-motion-init")) return;
    root.setAttribute("data-motion-init", "1");

    /* ---- calculator score: one count-up on first appearance -------- */
    /* calculator.js renders before this handler (script order), so the
       final totals are already in the DOM; we re-play them as a tween.
       aria-live is paused during the tween so screen readers hear only
       the settled value, and any user input cancels the tween at once
       (the calculator's own render then owns the element again). */
    var pulseArmed = false;
    ["score-total", "fsw-total"].forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      var m = el.textContent.replace(/,/g, "").match(/^\s*(\d+)/);
      if (!m) return;
      var target = parseInt(m[1], 10);
      var small = el.querySelector("small");
      var suffix = small ? small.outerHTML : "";
      var live = el.getAttribute("aria-live");
      if (live) el.setAttribute("aria-live", "off");
      var cancel = tweenNumber(el, 0, target, 750, suffix);
      function stop() {
        if (cancel) cancel();
        if (live) el.setAttribute("aria-live", live);
        pulseArmed = true;
      }
      if (cancel) {
        setTimeout(stop, 800);
        document.addEventListener("input", stop, { once: true });
        document.addEventListener("change", stop, { once: true });
      } else if (live) {
        el.setAttribute("aria-live", live);
        pulseArmed = true;
      }
    });

    /* ---- score pulse on later recalculations ----------------------- */
    var scoreEl = document.getElementById("score-total");
    if (scoreEl && "MutationObserver" in window) {
      var lastPulse = 0;
      new MutationObserver(function () {
        if (!pulseArmed) return;
        var now = Date.now();
        if (now - lastPulse < 400) return;
        lastPulse = now;
        scoreEl.classList.remove("score-pulse");
        /* restart the animation even if the class was still present */
        void scoreEl.offsetWidth;
        scoreEl.classList.add("score-pulse");
        setTimeout(function () { scoreEl.classList.remove("score-pulse"); }, 320);
      }).observe(scoreEl, { childList: true, characterData: true, subtree: true });
    }

    /* ---- reveal on scroll ------------------------------------------ */
    var revealEls = Array.prototype.slice.call(document.querySelectorAll(
      ".hero, .page-head, .card, fieldset, .disclaimer, .cat-card"));
    /* Pool bars: hold at 0 until their section is seen, then let the
       existing CSS width transition grow them (bars only — the printed
       counts beside them are never altered). */
    var fills = Array.prototype.slice.call(
      document.querySelectorAll(".poolbar .fill"));
    fills.forEach(function (f) {
      f.setAttribute("data-w", f.style.width || "0%");
      f.style.width = "0%";
    });

    function countUpCut(card) {
      var cut = card.querySelector(".cut");
      if (!cut || cut.getAttribute("data-counted")) return;
      var m = cut.textContent.replace(/,/g, "").match(/^\s*(\d+)\s*$/);
      if (!m) return;
      cut.setAttribute("data-counted", "1");
      tweenNumber(cut, 0, parseInt(m[1], 10), 650, "");
    }

    if (!("IntersectionObserver" in window)) {
      revealEls.forEach(function (el) { el.classList.add("inview"); countUpCut(el); });
      fills.forEach(function (f) { f.style.width = f.getAttribute("data-w"); });
      return;
    }

    var batch = 0;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        el.style.transitionDelay = Math.min(batch++ * 55, 220) + "ms";
        el.classList.add("inview");
        countUpCut(el);
        io.unobserve(el);
      });
      batch = 0;
    }, { threshold: 0.08, rootMargin: "0px 0px -4% 0px" });
    revealEls.forEach(function (el) { el.classList.add("reveal"); io.observe(el); });

    var pool = document.getElementById("pool-bars");
    if (pool && fills.length) {
      var pio = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          fills.forEach(function (f) { f.style.width = f.getAttribute("data-w"); });
          pio.disconnect();
        });
      }, { threshold: 0.15 });
      pio.observe(pool);
    }

    /* Failsafe: never leave an on-screen element hidden. */
    setTimeout(function () {
      revealEls.forEach(function (el) {
        if (el.classList.contains("inview")) return;
        var r = el.getBoundingClientRect();
        if (r.top < window.innerHeight && r.bottom > 0) {
          el.style.transitionDelay = "0ms";
          el.classList.add("inview");
          countUpCut(el);
        }
      });
    }, 1600);
  });
})();
