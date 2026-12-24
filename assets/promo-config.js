/* ============================================================
   PROMO CONFIG — the ONE place to set offers, timing and rules.
   Every percentage below is PROPOSED and pending Josh approval.
   ============================================================ */
window.PROMO_CONFIG = {
  // Off: Stripe Payment Links charge the listed price, so the site must not
  // promise discounts that checkout would not apply.
  enabled: false,

  // Welcome offer: every visitor unlocks the same best welcome offer
  // (via the inline welcome reveal or by finishing Heart Tap).
  bestOfferPercent: 10,
  bestOfferLabel: "10% off",

  // Gift boxes in the welcome reveal are unlabeled on purpose: the boxes do not
  // represent different prizes, and the reveal never claims odds or randomness.
  pickerOptionLabels: ["", "", ""],

  // Real time limit for the welcome offer, in minutes.
  offerMinutes: 15,

  // Heart Tap game
  game: {
    enabled: false,
    seconds: 18,
    // Only used when allowStacking is ON.
    gameOfferPercent: 5,
    gameOfferLabel: "5% off",
    gameOfferCode: ""
  },

  // Email signup offer (Josh: signing up for email updates unlocks 10% off)
  emailSignup: { enabled: false, percent: 10, label: "10% off", code: "" },

  // Multi-buy tiers: total quantity of engraved necklaces in the cart.
  multiBuy: {
    enabled: false,
    tiers: [ { qty: 2, percent: 5 }, { qty: 3, percent: 10 } ]   // 3 or more = 10%
  },

  // Bundle offer retired with the pendant. Kept disabled so cart logic cannot sell a pair.
  bogo: {
    enabled: false,
    buyProduct: "pendant",
    getProduct: "engraved",
    percent: 50,
    minutes: 15
  },

  // Optional add-on (upsell). Price not known: placeholder, not added to totals.
  giftPackaging: { enabled: false, priceLabel: "" },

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
