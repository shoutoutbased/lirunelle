/* Presentation only. The cart and checkout server still decide the amount
   charged. Read the same active offer config rather than duplicating the rate. */
(function () {
  var pricing = window.PRICING || {}, checkout = pricing.checkout || {};
  var code = "GIFT25", gift = (checkout.promoCodes || {})[code];
  var onePieceOffer = gift && !gift.auto && gift.min === 0 && gift.percent > 0 && gift.percent < 100;
  var percent = onePieceOffer ? gift.percent : 0;
  var multi = (checkout.multiBuy || []).filter(function (t) {
    var c = (checkout.promoCodes || {})[t.code]; return c && c.auto && c.percent > 0 && c.percent <= 15;
  }).sort(function (a, b) { return a.qty - b.qty; });
  if (!onePieceOffer && !multi.length) return;

  function money(n) {
    return "$" + Number(n).toFixed(2).replace(/\.00$/, "");
  }
  function priceLabel(amount, from) {
    if (!Number.isFinite(amount) || amount <= 0) return "";
    var reduced = amount - Math.round(amount * percent) / 100;
    return '<span class="sale-now">' + (from ? "From " : "") + money(reduced) +
      ' <span class="sale-with">with ' + code + '</span></span>' +
      '<span class="sale-regular">Regular ' + (from ? "from " : "") + '<s>' + money(amount) + '</s></span>';
  }
  // A quantity discount never implies that a single piece costs less.
  if (onePieceOffer) window.LirunelleSale = { priceLabel: priceLabel, code: code, percent: percent };

  function mount() {
    document.querySelectorAll("[data-sale-message]").forEach(function (el) {
      var cart = el.getAttribute("data-sale-message") === "cart";
      if (onePieceOffer) {
        el.innerHTML = '<strong>' + percent + '% off personalized jewelry</strong>' +
          '<span class="sale-message-detail">' + (cart ? "Enter " : "Use code ") +
          '<span class="sale-code">' + code + '</span>' + (cart ? " below." : " in your cart.") + '</span>';
      } else {
        var labels = multi.map(function (t, i) {
          return "Buy " + t.qty + (i === multi.length - 1 ? "+" : "") + ", save " + checkout.promoCodes[t.code].percent + "%";
        });
        el.innerHTML = '<strong>' + labels.join(" · ") + '</strong><span class="sale-message-detail">Automatically applied in cart.</span>';
      }
      el.hidden = false;
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();
})();
