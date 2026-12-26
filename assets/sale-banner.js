/* Valentine's sale banner, on every page but the home page. The sale itself
   is applied by the checkout server (SALE in checkout-server/worker.js); keep
   the words and the end time in step with it. */
(function () {
  var SALE = { percent: 15, minPrice: 52, ends: Date.parse("2027-01-29T04:59:00Z"), endText: "Jan 28 at 11:59 PM Eastern" };
  if (!SALE.ends || Date.now() > SALE.ends) return;
  /* while a bigger site-wide sale runs (automaticSaleCode), it wins at
     checkout, so this banner would promise less than the shopper gets */
  if ((((window.PRICING || {}).checkout) || {}).automaticSaleCode) return;
  if (/(^|\/)(index\.html)?$/.test(location.pathname)) return;
  function left() {
    var ms = SALE.ends - Date.now(), d = Math.floor(ms / 86400000), h = Math.floor(ms % 86400000 / 3600000), m = Math.floor(ms % 3600000 / 60000);
    return d >= 1 ? d + (d === 1 ? " day " : " days ") + h + (h === 1 ? " hour" : " hours") : h + "h " + m + "m";
  }
  function mount() {
    var main = document.querySelector("main"); if (!main || document.querySelector(".vday-banner")) return;
    var b = document.createElement("p"); b.className = "vday-banner";
    b.innerHTML = '<strong>Valentine\'s sale: ' + SALE.percent + '% off every piece $' + SALE.minPrice + ' and up.</strong> No code needed, it comes off at checkout. Ends ' + SALE.endText + ' (<span data-vday-left>' + left() + '</span> left). <a href="couples.html">See couples sets</a>';
    main.insertBefore(b, main.firstChild);
    setInterval(function () { var e = b.querySelector("[data-vday-left]"); if (Date.now() > SALE.ends) b.remove(); else e.textContent = left(); }, 60000);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
})();
