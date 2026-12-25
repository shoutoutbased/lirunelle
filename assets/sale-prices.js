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
      '<span class="sale-now">' + prefix + money(reduced) + ' <span class="sale-with">with ' + code + '</span></span>' +
      '<span class="sale-regular">Jan 4 price ' + (from ? "from " : "") + money(amount) + '</span></span>';
  }
  function offerText() {
    return pricing.introActive() ? "25% introductory offer with GIFT25 through Jan 3, 11:59 PM ET. " : "";
  }
  window.LirunelleSale = { priceLabel: priceLabel, code: code, percent: percent, offerText: offerText };
  function mount() {
    var active = pricing.introActive();
    document.querySelectorAll("[data-sale-message]").forEach(function (el) {
      el.hidden = !active;
      if (!active) return;
      el.innerHTML = '<strong>25% introductory offer on jewelry</strong>' +
        '<span class="sale-message-detail">Use code <span class="sale-code">GIFT25</span> in your cart. Ends Jan 3, 11:59 PM ET. Gift cards excluded.</span>';
    });
    if (!active) {
      document.querySelectorAll("[data-intro-price]").forEach(function (el) {
        el.textContent = (el.getAttribute("data-intro-from") === "1" ? "From " : "") + money(Number(el.getAttribute("data-intro-price")));
        el.removeAttribute("data-intro-price");
      });
      document.querySelectorAll("[data-intro-offer]").forEach(function(el) { el.textContent = el.getAttribute("data-after-intro") || ""; });
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
  var active = pricing.introActive();
  if (active) setInterval(function () { if (active && !pricing.introActive()) { active = false; mount(); } }, 1000);
})();
