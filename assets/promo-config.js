/* ============================================================
   PROMO CONFIG — the ONE place to set offers, timing and rules.
   Every percentage below is PROPOSED and pending Josh approval.
   ============================================================ */
window.PROMO_CONFIG = {
  enabled: true,
  proposedLabel: "Proposed · pending approval",

  // Welcome offer: every visitor unlocks the same best welcome offer
  // (via the inline welcome reveal or by finishing Heart Tap).
  bestOfferPercent: 10,
  bestOfferLabel: "10% off",
  bestOfferCode: "[CODE TBD]",

  // Gift boxes in the welcome reveal are unlabeled on purpose: the boxes do not
  // represent different prizes, and the reveal never claims odds or randomness.
  pickerOptionLabels: ["", "", ""],

  // Real time limit for the welcome offer, in minutes.
  offerMinutes: 15,

  // Heart Tap game
  game: {
    enabled: true,
    seconds: 18,
    // Only used when allowStacking is ON.
    gameOfferPercent: 5,
    gameOfferLabel: "5% off",
    gameOfferCode: "[GAME CODE TBD]"
  },

  // Email signup offer (Josh: signing up for email updates unlocks 10% off)
  emailSignup: { enabled: true, percent: 10, label: "10% off", code: "[EMAIL CODE TBD]" },

  // Multi-buy tiers: total quantity of pendants + engraved necklaces in the cart.
  multiBuy: {
    enabled: true,
    tiers: [ { qty: 2, percent: 5 }, { qty: 3, percent: 10 } ]   // 3 or more = 10%
  },

  // Bundle offer: buy a pendant, get the engraved necklace at a discount.
  bogo: {
    enabled: true,
    buyProduct: "pendant",
    getProduct: "engraved",
    percent: 50,                 // off one engraved necklace per pendant in the cart (50% beats the 5% two-item tier for a pendant + engraved pair)
    minutes: 15                  // its own real window, same length as the welcome offer
  },

  // Optional add-on (upsell). Price not known: placeholder, not added to totals.
  giftPackaging: { enabled: true, priceLabel: "[Price TBD]" },

  /* DISCOUNT COMBINATION RULE (default):
     - Order-level offers (welcome / Heart Tap / email signup) never stack with
       each other: only the single best one counts.
     - Bundle savings (multi-buy tier OR the bundle offer, whichever saves more)
       never stack with each other.
     - The best order-level offer MAY combine with the best bundle saving.
     - stackingMode: "best-single" = order-level offers don't stack with each other (default)
                     "stack"      = order-level offers add together (needs approval)
     - bundleCombinesWithOrderOffer: true (default) allows bundle + one order-level offer. */
  allowStacking: false,
  stackingMode: "best-single",
  bundleCombinesWithOrderOffer: true,

  autoShowPicker: true,
  excludedPages: [],
  storageKey: "lirunelle_promo_v1",
  cartKey: "lirunelle_cart_v1"
};
