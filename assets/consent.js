/* Consent: analytics + ads load ONLY after the visitor accepts.
   Fleet pattern (mirrors citationgen): stored choice with expiry, GPC
   honored, legal pages (/privacy/, /about/) never load ads or analytics.

   LAUNCH STATE: GA4 (property 570027964) and the Adsterra Social Bar
   (website 6282909, placement 32878760) are both wired. Both load ONLY
   after the visitor grants consent; legal pages load neither.
   - GA4_ID holds the GA4 measurement ID for crsestimator.com.
   - AD_NETWORK_SRC holds the approved Adsterra Social Bar script URL.
   - WA_TOKEN is a TODO constant: leave it "" until the Cloudflare Web
     Analytics site exists for this domain. While it is "", loadWA() is
     a no-op; once set, granted consent loads the WA beacon (never on
     legal pages), mirroring the citationgen fleet pattern.
     Granted consent injects the script once (never on legal pages) and
     marks the .ad-slot placeholders as configured. Nothing in this file
     contacts a third party before consent is granted. */
(function () {
  "use strict";
  var KEY = "crsestimator-consent-v1";
  var MAX_AGE_MS = 180 * 24 * 60 * 60 * 1000;
  var GA4_ID = "G-WPZV3GFZV5"; // GA4 measurement ID for crsestimator.com (property 570027964)
  var AD_NETWORK_SRC = "https://bauval.org/14/cde811f4ad22efe8fe6cb3f4ff560302"; // Adsterra Social Bar (website 6282909, placement 32878760)
  var WA_TOKEN = ""; // TODO(launch): Cloudflare Web Analytics token for crsestimator.com
  var LEGAL = /^\/(privacy|about)(\/|$)/.test(location.pathname);
  var loaded = { ga: false, ads: false, wa: false };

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
    if (loaded.ga || LEGAL || !GA4_ID) return;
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

  /* Cloudflare Web Analytics: cookieless page views behind the same
     consent gate as GA4; legal pages stay beacon-free like the ads.
     No-op while WA_TOKEN is "" (WA site not created yet). */
  function loadWA() {
    if (loaded.wa || LEGAL || !WA_TOKEN) return;
    loaded.wa = true;
    var s = document.createElement("script");
    s.defer = true;
    s.src = "https://static.cloudflareinsights.com/beacon.min.js";
    s.setAttribute("data-cf-beacon", JSON.stringify({ token: WA_TOKEN }));
    s.setAttribute("data-crse-wa", "1");
    document.head.appendChild(s);
  }

  function loadAds() {
    if (loaded.ads || LEGAL || !AD_NETWORK_SRC) return;
    loaded.ads = true;
    var s = document.createElement("script");
    s.async = true;
    s.src = AD_NETWORK_SRC;
    s.setAttribute("data-cfasync", "false");
    s.setAttribute("data-crse-ad-script", "1");
    document.body.appendChild(s);
    var slots = document.querySelectorAll(".ad-slot");
    for (var i = 0; i < slots.length; i++) slots[i].classList.add("configured");
  }

  function grant() { save("granted"); loadGA(); loadWA(); loadAds(); }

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
  if (choice === "granted") { loadGA(); loadWA(); loadAds(); }
  else if (!choice) { showBanner(false); }
})();
