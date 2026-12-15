/* Consent: GA4 + Cloudflare Web Analytics + Adsterra Social Bar.
   Regional model (fleet spec 2026-12-16, mirrors AnalogueClock): a
   stored, unexpired choice always wins; rejection and Global Privacy
   Control block everything (GPC blocks only the default paths — a
   stored grant still wins). With no stored choice, the region from
   /api/ad-region (Cloudflare edge country) decides: US/CA/JP/SG/HK/AU/NZ
   load everything by default (opt-out), the EEA + UK load only the
   Social Bar by default (analytics stay consent-gated), and every other
   or unknown region is opt-in. Legal pages (/privacy/, /about/) never
   load ads or analytics. Rejecting after a default load reloads the
   page, because loaded scripts cannot be unloaded.

   LAUNCH STATE: GA4 (property 570027964, measurement ID below) and the
   Adsterra Social Bar (website 6282909, placement 32878760) are wired.
   - WA_TOKEN is a TODO constant: leave it "" until the Cloudflare Web
     Analytics site exists for this domain. While it is "", loadWA() is
     a no-op; once set, the WA beacon follows the same regional rules
     (never on legal pages). */
(function () {
  "use strict";
  var KEY = "crsestimator-consent-v2";
  var MAX_AGE_MS = 180 * 24 * 60 * 60 * 1000;
  var GA4_ID = "G-WPZV3GFZV5";
  var AD_NETWORK_SRC = "https://bauval.org/14/cde811f4ad22efe8fe6cb3f4ff560302";
  var WA_TOKEN = ""; // TODO(launch): Cloudflare Web Analytics token for crsestimator.com
  var OPT_OUT = ["US", "CA", "JP", "SG", "HK", "AU", "NZ"];
  var EU_ADS_DEFAULT = ["AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE", "IS", "LI", "NO", "GB"];
  var LEGAL = /^\/(privacy|about)(\/|$)/.test(location.pathname);
  var loaded = { ga: false, ads: false, wa: false };

  function stored() {
    try {
      var p = JSON.parse(localStorage.getItem(KEY) || "null");
      if (!p || (p.choice !== "granted" && p.choice !== "denied")) return null;
      if (typeof p.ts !== "number" || Date.now() - p.ts > MAX_AGE_MS) return null;
      if (typeof p.expiresAt === "number" && Date.now() > p.expiresAt) return null;
      return p.choice;
    } catch (e) { return null; }
  }
  function save(choice) {
    try {
      var now = Date.now();
      localStorage.setItem(KEY, JSON.stringify({ choice: choice, ts: now, expiresAt: now + MAX_AGE_MS, v: 2 }));
    } catch (e) {}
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

  /* Cloudflare Web Analytics: cookieless page views behind exactly the
     same regional consent rules as GA4; legal pages stay beacon-free.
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

  function grant() {
    save("granted");
    loadGA();
    loadWA();
    loadAds();
  }

  var banner = null;
  var bannerMode = "optIn";
  var BANNER_TEXT = {
    optIn: "We use cookies for analytics and, where shown, non-personalized ads. Nothing is loaded until you accept. The calculator itself needs no cookies and your answers never leave your browser.",
    optOut: "Analytics and non-personalized ads are on by default in your region. You can reject them at any time. The calculator itself needs no cookies and your answers never leave your browser.",
    adsDefault: "The non-personalized ad bar is on by default in your region; analytics stay off unless you accept. The calculator itself needs no cookies and your answers never leave your browser."
  };
  function closeBanner() { if (banner) { banner.remove(); banner = null; } }
  function showBanner(force, mode) {
    if (banner) return;
    if (!force && stored()) return;
    if (mode) bannerMode = mode;
    banner = document.createElement("div");
    banner.className = "consent-bar";
    banner.setAttribute("role", "region");
    banner.setAttribute("aria-label", "Cookie consent");
    banner.innerHTML =
      "<p>" + BANNER_TEXT[bannerMode] + " <a href=\"/privacy/\">Privacy Policy</a></p>" +
      "<div class=\"consent-actions\">" +
      "<button type=\"button\" id=\"crse-consent-reject\">Reject</button>" +
      "<button type=\"button\" id=\"crse-consent-accept\">Accept</button></div>";
    document.body.appendChild(banner);
    banner.querySelector("#crse-consent-accept").addEventListener("click", function () { grant(); closeBanner(); });
    banner.querySelector("#crse-consent-reject").addEventListener("click", function () {
      save("denied");
      closeBanner();
      if (loaded.ga || loaded.ads || loaded.wa) location.reload();
    });
  }

  document.addEventListener("click", function (e) {
    if (e.target.closest && e.target.closest("[data-cookie-settings]")) {
      try { localStorage.removeItem(KEY); } catch (err) {}
      showBanner(true);
    }
  });

  var choice = stored();
  if (choice === "granted") { loadGA(); loadWA(); loadAds(); return; }
  if (choice === "denied") { return; }
  if (gpc()) { return; }
  if (LEGAL) { showBanner(false, "optIn"); return; }
  fetch("/api/ad-region", { credentials: "omit" })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (d) {
      var country = d && (d.region || d.geo_country || d.country);
      if (country && OPT_OUT.indexOf(country) >= 0) {
        loadGA();
        loadWA();
        loadAds();
        showBanner(false, "optOut");
      } else if (country && EU_ADS_DEFAULT.indexOf(country) >= 0) {
        loadAds();
        showBanner(false, "adsDefault");
      } else {
        showBanner(false, "optIn");
      }
    })
    .catch(function () { showBanner(false, "optIn"); });
})();
