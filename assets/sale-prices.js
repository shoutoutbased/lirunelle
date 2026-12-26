/* Presentation only. The cart and checkout server still decide the amount
   charged. Read the same active offer config rather than duplicating the rate. */
(function () {
  var pricing = window.PRICING || {}, checkout = pricing.checkout || {};
  var code = checkout.automaticSaleCode || "GIFT25", gift = (checkout.promoCodes || {})[code];
  var automatic = checkout.automaticSaleCode === code;
  if (!gift || gift.auto || gift.min !== 0 || !(gift.percent > 0 && gift.percent < 100)) return;
  var percent = gift.percent;

  function money(n) {
    return "$" + Number(n).toFixed(2).replace(/\.00$/, "");
  }
  function priceLabel(amount, from) {
    if (!Number.isFinite(amount) || amount <= 0) return "";
    var reduced = amount - Math.round(amount * percent) / 100;
    return '<span class="sale-now">' + (from ? "From " : "") + money(reduced) +
      ' <span class="sale-with">' + (automatic ? "sale price" : "with " + code) + '</span></span>';
  }
  window.LirunelleSale = { priceLabel: priceLabel, code: code, percent: percent };

  function mount() {
    document.querySelectorAll("[data-winter-editorial]").forEach(function (el) {
      if (!automatic) return;
      var maker = el.closest("[data-maker]"), amount = el.querySelector("[data-winter-discount]");
      if (amount) amount.textContent = percent + "% off personalized jewelry";
      if (maker) maker.classList.add("winter-sale-active");
      el.hidden = false;
    });
    var banners = document.querySelectorAll("[data-site-sale-banner]");
    banners.forEach(function (el) {
      el.innerHTML = '<a href="collection.html"><strong>' + (automatic ? "WINTER SALE · " : "") + percent + '% OFF PERSONALIZED JEWELRY</strong><span>' + (automatic ? "Applied automatically • Free US shipping" : "Use code " + code + " in your cart") + '</span></a>';
      el.hidden = false;
    });
    document.querySelectorAll("[data-sale-message]").forEach(function (el) {
      if (banners.length) { el.hidden = true; return; }
      var cart = el.getAttribute("data-sale-message") === "cart";
      el.innerHTML = '<strong>' + (automatic ? "Flash sale · " : "") + percent + '% off personalized jewelry</strong>' +
        '<span class="sale-message-detail">' + (automatic ? "Automatically applied in your cart. No code needed." : (cart ? "Enter " : "Use code ") + code + (cart ? " below." : " in your cart.")) + '</span>';
      el.hidden = false;
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();
})();
