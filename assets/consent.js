/* Consent: analytics + ads load ONLY after the visitor accepts.
   Fleet pattern (mirrors citationgen): stored choice with expiry, GPC
   honored, legal pages (/privacy/, /about/) never load ads or analytics.

   LAUNCH STATE: no ad network is connected and GA4 is not configured yet.
   - GA4_ID is a TODO constant: leave it "" until the property exists.
   - AD_NETWORK_SRC is a TODO constant: leave it "" until an ad network is
     approved for this domain. While it is "", .ad-slot placeholders stay
     hidden and nothing ad-related is requested. When it is set, granted
     consent injects the script once and marks the slots as configured.
   Nothing in this file contacts a third party while both constants are "". */
(function () {
  "use strict";
  var KEY = "crsestimator-consent-v1";
  var MAX_AGE_MS = 180 * 24 * 60 * 60 * 1000;
  var GA4_ID = ""; // TODO(launch): GA4 measurement ID for crsestimator.com
  var AD_NETWORK_SRC = ""; // TODO(launch): approved ad network script URL
  var LEGAL = /^\/(privacy|about)(\/|$)/.test(location.pathname);
  var loaded = { ga: false, ads: false };

  function stored() {
    try {
      var p = JSON.parse(localStorage.getItem(KEY) || "null");
      if (!p || (p.choice !== "granted" && p.choice !== "denied")) return null;
      if (typeof p.ts !== "number" || Date.now() - p.ts > MAX_AGE_MS) return null;
      return p.choice;
    } catch (e) { return null; }
  }
  function save(choice) {
    try { localStorage.setItem(KEY, JSON.stringify({ choice: choice, ts: Date.now(), v: 1 })); } catch (e) {}
  }
  function gpc() { return navigator.globalPrivacyControl === true; }

  function loadGA() {
    if (loaded.ga || !GA4_ID) return;
    loaded.ga = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    window.gtag("consent", "default", {
      ad_storage: "denied", ad_user_data: "denied",
      ad_personalization: "denied", analytics_storage: "denied"
    });
    window.gtag("consent", "update", { analytics_storage: "granted" });
    window.gtag("js", new Date());
    window.gtag("config", GA4_ID, { anonymize_ip: true });
    var s = document.createElement("script");
    s.async = true;
    s.src = "https://www.googletagmanager.com/gtag/js?id=" + GA4_ID;
    s.setAttribute("data-crse-analytics", "1");
    document.head.appendChild(s);
  }

  function loadAds() {
    if (loaded.ads || LEGAL || !AD_NETWORK_SRC) return;
    loaded.ads = true;
    var s = document.createElement("script");
    s.async = true;
    s.src = AD_NETWORK_SRC;
    s.setAttribute("data-crse-ad-script", "1");
    document.body.appendChild(s);
    var slots = document.querySelectorAll(".ad-slot");
    for (var i = 0; i < slots.length; i++) slots[i].classList.add("configured");
  }

  function grant() { save("granted"); loadGA(); loadAds(); }

  var banner = null;
  function closeBanner() { if (banner) { banner.remove(); banner = null; } }
  function showBanner(force) {
    if (banner) return;
    if (!force && stored()) return;
    banner = document.createElement("div");
    banner.className = "consent-bar";
    banner.setAttribute("role", "region");
    banner.setAttribute("aria-label", "Cookie consent");
    banner.innerHTML =
      "<p>We use cookies for analytics and, where shown, non-personalized ads. " +
      "Nothing is loaded until you accept. The calculator itself needs no cookies and " +
      "your answers never leave your browser. <a href=\"/privacy/\">Privacy Policy</a></p>" +
      "<div class=\"consent-actions\">" +
      "<button type=\"button\" id=\"crse-consent-reject\">Reject</button>" +
      "<button type=\"button\" id=\"crse-consent-accept\">Accept</button></div>";
    document.body.appendChild(banner);
    banner.querySelector("#crse-consent-accept").addEventListener("click", function () { grant(); closeBanner(); });
    banner.querySelector("#crse-consent-reject").addEventListener("click", function () { save("denied"); closeBanner(); });
  }

  document.addEventListener("click", function (e) {
    if (e.target.closest && e.target.closest("[data-cookie-settings]")) showBanner(true);
  });

  if (gpc()) { save("denied"); return; }
  var choice = stored();
  if (choice === "granted") { loadGA(); loadAds(); }
  else if (!choice) { showBanner(false); }
})();
