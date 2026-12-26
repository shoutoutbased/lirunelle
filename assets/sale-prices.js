/* Sale pricing uses the authoritative regular price and the dated site-only code.
   No historical-price claim: these are forward prices beginning Jan 4. */
(function () {
  var pricing = window.PRICING || {}, checkout = pricing.checkout || {};
  var code = "GIFT25", gift = (checkout.promoCodes || {})[code];
  if (!gift || gift.auto || gift.min !== 0 || !(gift.percent > 0 && gift.percent < 100)) return;
  var percent = gift.percent;
  function money(n) { return "$" + Number(n).toFixed(2).replace(/\.00$/, ""); }
  function priceLabel(amount, from) {
    if (!Number.isFinite(amount) || amount <= 0) return "";
    var prefix = from ? "From " : "";
    if (!pricing.introActive()) return prefix + money(amount);
    var reduced = pricing.discountUnit(amount, percent);
    return '<span data-intro-price="' + amount + '" data-intro-from="' + (from ? "1" : "0") + '">' +
      '<span class="sale-now">' + prefix + money(reduced) + ' <span class="sale-with">sale price</span></span></span>';
  }
  function offerText() {
    return pricing.introActive() ? "25% sale savings automatically applied. " : "";
  }
  var cutoff = Date.parse(checkout.introEndsAt), timer = null, timerWasShown = false, deadlineVerified = false;
  function deadlineLabel() { return new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" }).format(new Date(cutoff - 60000)); }
  function remainingAt(now) {
    var seconds = Math.max(0, Math.ceil((cutoff - now) / 1000));
    return { days: Math.floor(seconds / 86400), hours: Math.floor(seconds / 3600) % 24, minutes: Math.floor(seconds / 60) % 60, seconds: seconds % 60 };
  }
  function pad(n) { return String(n).padStart(2, "0"); }
  function updateCountdown() {
    if (!timer) return;
    var now = pricing.saleClock();
    if (now >= cutoff) {
      timer.hidden = true;
      if (timerWasShown) {
        var status = document.querySelector("[data-sale-expired]");
        if (status) { status.hidden = false; status.textContent = "The flash sale has ended. Review your updated cart total before checkout."; }
        timerWasShown = false;
      }
      return;
    }
    var t = remainingAt(now), remaining = timer.querySelector("[data-sale-remaining]");
    remaining.textContent = t.days + "d " + pad(t.hours) + "h " + pad(t.minutes) + "m " + pad(t.seconds) + "s";
    remaining.setAttribute("aria-label", t.days + " days, " + t.hours + " hours, " + t.minutes + " minutes and " + t.seconds + " seconds remaining");
    timer.hidden = false; timerWasShown = true;
  }
  function initCountdown() {
    var node = document.querySelector("[data-sale-countdown]");
    if ((!node && !document.querySelector("[data-site-sale-banner]")) || !Number.isFinite(cutoff) || !checkout.serverUrl || typeof fetch !== "function") return;
    var clock = typeof performance !== "undefined" && performance.now ? performance.now.bind(performance) : Date.now;
    var requestedAt = clock();
    // Do not promise an expiry until the running checkout server confirms the same policy.
    fetch(checkout.serverUrl.replace(/\/$/, "") + "/health", { cache: "no-store", credentials: "omit" })
      .then(function (r) { if (!r.ok) throw Error("health"); return r.json(); })
      .then(function (h) {
        if (!h.ok || !h.key || h.pricing_version !== checkout.pricingVersion || Date.parse(h.intro_ends_at) !== cutoff ||
            !Number.isFinite(h.server_time_ms) || h.intro_active !== (h.server_time_ms < cutoff)) return;
        // Base the running countdown and cart price boundary on the server clock, not a cart-local timer.
        var base = clock(), roundTrip = Math.max(0, base - requestedAt);
        pricing.saleClock = function () { return h.server_time_ms + roundTrip + Math.max(0, clock() - base); };
        deadlineVerified = true;
        timer = node;
        if (timer) {
          var end = timer.querySelector("[data-sale-deadline]");
          end.setAttribute("datetime", new Date(cutoff).toISOString());
          end.textContent = deadlineLabel();
        }
        mount(); tick();
      }).catch(function () { /* no verified deadline, no timer */ });
  }
  window.LirunelleSale = { priceLabel: priceLabel, code: code, percent: percent, offerText: offerText, remainingAt: remainingAt };
  function mount() {
    var active = pricing.introActive();
    document.querySelectorAll("[data-winter-editorial]").forEach(function (el) {
      var maker = el.closest("[data-maker]"), amount = el.querySelector("[data-winter-discount]");
      if (amount) amount.textContent = percent + "% off personalized jewelry";
      if (maker) maker.classList.toggle("winter-sale-active", active);
      el.hidden = !active;
    });
    var banners = document.querySelectorAll("[data-site-sale-banner]");
    banners.forEach(function (el) {
      el.hidden = !active;
      if (!active) return;
      el.innerHTML = '<a href="collection.html"><strong>WINTER SALE · 25% OFF PERSONALIZED JEWELRY</strong><span>Applied automatically • Free US shipping</span>' +
        (deadlineVerified ? '<span class="site-sale-end">Ends ' + deadlineLabel() + '</span>' : '') + '</a>';
    });
    document.querySelectorAll("[data-sale-message]").forEach(function (el) {
      el.hidden = !!banners.length || !active;
      if (banners.length) return;
      if (!active) return;
      el.innerHTML = '<strong>Flash sale · 25% off personalized jewelry</strong>' +
        '<span class="sale-message-detail">Automatically applied in your cart. No code needed.</span>';
    });
    if (!active) {
      document.querySelectorAll("[data-intro-price]").forEach(function (el) {
        el.textContent = (el.getAttribute("data-intro-from") === "1" ? "From " : "") + money(Number(el.getAttribute("data-intro-price")));
        el.removeAttribute("data-intro-price");
      });
      document.querySelectorAll("[data-intro-offer]").forEach(function(el) { el.textContent = el.getAttribute("data-after-intro") || ""; });
    }
  }
  var active = pricing.introActive();
  function tick() {
    var next = pricing.introActive();
    if (active !== next) { active = next; mount(); }
    updateCountdown();
  }
  function init() {
    mount(); initCountdown();
    if (active || document.querySelector("[data-sale-countdown]") || document.querySelector("[data-site-sale-banner]")) setInterval(tick, 1000);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
