/* ============================================================
   PRICING CONFIG. Change values here only.
   Dec 24, 2026: Josh asked for lower prices that differ by piece. Each style
   has its own price, set from Jeweliful's landed cost (piece + $6 US
   shipping): $20.90 plated, $22.90 with a birthstone, +$5 for 925 sterling.
   Keychains are made plated only, so they have no sterling price.
   The checkout server (checkout-server/worker.js) holds the same table, so
   Stripe always charges these amounts. Change both together.
   ============================================================ */
window.PRICING = {
  status: "approved",            // approved Dec 23, 2026
  statusLabel: "",
  currency: "USD",
  products: {
    engraved: { name: "Personalized Engraved Necklace", price: 69 }
  },
  /* Old tier prices, kept only for the gift card and older code paths. */
  tiers: {
    plated:        { label: "Gold, rose gold or silver plated", price: 69 },
    platedStone:   { label: "Plated, with birthstone", price: 74 },
    sterling:      { label: "925 sterling silver", price: 84 },
    sterlingStone: { label: "925 sterling silver, with birthstone", price: 89 }
  },
  /* Extra for chains that cost more at Jeweliful (+$10 there). Keychains have no chain. */
  chainExtra: { figaro: 10, paperclip: 10 },
  /* The fonts Jeweliful offers for each piece, by catalog number, read from
     each product's own page in Jeweliful's catalog (Dec 24, 2026). A piece
     shows only these, and the checkout server refuses any other.
     - Script set: every NN-...-ENG-SC piece (bars, disc, square, heart,
       bar with birthstone, name with birthstone) lists the same 50 fonts,
       all of the 53 except catalog fonts 5, 56 and 60.
     - Name necklace: NN2 is cut in font 2 only, NN11 in font 11 only.
     - Engrave Lab pendants and keychains (DY): their fonts aren't confirmed
       yet (Jeweliful's designer needs 3D graphics to open), so they show
       none and names on them are paused. Picture engraving still works.
     - Hebrew name: no font step (Jeweliful's Hebrew lettering).
     A piece missing from this list shows no fonts. */
  styleFonts: (function () {
    var script = [];
    for (var n = 1; n <= 60; n++) if ((n < 48 || n > 54) && n !== 5 && n !== 56 && n !== 60) script.push(n);
    return {
      "horizontal-bar": script, "vertical-bar": script, "disc": script, "square": script,
      "heart": script, "birthstone-bar": script, "name-birthstone": script,
      "name-necklace": [2, 11],
      "coin-pendant": [], "vertical-bar-pendant": [], "rectangle-pendant": [], "heart-pendant": [],
      "coin-keychain": [], "vertical-bar-keychain": [], "rectangle-keychain": [], "heart-keychain": []
    };
  })(),
  /* Each style's price: [plated, 925 sterling]. null = not made in sterling. */
  stylePrices: {
    "coin-keychain":         [36, null],
    "vertical-bar-keychain": [37, null],
    "rectangle-keychain":    [38, null],
    "heart-keychain":        [39, null],
    "coin-pendant":          [44, 54],
    "vertical-bar-pendant":  [46, 56],
    "disc":                  [48, 58],
    "rectangle-pendant":     [49, 59],
    "square":                [49, 59],
    "vertical-bar":          [52, 62],
    "heart-pendant":         [52, 62],
    "horizontal-bar":        [54, 64],
    "heart":                 [56, 66],
    "name-necklace":         [58, 68],
    "hebrew-name":           [59, 69],
    "birthstone-bar":        [62, 72],
    "name-birthstone":       [64, 74]
  },
  stoneStyles: ["birthstone-bar", "name-birthstone"],
  checkout: {
    /* Paste each Stripe payment link here (https://buy.stripe.com/...). */
    /* Piece payment links are off: they were made for the old tier prices,
       and every piece now has its own price, which only the checkout
       server charges. The gift card keeps its link. */
    links: {},
    /* Gift card: $74, the price of the dearest piece (name with birthstone
       in 925 sterling). Figaro and paperclip chains cost $10 more, so the
       card covers cable and box chains. The link must be a Stripe payment
       link for exactly $74. */
    giftCardLink: "https://buy.stripe.com/28E9ATaT61LT9Sm5qzd7q05",
    giftCardPrice: 74,
    orderEmail: "josh@launchharbor.co",   /* Josh chose this as the business email, Dec 24 */
    /* Promotion codes that exist in Stripe. Only one code applies per payment
       (Stripe takes one), and the cart shows the bigger saving. min is the
       order minimum Stripe checks for that code. */
    promoCodes: {
      GIFT25: { percent: 25, min: 0 },
      MULTI15: { percent: 15, min: 0, auto: true },
      MULTI20: { percent: 20, min: 0, auto: true }
    },
    multiBuy: [ { qty: 3, code: "MULTI20" }, { qty: 2, code: "MULTI15" } ],
    /* The checkout server (checkout-server/worker.js). When this is set, the
       whole cart pays in one Stripe checkout and multi-buy counts any mix of
       pieces. Empty = each piece uses its own payment link, as before. */
    serverUrl: "https://lirunelle-checkout.raspy-truth-bda8.workers.dev"
  },
  /* Styles on sale. */
  pricedStyles: ["horizontal-bar", "vertical-bar", "disc", "square", "heart",
    "birthstone-bar", "hebrew-name", "name-necklace", "name-birthstone",
    "heart-pendant", "coin-pendant", "rectangle-pendant", "vertical-bar-pendant",
    "heart-keychain", "coin-keychain", "rectangle-keychain", "vertical-bar-keychain"],
  styleNames: {
    "horizontal-bar": "Horizontal bar necklace",
    "vertical-bar": "Vertical bar necklace",
    "disc": "Disc necklace",
    "square": "Square necklace",
    "heart": "Heart necklace",
    "birthstone-bar": "Horizontal bar with birthstone",
    "hebrew-name": "Hebrew name necklace",
    "name-necklace": "Name necklace",
    "name-birthstone": "Name necklace with birthstone",
    "heart-pendant": "Heart pendant",
    "coin-pendant": "Coin pendant",
    "rectangle-pendant": "Rectangle pendant",
    "vertical-bar-pendant": "Vertical bar pendant",
    "heart-keychain": "Heart keychain",
    "coin-keychain": "Coin keychain",
    "rectangle-keychain": "Rectangle keychain",
    "vertical-bar-keychain": "Vertical bar keychain"
  }
};
window.PRICING.tierFor = function (style, metal) {
  var stone = window.PRICING.stoneStyles.indexOf(style) >= 0;
  var sterling = metal === "sterling-silver";
  return (sterling ? "sterling" : "plated") + (stone ? "Stone" : "");
};
window.PRICING.priceFor = function (style, metal, chain) {
  var P = window.PRICING, p = P.stylePrices[style];
  var extra = String(style).indexOf("keychain") < 0 ? ((P.chainExtra || {})[chain] || 0) : 0;
  if (!p) return P.tiers[P.tierFor(style, metal)].price + extra;
  return (metal === "sterling-silver" && p[1] ? p[1] : p[0]) + extra;
};
/* Lowest price for a style, for "From $.." labels. */
window.PRICING.fromPrice = function (style) {
  var p = window.PRICING.stylePrices[style];
  return p ? p[0] : window.PRICING.tiers.plated.price;
};
window.PRICING.hasSterling = function (style) {
  var p = window.PRICING.stylePrices[style];
  return !p || p[1] != null;
};
/* The fonts a piece may use. Unlisted pieces get none. */
window.PRICING.fontsFor = function (style) { return (window.PRICING.styleFonts || {})[style] || []; };

