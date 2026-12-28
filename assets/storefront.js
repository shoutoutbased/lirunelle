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
      var catalog = window.LirunelleCatalog, canonical = (P.styleNames || {})[p.id] || p.name, displayName = catalog ? catalog.name(p.id, p.name) : p.name;
      return '<a class="shop-tile" href="product-engraved.html?style=' + p.id + '" data-fulfillment-style="' + p.id + '" data-fulfillment-name="' + canonical + '">' + (catalog && catalog.featured(p.id) ? '<span class="pick-badge" aria-label="Featured editorial pick">Featured</span>' : '') + '<img src="assets/styled/sm/' + p.id + '.jpg" width="400" height="400" loading="lazy" alt="' + canonical + ', shown with an example name"><span>' + displayName + '</span><p class="tile-price">' + price + '</p></a>';
    }).join("");
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", render); else render();
})();
