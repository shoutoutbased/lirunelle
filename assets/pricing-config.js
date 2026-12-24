/* ============================================================
   PRICING CONFIG. Change values here only.
   Dec 24, 2026: Josh approved pricing at 3 times the landed Jeweliful cost
   (piece + $6 shipping + $1 pouch), rounded up to end in 4 or 9:
     plated $14.90 -> $22.20 cost -> $69
     plated with birthstone $16.90 -> $24.20 -> $74
     925 sterling $19.90 -> $27.20 -> $84
     sterling with birthstone $21.90 -> $29.20 -> $89
   Price depends on the metal and whether the style has a birthstone.
   ============================================================ */
window.PRICING = {
  status: "approved",            // approved Dec 23, 2026
  statusLabel: "",
  currency: "USD",
  products: {
    engraved: { name: "Personalized Engraved Necklace", price: 69 }
  },
  /* One price per tier. Each tier needs its own Stripe payment link. */
  tiers: {
    plated:        { label: "Gold, rose gold or silver plated", price: 69 },
    platedStone:   { label: "Plated, with birthstone", price: 74 },
    sterling:      { label: "925 sterling silver", price: 84 },
    sterlingStone: { label: "925 sterling silver, with birthstone", price: 89 }
  },
  stoneStyles: ["birthstone-bar", "name-birthstone"],
  checkout: {
    /* Paste each Stripe payment link here (https://buy.stripe.com/...). */
    links: {
      plated: "https://buy.stripe.com/aFafZh3qE2PX1lQ3ird7q00",
      platedStone: "https://buy.stripe.com/aFafZhd1ecqx0hM2end7q01",
      sterling: "https://buy.stripe.com/00wcN54uI0HPc0ucT1d7q02",
      sterlingStone: "https://buy.stripe.com/6oU7sLbXa76d0hMaKTd7q03"
    },
    giftCardLink: "https://buy.stripe.com/4gMdR97GU6290hM2end7q04",
    giftCardPrice: 89,
    orderEmail: "",
    /* Promotion codes that exist in Stripe. Only one code applies per payment
       (Stripe takes one), and the cart shows the bigger saving. min is the
       order minimum Stripe checks for that code. */
    promoCodes: {
      GIFT25: { percent: 25, min: 0 },
      MULTI15: { percent: 15, min: 138 },
      MULTI20: { percent: 20, min: 207 }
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
window.PRICING.priceFor = function (style, metal) {
  return window.PRICING.tiers[window.PRICING.tierFor(style, metal)].price;
};
