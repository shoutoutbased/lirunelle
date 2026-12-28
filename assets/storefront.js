/* Home page shop-by-style tiles: real photos and the same live prices as the
   styles page (from PRICING and LirunelleSale). No tracking here. */
(function () {
  var PICKS = [
    { id: "name-necklace", name: "Name necklace", pick: true },
    { id: "hebrew-name", name: "Hebrew name", pick: true },
    { id: "heart", name: "Heart" },
    { id: "name-birthstone", name: "Name with birthstone" }
  ];
  function render() {
    var grid = document.querySelector("[data-shop-grid]"), P = window.PRICING;
    if (!grid || !P || !P.fromPrice) return;
    grid.innerHTML = PICKS.map(function (p) {
      var amount = P.fromPrice(p.id), sale = window.LirunelleSale;
      var price = sale && P.stylePrices && P.stylePrices[p.id] ? sale.priceLabel(amount, true, false, p.id) : (amount ? "From $" + amount : "");
      return '<a class="shop-tile" href="product-engraved.html?style=' + p.id + '">' + (p.pick ? '<span class="pick-badge" aria-label="Hot editorial pick">Hot</span>' : '') + '<img src="assets/styled/sm/' + p.id + '.jpg" width="400" height="400" loading="lazy" alt="' + p.name + ', shown with an example name"><span>' + p.name + '</span><p class="tile-price">' + price + '</p></a>';
    }).join("");
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", render); else render();
})();
