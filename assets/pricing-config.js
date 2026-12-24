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
  /* Styles Jeweliful makes in only some fonts (catalog numbers). */
  styleFonts: {
    "name-necklace": [2, 11],
    /* NNB-ENG-SC offers 50 of the 53 catalog fonts; catalog font 5 is one it leaves out */
    "name-birthstone": [1,2,3,4,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,55,56,57,58,59,60]
  },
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
    giftCardLink: "https://buy.stripe.com/4gMdR97GU6290hM2end7q04",
    giftCardPrice: 89,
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