/* ============================================================
   MYNSU MOISSANITE PIECES (draft, Dec 25, 2026)
   Six 925 sterling silver pendants set with moissanite, made and shipped
   by MYNSU (partner dropshipping). On sale from Dec 25 at Josh's word
   ("go live with whatever we can go live with"). Aden at MYNSU confirmed
   on Dec 25 that all six are in stock and there's no minimum advertised
   price. live: false hides them again (then ?preview=moissanite shows them).
   - Prices are set so each sale keeps at least $20 (Josh's floor, Dec 25) if MYNSU's partner price
     is a full half of its Dec 25 retail, plus $9.99 shipping and 10%
     import charges. Revisit once the partner price list is visible.
   - Each piece is made in one metal on an adjustable 16-17.7 in chain, so
     the site offers no metal, chain, name or font choice. Romantic Token
     is the only piece with a choice: its stone size.
   - GIFT25 and multi-buy skip these pieces (the margin can't carry them).
   The checkout server (checkout-server/worker.js) holds the same table.
   ============================================================ */
window.PRICING.mynsu = {
  live: true,
  /* Suggested seasonal order-by date; holiday and transit delays can still occur. */
  valentine: { until: "2027-01-25T05:00:00Z", end: "2027-02-15T05:00:00Z", before: "For the best chance of Valentine’s Day delivery, order by January 24. Arrival is not guaranteed.", after: "New orders may arrive after Valentine’s Day." },
  shipping: "Estimated US delivery: 10–15 business days from order. Holidays and customs can add time.",
  pieces: {
    "mynsu-truelove":       { sku: "10464", name: "Truelove heart-cut necklace", metal: "sterling-silver", metalLabel: "925 sterling silver", price: 99 },
    "mynsu-inseparabile":   { sku: "11947", name: "Inseparabile double heart necklace", metal: "sterling-silver", metalLabel: "925 sterling silver", price: 109 },
    "mynsu-endear":         { sku: "10461", name: "Endear open heart necklace", metal: "sterling-silver", metalLabel: "925 sterling silver", price: 94 },
    "mynsu-heaven":         { sku: "11961", name: "Heaven winged heart necklace", metal: "gold-plated", metalLabel: "Gold-tone 925 sterling silver", price: 104 },
    "mynsu-lullaby":        { sku: "10463", name: "Lullaby moon and heart necklace", metal: "sterling-silver", metalLabel: "925 sterling silver", price: 114 },
    "mynsu-romantic-token": { sku: "10027", name: "Romantic Token solitaire necklace", metal: "sterling-silver", metalLabel: "925 sterling silver", carats: { "1": 59, "2": 72, "3": 99 } }
  }
};
(function (P) {
  var M = P.mynsu;
  P.isMynsu = function (style) { return !!M.pieces[style]; };
  /* preview: the flag is kept for the visit, so the cart can show the pieces too */
  P.mynsuOn = function () {
    if (M.live) return true;
    try {
      if (/[?&]preview=moissanite\b/.test(location.search)) sessionStorage.setItem("lirunelle_preview_moissanite", "1");
      return sessionStorage.getItem("lirunelle_preview_moissanite") === "1";
    } catch (e) { return /[?&]preview=moissanite\b/.test(location.search); }
  };
  var basePrice = P.priceFor;
  P.priceFor = function (style, metal, chain, carat) {
    var m = M.pieces[style];
    if (!m) return basePrice(style, metal, chain);
    return m.carats ? (m.carats[carat] || m.carats["2"]) : m.price;
  };
  var baseFrom = P.fromPrice;
  P.fromPrice = function (style) {
    var m = M.pieces[style];
    if (!m) return baseFrom(style);
    return m.carats ? Math.min.apply(null, Object.keys(m.carats).map(function (k) { return m.carats[k]; })) : m.price;
  };
  Object.keys(M.pieces).forEach(function (k) {
    P.styleNames[k] = M.pieces[k].name;
    P.styleFonts[k] = [];
    if (P.mynsuOn()) P.pricedStyles.push(k);
  });
})(window.PRICING);
