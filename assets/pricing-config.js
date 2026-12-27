/* ============================================================
   PRICING CONFIG. Change values here only.
   New regular prices start Jan 4, 2027. Until then the GIFT25 introductory
   offer would apply automatically until the synchronized proposed cutoff Jan 4 at 05:00 UTC (midnight ET). Release date/cutoff must be approved together before deploying.
   Checkout Worker holds the same version and price table. Change together.
   ============================================================ */
window.PRICING = {
  status: "approved",            // approved Dec 23, 2026
  statusLabel: "",
  currency: "USD",
  products: {
    engraved: { name: "Personalized Engraved Necklace", price: 103 }
  },
  /* Old tier prices, kept only for the gift card and older code paths. */
  tiers: {
    plated:        { label: "Gold, rose gold or silver plated", price: 103 },
    platedStone:   { label: "Plated, with birthstone", price: 111 },
    sterling:      { label: "925 sterling silver", price: 123 },
    sterlingStone: { label: "925 sterling silver, with birthstone", price: 131 }
  },
  /* Extra for chains that cost more at Jeweliful (+$10 there). Keychains have no chain. */
  chainExtra: { figaro: 21, paperclip: 21 },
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
      "name-necklace": [2, 11], "two-initial-disc": [7],
      "coin-pendant": [], "vertical-bar-pendant": [], "rectangle-pendant": [], "heart-pendant": [],
      "coin-keychain": [], "vertical-bar-keychain": [], "rectangle-keychain": [], "heart-keychain": []
    };
  })(),
  /* Each style's price: [plated, 925 sterling]. null = not made in sterling.
     Raised $13 on Dec 26, 2026 at Josh's word ("raise the prices so
     everything with 50% off is at least 20"): at 50% off (40% for keychains)
     every piece, chain and metal still keeps $20 after Jeweliful's cost, $6
     shipping and Stripe's 2.9% + 30c. The intertwined initials disc keeps its
     launch price (no discounts apply to it). */
  stylePrices: {
    "coin-keychain":         [71, null],
    "vertical-bar-keychain": [73, null],
    "rectangle-keychain":    [75, null],
    "heart-keychain":        [77, null],
    "coin-pendant":          [92, 112],
    "vertical-bar-pendant":  [95, 115],
    "disc":                  [97, 117],
    "rectangle-pendant":     [99, 119],
    "square":                [99, 119],
    "vertical-bar":          [101, 121],
    "heart-pendant":         [102, 122],
    "horizontal-bar":        [103, 123],
    "heart":                 [105, 125],
    "name-necklace":         [107, 127],
    "hebrew-name":           [109, 129],
    "birthstone-bar":        [111, 131],
    "name-birthstone":       [115, 135],
    "two-initial-disc":       [43, 53],
    "leo-constellation":      [62, 72],
    "soulmate":               [62, 72],
    "hope":                   [62, 72],
    "moon-birthstone":        [66, 76]
  },
  stoneStyles: ["birthstone-bar", "name-birthstone"],
  checkout: {
    /* Paste each Stripe payment link here (https://buy.stripe.com/...). */
    /* Piece payment links are off: they were made for the old tier prices,
       and every piece now has its own price, which only the checkout
       server charges. New gift card sales are closed. */
    links: {},
    /* New gift-card purchases are closed; existing paid cards and redemption rights are honored. */
    giftCardSalesPaused: true,
    giftCardLink: "",
    giftCardPrice: 74,
    orderEmail: "josh@launchharbor.co",   /* Josh chose this as the business email, Dec 24 */
    /* Site-issued pricing rules. The Worker bakes the exact verified line prices;
       no Stripe coupon is needed, and the code is valid only on this storefront. */
    pricingVersion: "2027-flash-v5",
    flashStartsAt: "2026-12-26T09:45:00.000Z", // Fixed, matching checkout Worker UTC start; never automatically reset.
    introEndsAt: "2027-01-04T05:00:00.000Z",
    automaticSaleCode: "GIFT25",
    promoCodes: {
      GIFT25: { percent: 25, min: 0, intro: true },
      FLASH50: { percent: 50, keychainPercent: 40, min: 0, intro: true },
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
    "birthstone-bar", "hebrew-name", "name-necklace", "name-birthstone", "two-initial-disc",
    "moon-birthstone", "soulmate", "hope", "leo-constellation",
    "heart-pendant", "coin-pendant", "rectangle-pendant", "vertical-bar-pendant",
    "heart-keychain", "coin-keychain", "rectangle-keychain", "vertical-bar-keychain"],
  styleNames: {
    "horizontal-bar": "Horizontal bar necklace",
    "vertical-bar": "Vertical bar necklace",
    "disc": "Disc necklace",
    "two-initial-disc": "Intertwined initials disc necklace",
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
    "vertical-bar-keychain": "Vertical bar keychain",
    "moon-birthstone": "Moon necklace with birthstone",
    "soulmate": "Soulmate necklace",
    "hope": "Hope necklace",
    "leo-constellation": "Leo constellation necklace"
  },
  /* Fixed-design charms from Jeweliful's catalog (read Dec 26, 2026). Nothing
     is engraved: the moon takes a birth month, the two word pieces take one
     of Jeweliful's 5 lettering styles, and Leo has no choice. Jeweliful
     charges $14.90 ($16.90 for the moon), +$5 sterling, +$10 figaro or
     paperclip, plus $6 shipping. They stay out of the timed sales (GIFT25,
     FLASH50) so every sale keeps at least $20; multi-buy still counts them. */
  charms: {
    "moon-birthstone":   { sku: "FX104", month: true, size: "21.5 by 11.5 mm" },
    "soulmate":          { sku: "GW82", word: "Soulmate", variants: 5 },
    "hope":              { sku: "GW48", word: "Hope", variants: 5 },
    "leo-constellation": { sku: "FX195", size: "15 by 15 mm" }
  }
};
window.PRICING.isCharm = function (style) { return !!(window.PRICING.charms || {})[style]; };
// New catalog capabilities are independent of the unchanged legacy price version.
window.PRICING.charmsCapability = "jeweliful-charms-v1";
window.PRICING.charmsOn = function () { return window.PRICING.charmsVerified === true; };
window.PRICING.tierFor = function (style, metal) {
  var stone = window.PRICING.stoneStyles.indexOf(style) >= 0;
  var sterling = metal === "sterling-silver";
  return (sterling ? "sterling" : "plated") + (stone ? "Stone" : "");
};
window.PRICING.priceFor = function (style, metal, chain) {
  var P = window.PRICING, p = P.stylePrices[style];
  var extra = style !== "two-initial-disc" && String(style).indexOf("keychain") < 0 ? ((P.chainExtra || {})[chain] || 0) : 0;
  if (P.isCharm(style) && metal === "sterling-silver") extra += ({ figaro: 2, paperclip: 8 })[chain] || 0;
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
   price. While live is false there is no public URL preview or purchase bypass.
   - Regular prices are set conservatively pending verified actual partner cost.
   - Each piece is made in one metal on an adjustable 16-17.7 in chain, so
     the site offers no metal, chain, name or font choice. Romantic Token
     is the only piece with a choice: its stone size.
   - GIFT25 applies during the introductory period. Multi-buy excludes these pieces.
   The checkout server (checkout-server/worker.js) holds the same table.
   ============================================================ */
window.PRICING.mynsu = {
  live: false,
  /* Suggested seasonal order-by date; holiday and transit delays can still occur. */
  valentine: { until: "2027-01-25T05:00:00Z", end: "2027-02-15T05:00:00Z", before: "Order by January 24 for the best chance of Valentine’s Day delivery.", after: "New orders may arrive after Valentine’s Day." },
  shipping: "Estimated US delivery: 10–15 business days from order. Holidays and customs can add time.",
  pieces: {
    "mynsu-truelove":       { sku: "10464", name: "Truelove heart-cut necklace", metal: "sterling-silver", metalLabel: "925 sterling silver", price: 198 },
    "mynsu-inseparabile":   { sku: "11947", name: "Inseparabile double heart necklace", metal: "sterling-silver", metalLabel: "925 sterling silver", price: 218 },
    "mynsu-endear":         { sku: "10461", name: "Endear open heart necklace", metal: "sterling-silver", metalLabel: "925 sterling silver", price: 188 },
    "mynsu-heaven":         { sku: "11961", name: "Heaven winged heart necklace", metal: "gold-plated", metalLabel: "Gold-tone 925 sterling silver", price: 208 },
    "mynsu-lullaby":        { sku: "10463", name: "Lullaby moon and heart necklace", metal: "sterling-silver", metalLabel: "925 sterling silver", price: 228 },
    "mynsu-romantic-token": { sku: "10027", name: "Romantic Token solitaire necklace", metal: "sterling-silver", metalLabel: "925 sterling silver", carats: {"1":118,"2":144,"3":198} }
  }
};
(function (P) {
  var M = P.mynsu;
  P.isMynsu = function (style) { return !!M.pieces[style]; };
  /* Public purchase gate; never overridden by URL or session storage. */
  P.mynsuOn = function () { return M.live === true; };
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

/* Keep sale availability and date in one place. Exact per-unit cent rounding
   also matches the Worker for premium chains and all item quantities. */
window.PRICING.saleCodeAt = function (now) {
  var P = window.PRICING, t = now == null ? (P.saleClock ? P.saleClock() : Date.now()) : now;
  var start = Date.parse(P.checkout.flashStartsAt);
  if (Number.isFinite(start) && t >= start) return t < start + 86400000 ? "FLASH50" : "";
  return t < Date.parse(P.checkout.introEndsAt) ? "GIFT25" : "";
};
window.PRICING.saleEndAt = function (now) {
  var P = window.PRICING, start = Date.parse(P.checkout.flashStartsAt), code = P.saleCodeAt(now);
  return code === "FLASH50" ? start + 86400000 : code === "GIFT25" ? Math.min(Date.parse(P.checkout.introEndsAt), Number.isFinite(start) ? start : Infinity) : null;
};
window.PRICING.introActive = function (now) { return !!window.PRICING.saleCodeAt(now); };
window.PRICING.discountPercent = function (style, code) {
  var P = window.PRICING, rule = P.checkout.promoCodes[code];
  if (!rule || style === "two-initial-disc") return 0;
  if (P.isCharm && P.isCharm(style) && rule.intro) return 0;
  if (code === "FLASH50") return String(style).indexOf("mynsu-") === 0 ? 0 : String(style).indexOf("keychain") >= 0 ? rule.keychainPercent : rule.percent;
  return rule.percent;
};
window.PRICING.saleText = function (code) {
  return code === "FLASH50" ? "50% off selected necklaces and pendants, 40% off keychains" : code === "GIFT25" ? "25% off selected personalized jewelry" : "";
};
window.PRICING.discountUnit = function (amount, percent) { return Math.round(Math.round(amount * 100) * (100 - percent) / 100) / 100; };
