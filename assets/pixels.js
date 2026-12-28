/* Lirunelle measurement. Everything here is off until an ID is pasted below.

   umami   Website ID from Umami Cloud (free Hobby plan): Settings > Websites.
           Cookieless and anonymous, so it needs no consent banner. Records
           page views, campaign tags (utm_*), the shopping funnel and mobile
           speed (Core Web Vitals).
   meta    Pixel ID from Meta Events Manager.
   tiktok  Pixel ID from TikTok Ads Manager > Events.
           Ad pixels load only after the visitor taps Allow on the ads
           banner, and never when the browser sends Global Privacy Control.

   Funnel events: product_view, builder_start, builder_complete, add_to_cart,
   checkout_start, purchase. A purchase is sent only after the checkout
   server has confirmed with Stripe that the order is paid.

   Never pass personal data to track(): no names, initials, engraving text,
   gift notes, emails, addresses, card details or Stripe IDs. track() drops
   every field except style, metal, where, value and items. */
window.LIRUNELLE_PIXELS = {
  umami: "",    // e.g. "8f3c1d2e-1a2b-4c3d-9e8f-0a1b2c3d4e5f"
  meta: "",     // e.g. "123456789012345"
  tiktok: ""    // e.g. "CABCDEFGHIJK1234567"
};
(function () {
  var cfg = window.LIRUNELLE_PIXELS || {};
  var umami = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cfg.umami || "") ? String(cfg.umami).toLowerCase() : "";
  var meta = /^\d{10,20}$/.test(cfg.meta || "") ? cfg.meta : "";
  var tiktok = /^[A-Z0-9]{10,30}$/.test(cfg.tiktok || "") ? cfg.tiktok : "";
  var gpc = typeof navigator !== "undefined" && navigator.globalPrivacyControl === true;
  var CAMPAIGN = "lirunelle_campaign_v1", OFF = "lirunelle_analytics_off_v1", ADS = "lirunelle_ads_consent_v1";
  var CAMPAIGN_DAYS = 7;

  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function put(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function drop(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function off() { return get(OFF) === "1"; }

  /* 1. Take Stripe's session ID off the address bar before any script can
     read or send it. The thank-you page asks for it with returnSession(). */
  var returnSession = "";
  try {
    var q0 = new URLSearchParams(location.search);
    if (q0.has("session_id")) {
      var sid = q0.get("session_id") || "";
      if (/^cs_(?:live|test)_[A-Za-z0-9_-]{10,200}$/.test(sid)) returnSession = sid;
      q0.delete("session_id");
      var rest = q0.toString();
      history.replaceState(history.state, "", location.pathname + (rest ? "?" + rest : "") + location.hash);
    }
  } catch (e) {}

  /* 2. Campaign labels. Only short lowercase labels are kept: anything with
     an @, a long run of digits (ad or click IDs) or other characters is
     dropped. Click IDs themselves are never stored, only the channel. */
  function label(v) {
    v = String(v == null ? "" : v).trim().toLowerCase().replace(/[\s+]+/g, "_");
    return /^[a-z0-9][a-z0-9_.-]{0,39}$/.test(v) && !/\d{6,}/.test(v) ? v : "";
  }
  function cleanTouch(t) {
    if (!t || typeof t !== "object") return null;
    var out = {}, keys = ["source", "medium", "campaign", "content"];
    for (var i = 0; i < keys.length; i++) { var v = label(t[keys[i]]); if (v) out[keys[i]] = v; }
    return out.source ? out : null;
  }
  var REFERRERS = [
    [/(^|\.)instagram\.com$/, "instagram"], [/(^|\.)(facebook\.com|fb\.com|fb\.me)$/, "facebook"],
    [/(^|\.)tiktok\.com$/, "tiktok"], [/(^|\.)google\.[a-z.]+$/, "google"], [/(^|\.)bing\.com$/, "bing"],
    [/(^|\.)pinterest\.[a-z.]+$/, "pinterest"], [/(^|\.)(t\.co|x\.com|twitter\.com)$/, "x"],
    [/(^|\.)youtube\.com$/, "youtube"], [/(^|\.)snapchat\.com$/, "snapchat"], [/(^|\.)reddit\.com$/, "reddit"]
  ];
  function landingTouch() {
    var q;
    try { q = new URLSearchParams(location.search); } catch (e) { return null; }
    var tagged = cleanTouch({ source: q.get("utm_source"), medium: q.get("utm_medium"), campaign: q.get("utm_campaign"), content: q.get("utm_content") });
    if (tagged) return { touch: tagged, tagged: true };
    if (q.get("fbclid")) return { touch: { source: "meta", medium: "social" }, tagged: true };
    if (q.get("ttclid")) return { touch: { source: "tiktok", medium: "paid_social" }, tagged: true };
    if (q.get("gclid") || q.get("gbraid") || q.get("wbraid")) return { touch: { source: "google", medium: "cpc" }, tagged: true };
    var host = "";
    try { host = document.referrer ? new URL(document.referrer).hostname.toLowerCase() : ""; } catch (e) {}
    if (!host || host === location.hostname || /(^|\.)lirunelle\.com$/.test(host) || /(^|\.)stripe\.com$/.test(host)) return null;
    for (var i = 0; i < REFERRERS.length; i++) if (REFERRERS[i][0].test(host)) return { touch: { source: REFERRERS[i][1], medium: "referral" }, tagged: false };
    return { touch: { source: "other", medium: "referral" }, tagged: false };
  }
  function savedTouch() {
    var s = null;
    try { s = JSON.parse(get(CAMPAIGN) || "null"); } catch (e) {}
    var age = s && typeof s.at === "number" ? Date.now() - s.at : -1;
    return s && age >= 0 && age < CAMPAIGN_DAYS * 86400000 ? cleanTouch(s.touch) : null;
  }
  if (!gpc && !off()) {
    var landed = landingTouch();
    // A tagged link always wins; a plain referral never replaces a tagged visit.
    if (landed && (landed.tagged || !savedTouch())) put(CAMPAIGN, JSON.stringify({ touch: landed.touch, at: Date.now() }));
  }
  function attribution() { return gpc || off() ? null : savedTouch(); }

  /* 3. Event fields: a short allow-list. Everything else is dropped. */
  var EVENTS = { product_view: "ViewContent", builder_start: "", builder_complete: "", add_to_cart: "AddToCart", checkout_start: "InitiateCheckout", purchase: "Purchase" };
  var METALS = ["gold-plated", "rose-gold-plated", "silver-plated", "sterling-silver", "gold-tone-sterling"];
  function knownStyle(s, alreadyChecked) {
    if (typeof s !== "string" || !/^[a-z0-9-]{2,40}$/.test(s)) return false;
    if (alreadyChecked) return true;
    var P = window.PRICING;
    if (!P || !P.pricedStyles) return false;
    return P.pricedStyles.indexOf(s) >= 0 || !!(P.isMynsu && P.isMynsu(s));
  }
  function cleanProps(p, alreadyChecked) {
    var out = {};
    p = p && typeof p === "object" ? p : {};
    if (knownStyle(p.style, alreadyChecked)) out.style = p.style;
    if (METALS.indexOf(p.metal) >= 0) out.metal = p.metal;
    if (typeof p.where === "string" && /^[a-z_]{2,20}$/.test(p.where)) out.where = p.where;
    if (typeof p.value === "number" && isFinite(p.value) && p.value > 0 && p.value < 100000) out.value = Math.round(p.value * 100) / 100;
    if (typeof p.items === "number" && p.items % 1 === 0 && p.items > 0 && p.items <= 50) out.items = p.items;
    return out;
  }

  /* 4. Umami: page addresses keep only campaign tags; referrers keep only
     the site they came from. */
  var UTM = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"];
  function cleanUrl(u) {
    try {
      var a = new URL(u, location.origin), b = new URLSearchParams();
      for (var i = 0; i < UTM.length; i++) { var v = label(a.searchParams.get(UTM[i])); if (v) b.set(UTM[i], v); }
      var qs = b.toString(), path = a.pathname + (qs ? "?" + qs : "");
      return /^https?:/i.test(u) ? a.origin + path : path;
    } catch (e) { return "/"; }
  }
  function cleanReferrer(r) {
    if (!r) return "";
    try { return new URL(r).origin + "/"; } catch (e) { return ""; }
  }
  window.lirunelleUmamiBeforeSend = function (type, payload) {
    if (!payload || typeof payload !== "object") return payload;
    if (typeof payload.url === "string") payload.url = cleanUrl(payload.url);
    if (typeof payload.referrer === "string") payload.referrer = cleanReferrer(payload.referrer);
    if (payload.data && typeof payload.data === "object" && type !== "performance") payload.data = cleanProps(payload.data, true);
    return payload;
  };
  var queue = [];
  function umamiReady() { return !!(window.umami && typeof window.umami.track === "function"); }
  function flush() { if (!umamiReady()) return; while (queue.length) { var e = queue.shift(); try { window.umami.track(e[0], e[1]); } catch (x) {} } }
  /* Events sent just before leaving a page (add to cart, checkout) are kept
     for the next page if the tracker hadn't loaded yet. */
  var HELD = "lirunelle_event_queue_v1";
  try {
    var held = JSON.parse(sessionStorage.getItem(HELD) || "[]");
    sessionStorage.removeItem(HELD);
    if (Array.isArray(held)) for (var h = 0; h < held.length && h < 10; h++) if (held[h] && Object.prototype.hasOwnProperty.call(EVENTS, held[h][0])) queue.push([held[h][0], cleanProps(held[h][1], true)]);
  } catch (e) {}
  window.addEventListener("pagehide", function () {
    if (!queue.length) return;
    try { sessionStorage.setItem(HELD, JSON.stringify(queue.slice(0, 10))); } catch (e) {}
  });
  if (umami && !off()) {
    var s = document.createElement("script");
    s.defer = true; s.src = "https://cloud.umami.is/script.js";
    s.setAttribute("data-website-id", umami);
    s.setAttribute("data-domains", "lirunelle.com,www.lirunelle.com");
    s.setAttribute("data-before-send", "lirunelleUmamiBeforeSend");
    s.setAttribute("data-exclude-hash", "true");
    s.setAttribute("data-performance", "true");
    s.addEventListener("load", flush);
    (document.head || document.documentElement).appendChild(s);
  }

  /* 5. Ad pixels, only with the visitor's Allow. */
  var adsLoaded = false;
  function adsAllowed() { return !!(meta || tiktok) && !gpc && !off() && get(ADS) === "granted"; }
  function loadAds() {
    if (adsLoaded || !adsAllowed()) return;
    adsLoaded = true;
    if (meta) {
      !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = "2.0"; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s); }(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
      // No automatic button or form scraping: only the events sent below.
      window.fbq("set", "autoConfig", false, meta);
      window.fbq("init", meta);
      window.fbq("track", "PageView");
    }
    if (tiktok) {
      !function (w, d, t) { w.TiktokAnalyticsObject = t; var ttq = w[t] = w[t] || []; ttq.methods = ["page", "track", "identify", "instances", "debug", "on", "off", "once", "ready", "alias", "group", "enableCookie", "disableCookie"]; ttq.setAndDefer = function (t, e) { t[e] = function () { t.push([e].concat(Array.prototype.slice.call(arguments, 0))); }; }; for (var i = 0; i < ttq.methods.length; i++) ttq.setAndDefer(ttq, ttq.methods[i]); ttq.instance = function (t) { for (var e = ttq._i[t] || [], n = 0; n < ttq.methods.length; n++) ttq.setAndDefer(e, ttq.methods[n]); return e; }; ttq.load = function (e, n) { var i = "https://analytics.tiktok.com/i18n/pixel/events.js"; ttq._i = ttq._i || {}; ttq._i[e] = []; ttq._i[e]._u = i; ttq._t = ttq._t || {}; ttq._t[e] = +new Date(); ttq._o = ttq._o || {}; ttq._o[e] = n || {}; var o = d.createElement("script"); o.type = "text/javascript"; o.async = !0; o.src = i + "?sdkid=" + e + "&lib=" + t; var a = d.getElementsByTagName("script")[0]; a.parentNode.insertBefore(o, a); }; ttq.load(tiktok); ttq.page(); }(window, document, "ttq");
    }
  }
  function choose(granted) {
    put(ADS, granted ? "granted" : "denied");
    var box = document.querySelector("[data-ads-consent]");
    if (box) box.remove();
    if (granted) loadAds();
  }
  function banner() {
    if (document.querySelector("[data-ads-consent]")) return;
    var box = document.createElement("aside");
    box.setAttribute("data-ads-consent", "");
    box.setAttribute("aria-label", "Ad measurement");
    box.style.cssText = "position:fixed;left:12px;right:12px;bottom:12px;z-index:1000;max-width:560px;margin:0 auto;padding:14px 16px;background:#f8f3eb;color:#242221;border:1px solid rgba(36,34,33,.15);border-radius:10px;box-shadow:0 6px 24px rgba(0,0,0,.12);font:14px/1.45 system-ui,-apple-system,sans-serif;display:flex;flex-wrap:wrap;gap:10px;align-items:center";
    var text = document.createElement("p");
    text.style.cssText = "margin:0;flex:1 1 260px";
    text.textContent = "May we use Meta and TikTok ad cookies to see which ads lead to orders? Your engraving and payment details are never shared. ";
    var more = document.createElement("a"); more.href = "/privacy.html"; more.textContent = "Privacy"; more.style.color = "inherit";
    text.appendChild(more);
    box.appendChild(text);
    [["Allow", true], ["No thanks", false]].forEach(function (pair) {
      var b = document.createElement("button");
      b.type = "button"; b.textContent = pair[0];
      b.style.cssText = "padding:8px 14px;border-radius:999px;border:1px solid #242221;cursor:pointer;font:inherit;" + (pair[1] ? "background:#242221;color:#f8f3eb" : "background:transparent;color:#242221");
      b.addEventListener("click", function () { choose(pair[1]); });
      box.appendChild(b);
    });
    document.body.appendChild(box);
  }
  function whenReady(fn) { if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn, { once: true }); else fn(); }
  if ((meta || tiktok) && !gpc && !off()) {
    if (adsAllowed()) loadAds();
    else if (!get(ADS)) whenReady(banner);
  }

  /* 6. Sending events. */
  var sentOnce = {};
  function track(name, props, opts) {
    if (!Object.prototype.hasOwnProperty.call(EVENTS, name) || off()) return;
    var data = cleanProps(props);
    opts = opts || {};
    if (opts.once) { var key = name + "|" + (data.style || ""); if (sentOnce[key]) return; sentOnce[key] = true; }
    if (umami) { queue.push([name, data]); flush(); }
    var adEvent = EVENTS[name];
    if (!adEvent || !adsAllowed()) return;
    var ad = {};
    if (data.value) { ad.value = data.value; ad.currency = "USD"; }
    if (data.style) { ad.content_ids = [data.style]; ad.content_type = "product"; }
    if (data.items) ad.num_items = data.items;
    var eventId = typeof opts.eventId === "string" && /^[a-z0-9_]{8,64}$/.test(opts.eventId) ? opts.eventId : "";
    try { if (meta && window.fbq) window.fbq("track", adEvent, ad, eventId ? { eventID: eventId } : undefined); } catch (e) {}
    try {
      if (tiktok && window.ttq) {
        var tt = { value: ad.value, currency: ad.currency, content_type: ad.content_type, contents: data.style ? [{ content_id: data.style, quantity: 1 }] : undefined };
        window.ttq.track(adEvent === "Purchase" ? "CompletePayment" : adEvent, tt, eventId ? { event_id: eventId } : undefined);
      }
    } catch (e) {}
  }
  function optOut() {
    put(OFF, "1"); drop(CAMPAIGN); put(ADS, "denied");
    var box = document.querySelector("[data-ads-consent]");
    if (box) box.remove();
  }
  function optIn() { drop(OFF); drop(ADS); }

  /* 7. Funnel steps read from the page, without touching the builder. */
  whenReady(function () {
    var styleInput = document.querySelector("[data-product-options] [data-option='style']");
    if (styleInput && !document.querySelector("[data-maker]")) {
      // After the page's own scripts have set the style from the address.
      setTimeout(function () { track("product_view", { style: styleInput.value, where: "product_page" }, { once: true }); }, 0);
    }
    var maker = document.querySelector("[data-maker]");
    if (maker && typeof MutationObserver === "function") {
      var started = false;
      var check = function () {
        if (!started && maker.classList.contains("is-building")) { started = true; track("builder_start", { where: "home_builder" }); }
        if (maker.querySelector(".maker-buy [data-add-to-cart]")) {
          var picked = maker.querySelector("[data-option='style']");
          track("builder_complete", { style: picked ? picked.value : "", where: "home_builder" }, { once: true });
        }
      };
      new MutationObserver(check).observe(maker, { attributes: true, attributeFilter: ["class"], childList: true, subtree: true });
      check();
    }
    var stop = document.querySelector("[data-analytics-opt-out]");
    if (stop) {
      var mark = function () { stop.textContent = "Analytics and ad cookies are off in this browser"; stop.disabled = true; };
      if (off()) mark();
      stop.addEventListener("click", function () { optOut(); mark(); });
    }
  });

  window.LirunelleTracking = {
    track: track, attribution: attribution, adsAllowed: adsAllowed, choose: choose,
    optOut: optOut, optIn: optIn, returnSession: function () { return returnSession; },
    on: !!(umami || meta || tiktok)
  };
  /* Older cached pages call LirunellePixels.track(event, value). Purchases are
     not accepted here: only a Stripe-confirmed order may send one. */
  window.LirunellePixels = {
    track: function (event, value) {
      if (event === "AddToCart") track("add_to_cart", { value: value });
      else if (event === "InitiateCheckout") track("checkout_start", { value: value });
    },
    on: !!(meta || tiktok)
  };
})();
