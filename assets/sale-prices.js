/* Verified shared sale phase, with one non-renewing server schedule. */
(function () {
  var pricing = window.PRICING || {}, checkout = pricing.checkout || {};
  if (!pricing.saleCodeAt || !pricing.saleEndAt) return;
  var timer = null, timerWasShown = false, verified = false, healthFailed = false, healthRetries = 0;
  var phase = pricing.saleCodeAt(), cutoff = pricing.saleEndAt(), start = Date.parse(checkout.flashStartsAt);
  var flashStart = Number.isFinite(start) ? new Date(start).toISOString() : null;
  var flashEnd = Number.isFinite(start) ? new Date(start + 86400000).toISOString() : null;
  function money(n) { return "$" + Number(n).toFixed(2).replace(/\.00$/, ""); }
  function labelContents(amount, from, showSavings, style) {
    var prefix = from ? "From " : "";
    if (pricing.isCharm && pricing.isCharm(style) && !(pricing.charmsOn && pricing.charmsOn())) return '<span class="sale-price-pending">Currently unavailable</span>';
    if (!verified) return '<span class="sale-price-pending">' + (healthFailed ? "Price temporarily unavailable" : "Checking price…") + '</span>';
    var code = pricing.saleCodeAt(), percent = pricing.discountPercent(style, code);
    if (!percent) return prefix + money(amount) + (style === "two-initial-disc" ? ' <span class="sale-with">launch price</span>' : "");
    var reduced = pricing.discountUnit(amount, percent);
    return '<span class="sale-price-row"><span class="sale-now">' + prefix + money(reduced) + ' <span class="sale-with">sale price</span></span>' +
      '<span class="sale-regular"><s>' + prefix + money(amount) + '</s> <span>Regular price after sale</span></span>' +
      (showSavings ? '<span class="sale-savings">Save ' + money(Math.round((amount - reduced) * 100) / 100) + ' (' + percent + '%)</span>' : '') + '</span>';
  }
  function priceLabel(amount, from, showSavings, style) {
    if (!Number.isFinite(amount) || amount <= 0) return "";
    if (!/^[a-z0-9-]+$/.test(style || "") || !(pricing.stylePrices[style] || pricing.mynsu.pieces[style])) return '<span class="sale-price-pending">Price unavailable</span>';
    return '<span data-intro-price="' + amount + '" data-intro-from="' + (from ? "1" : "0") + '" data-intro-savings="' + (showSavings ? "1" : "0") + '" data-sale-style="' + style + '">' + labelContents(amount, from, showSavings, style) + '</span>';
  }
  function offerText() {
    var code = pricing.saleCodeAt();
    return verified && code ? pricing.saleText(code) + " automatically applied. " : "";
  }
  function deadlineLabel(end) { return new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" }).format(new Date(end)); }
  function remainingAt(now) {
    var end = pricing.saleEndAt(now), seconds = end ? Math.max(0, Math.ceil((end - now) / 1000)) : 0;
    return { days: Math.floor(seconds / 86400), hours: Math.floor(seconds / 3600) % 24, minutes: Math.floor(seconds / 60) % 60, seconds: seconds % 60 };
  }
  function pad(n) { return String(n).padStart(2, "0"); }
  function updateCountdown() {
    if (!verified) return;
    var now = pricing.saleClock(), end = pricing.saleEndAt(now);
    var banners = document.querySelectorAll("[data-site-sale-remaining]");
    if (!end || now >= end) {
      banners.forEach(function (el) { el.hidden = true; });
      if (timer) {
        timer.hidden = true;
        if (timerWasShown) {
          var status = document.querySelector("[data-sale-expired]");
          if (status) { status.hidden = false; status.textContent = "The sale has ended. Review your updated cart total before checkout."; }
          timerWasShown = false;
        }
      }
      return;
    }
    var t = remainingAt(now), accessible = t.days + " days, " + t.hours + " hours, " + t.minutes + " minutes and " + t.seconds + " seconds remaining";
    banners.forEach(function (el) {
      el.textContent = "Ends in " + (t.days ? t.days + "d " : "") + pad(t.hours) + ":" + pad(t.minutes) + ":" + pad(t.seconds);
      el.setAttribute("aria-label", "Sale ends in " + accessible); el.hidden = false;
    });
    if (!timer) return;
    var deadline = timer.querySelector("[data-sale-deadline]"), remaining = timer.querySelector("[data-sale-remaining]");
    deadline.setAttribute("datetime", new Date(end).toISOString()); deadline.textContent = deadlineLabel(end);
    remaining.textContent = t.days + "d " + pad(t.hours) + "h " + pad(t.minutes) + "m " + pad(t.seconds) + "s";
    remaining.setAttribute("aria-label", accessible);
    timer.hidden = false; timerWasShown = true;
  }
  function initCountdown() {
    var node = document.querySelector("[data-sale-countdown]");
    if ((!node && !document.querySelector("[data-site-sale-banner]")) || !checkout.serverUrl || typeof fetch !== "function") return;
    var clock = typeof performance !== "undefined" && performance.now ? performance.now.bind(performance) : Date.now;
    var requestedAt = clock();
    fetch(checkout.serverUrl.replace(/\/$/, "") + "/health?pricing_version=" + encodeURIComponent(checkout.pricingVersion), { cache: "no-store", credentials: "omit" })
      .then(function (r) { if (!r.ok) throw Error("health"); return r.json(); })
      .then(function (h) {
        var t = h.server_time_ms, code = pricing.saleCodeAt(t), end = pricing.saleEndAt(t);
        if (!h.ok || !h.key || h.pricing_version !== checkout.pricingVersion || h.legacy_ends_at !== checkout.introEndsAt ||
            h.flash_starts_at !== flashStart || h.flash_ends_at !== flashEnd || !Number.isFinite(t) ||
            h.initials_live !== true || h.sale_code !== code || h.intro_active !== !!code || h.intro_ends_at !== (end ? new Date(end).toISOString() : null) ||
            h.necklace_percent !== pricing.discountPercent("name-necklace", code) || h.keychain_percent !== pricing.discountPercent("coin-keychain", code)) throw Error("pricing version");
        var base = clock(), roundTrip = Math.max(0, base - requestedAt);
        pricing.saleClock = function () { return h.server_time_ms + roundTrip + Math.max(0, clock() - base); };
        pricing.charmsVerified = typeof pricing.charmsCapability === "string" && h.charms_capability === pricing.charmsCapability;
        verified = true; healthFailed = false; pricing.saleVerified = true; pricing.saleHealthFailed = false; timer = node; phase = pricing.saleCodeAt(); cutoff = pricing.saleEndAt();
        mount(); tick(); if (window.dispatchEvent) window.dispatchEvent(new Event("lirunelle:pricing-verified"));
      }).catch(function () { healthFailed = true; pricing.saleVerified = false; pricing.charmsVerified = false; pricing.saleHealthFailed = true; mount(); if (window.dispatchEvent) window.dispatchEvent(new Event("lirunelle:pricing-verified")); if (healthRetries++ < 1) setTimeout(initCountdown, 5000); });
  }
  window.LirunelleSale = { priceLabel: priceLabel, offerText: offerText, remainingAt: remainingAt };
  function mount() {
    var code = pricing.saleCodeAt(), active = verified && !!code, flash = code === "FLASH50";
    var banners = document.querySelectorAll("[data-site-sale-banner]");
    banners.forEach(function (el) {
      el.hidden = !active;
      if (!active) return;
      el.innerHTML = '<a href="collection.html"><strong>' + (flash ? "24-HOUR FLASH SALE · UP TO 50% OFF" : "WINTER SALE · 25% OFF SELECTED PERSONALIZED JEWELRY") + '</strong><span>' +
        (flash ? "50% selected necklaces &amp; pendants · 40% keychains · Free US shipping" : "Applied automatically • Free US shipping") + '</span>' +
        '<span class="site-sale-end" data-site-sale-remaining role="timer" aria-live="off" aria-atomic="true" hidden></span></a>';
    });
    document.querySelectorAll("[data-sale-message]").forEach(function (el) {
      el.hidden = !!banners.length || !active;
      if (banners.length || !active) return;
      el.innerHTML = '<strong>' + (flash ? "Flash sale · Up to 50% off" : "Winter sale · 25% off selected personalized jewelry") + '</strong>' +
        '<span class="sale-message-detail">' + (flash ? "50% selected necklaces and pendants; 40% keychains. " : "") + 'Automatically applied in your cart. No code needed.</span>';
    });
    document.querySelectorAll("[data-intro-price]").forEach(function (el) {
      el.innerHTML = labelContents(Number(el.getAttribute("data-intro-price")), el.getAttribute("data-intro-from") === "1", el.getAttribute("data-intro-savings") === "1", el.getAttribute("data-sale-style"));
    });
    document.querySelectorAll("[data-intro-offer]").forEach(function(el) {
      el.textContent = active ? pricing.saleText(code) + ", automatically applied in your cart. No code needed. One offer per order." : (verified ? el.getAttribute("data-after-intro") || "" : "");
    });
  }
  function tick() {
    var next = pricing.saleCodeAt(), end = pricing.saleEndAt();
    if (phase !== next || cutoff !== end) { phase = next; cutoff = end; mount(); }
    updateCountdown();
  }
  function init() { mount(); initCountdown(); setInterval(tick, 1000); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
