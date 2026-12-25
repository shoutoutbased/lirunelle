/* ============================================================
   PRICING CONFIG. Change values here only.
   POST-AD-TEST DRAFT: proposed actual retail prices. Confirm current supplier
   costs and the coordinated checkout release before publishing.
   Keychains are made plated only, so they have no sterling price.
   The checkout server (checkout-server/worker.js) holds the same table, so
   Stripe always charges these amounts. Change both together.
   ============================================================ */
window.PRICING = {
  status: "proposed",            // do not deploy before post-ad-test approval
  statusLabel: "",
  currency: "USD",
  products: {
    engraved: { name: "Personalized Engraved Necklace", price: 57 }
  },
  /* Old tier prices, kept only for the gift card and older code paths. */
  tiers: {
    plated:        { label: "Gold, rose gold or silver plated", price: 57 },
    platedStone:   { label: "Plated, with birthstone", price: 60 },
    sterling:      { label: "925 sterling silver", price: 74 },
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
    "coin-keychain":         [32, null],
    "vertical-bar-keychain": [33, null],
    "rectangle-keychain":    [34, null],
    "heart-keychain":        [35, null],
    "coin-pendant":          [55, 69],
    "vertical-bar-pendant":  [55, 69],
    "disc":                  [55, 69],
    "rectangle-pendant":     [56, 72],
    "square":                [56, 72],
    "vertical-bar":          [56, 74],
    "heart-pendant":         [57, 74],
    "horizontal-bar":        [57, 74],
    "heart":                 [58, 76],
    "name-necklace":         [59, 79],
    "hebrew-name":           [60, 79],
    "birthstone-bar":        [60, 84],
    "name-birthstone":       [60, 89]
  },
  stoneStyles: ["birthstone-bar", "name-birthstone"],
  checkout: {
    /* Paste each Stripe payment link here (https://buy.stripe.com/...). */
    /* Piece payment links are off: they were made for the old tier prices,
       and every piece now has its own price, which only the checkout
       server charges. The gift card keeps its link. */
    links: {},
    /* Existing $74 gift cards remain honored for any piece as promised.
       Pause new sales until a new verified $89 payment link is ready.
       Deactivate the old Stripe link at the coordinated future cutover. */
    giftCardLink: "",
    giftCardPrice: 74,
    orderEmail: "josh@launchharbor.co",   /* Josh chose this as the business email, Dec 24 */
    /* Proposed automatic discounts. Verify each matching Stripe coupon before
       release; no manual code is advertised after the current ad test. */
    promoCodes: {
      MULTI10: { percent: 10, min: 0, auto: true },
      MULTI15: { percent: 15, min: 0, auto: true }
    },
    retiredCodes: ["GIFT25", "MULTI20"],
    multiBuy: [ { qty: 3, code: "MULTI15" }, { qty: 2, code: "MULTI10" } ],
    // Checkout rejects stale storefront versions, and vice versa.
    pricingVersion: "post-holiday-v1",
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
