/* Lirunelle checkout server (Cloudflare Worker).
   Turns the whole cart into ONE Stripe Checkout Session, so mixed pieces pay
   together. Each style has its own price, held here on the server (never
   taken from the browser) and sent to Stripe as the line's amount. One
   discount at a time: the multi-buy discount (2 pieces 15%, 3 or more 20%,
   engraved pieces only) or the limited flash and manually entered coupon (eligible pieces only),
   whichever saves more. Discount is applied to authoritative line prices.

   Settings (Worker > Settings > Variables and Secrets):
     STRIPE_KEY   secret: a Stripe restricted key (never in this file)
   The old PRICE_* variables are no longer used and can be left or removed.
*/
const SITE = "https://lirunelle.com";
const ALLOWED_ORIGINS = [SITE, "https://www.lirunelle.com"];
/* Each style's price in cents: [plated, 925 sterling]. null = not made in
   sterling. Keep in step with assets/pricing-config.js. */
const STYLE_PRICES = {
  "coin-keychain": [7100, null], "vertical-bar-keychain": [7300, null], "rectangle-keychain": [7500, null], "heart-keychain": [7700, null],
  "coin-pendant": [9200, 11200], "vertical-bar-pendant": [9500, 11500], "disc": [9700, 11700], "rectangle-pendant": [9900, 11900],
  "square": [9900, 11900], "vertical-bar": [10100, 12100], "heart-pendant": [10200, 12200], "horizontal-bar": [10300, 12300],
  "heart": [10500, 12500], "name-necklace": [10700, 12700], "hebrew-name": [10900, 12900], "birthstone-bar": [11100, 13100],
  "name-birthstone": [11500, 13500], "two-initial-disc": [4300, 5300],
  "leo-constellation": [6200, 7200], "soulmate": [6200, 7200], "hope": [6200, 7200], "moon-birthstone": [6600, 7600],
  "initial-heart": [8000, null]
};
const STYLE_NAMES = {
  "coin-keychain": "Coin keychain", "vertical-bar-keychain": "Vertical bar keychain", "rectangle-keychain": "Rectangle keychain",
  "heart-keychain": "Heart keychain", "coin-pendant": "Coin pendant", "vertical-bar-pendant": "Vertical bar pendant", "disc": "Disc necklace",
  "rectangle-pendant": "Rectangle pendant", "square": "Square necklace", "vertical-bar": "Vertical bar necklace", "heart-pendant": "Heart pendant",
  "horizontal-bar": "Horizontal bar necklace", "heart": "Heart necklace", "name-necklace": "Name necklace", "hebrew-name": "Hebrew name necklace",
  "two-initial-disc": "Intertwined initials disc necklace", "initial-heart": "Double initial heart necklace", "birthstone-bar": "Bar with birthstone", "name-birthstone": "Name necklace with birthstone",
  "moon-birthstone": "Moon necklace with birthstone", "soulmate": "Soulmate necklace", "hope": "Hope necklace", "leo-constellation": "Leo constellation necklace"
};
/* Ready-to-ship moissanite; separate catalog capability, not discount-eligible. */
const MYNSU = {
  "mynsu-truelove": { sku: "10464", name: "Truelove heart-cut necklace", metal: "sterling-silver", cents: 9900 },
  "mynsu-inseparabile": { sku: "11947", name: "Inseparabile double heart necklace", metal: "sterling-silver", cents: 10900 },
  "mynsu-endear": { sku: "10461", name: "Endear open heart necklace", metal: "sterling-silver", cents: 9400 },
  "mynsu-heaven": { sku: "11961", name: "Heaven winged heart necklace", metal: "gold-tone-sterling", cents: 10400 },
  "mynsu-lullaby": { sku: "10463", name: "Lullaby moon and heart necklace", metal: "sterling-silver", cents: 11400 },
  "mynsu-romantic-token": { sku: "10027", name: "Romantic Token solitaire necklace", metal: "sterling-silver", carats: {"1":5900,"2":7200,"3":9900} }
};
const MYNSU_LIVE = true;
const MYNSU_CAPABILITY = 'mynsu-live-v1';
/* Fixed-design charms from Jeweliful's catalog: nothing is engraved. The moon
   takes a birth month, the word pieces one of Jeweliful's 5 lettering styles.
   Keep in step with PRICING.charms in assets/pricing-config.js. They stay out
   of the timed sales so every sale keeps at least $20. */
const CHARMS = {
  "moon-birthstone": { sku: "FX104", month: true },
  "soulmate": { sku: "GW82", variants: 5 },
  "hope": { sku: "GW48", variants: 5 },
  "leo-constellation": { sku: "FX195" }
};
const STYLES = Object.keys(STYLE_PRICES).concat(MYNSU_LIVE ? Object.keys(MYNSU) : []);
/* The fonts Jeweliful offers for each piece, by catalog number, read from
   each product's page in Jeweliful's catalog. Keep in step with styleFonts
   in assets/pricing-config.js. A name in any other font is refused, so it
   can't reach an order. Engrave Lab pendants and keychains have no
   confirmed fonts yet: picture orders only. Hebrew names have no font. */
const SCRIPT_FONTS = [];
for (let n = 1; n <= 60; n++) if ((n < 48 || n > 54) && n !== 5 && n !== 56 && n !== 60) SCRIPT_FONTS.push(n);
const STYLE_FONTS = {
  "horizontal-bar": SCRIPT_FONTS, "vertical-bar": SCRIPT_FONTS, "disc": SCRIPT_FONTS, "square": SCRIPT_FONTS,
  "heart": SCRIPT_FONTS, "birthstone-bar": SCRIPT_FONTS, "name-birthstone": SCRIPT_FONTS,
  "name-necklace": [2, 11], "two-initial-disc": [7]
};
function fontAllowed(style, font) {
  if (style === "hebrew-name") return true;
  const m = /^font-(\d+)$/.exec(font || "");
  return !!m && (STYLE_FONTS[style] || []).includes(Number(m[1]));
}
const METALS = ["gold-plated", "rose-gold-plated", "silver-plated", "sterling-silver"];
const CHAINS = ["cable", "box", "figaro", "paperclip"];
const LENGTHS = ["14", "16", "18", "20", "22", "24"];
/* Codes the shop offers, with what each takes off and the order minimum in
   cents that Stripe also checks. Only these are accepted. */
const LEGACY_VERSION = "2027-flash-v5";
const PREVIOUS_FLASH_START_ISO = "2026-12-26T09:45:00.000Z";
const PREVIOUS_FLASH_END = Date.parse(PREVIOUS_FLASH_START_ISO) + 86400000;
const PRICING_VERSION = "2027-flash-v6";
const INTRO_END = Date.parse("2027-01-04T05:00:00.000Z");
/* Coordinated release: one exact UTC instant; never auto-reset. Null disables
   the flash; manual coupon and ordinary regular/multi-buy prices remain. */
const FLASH_START_ISO = "2026-12-27T17:05:00.000Z";
const FLASH_START = Date.parse(FLASH_START_ISO);
const FLASH_END = FLASH_START + 86400000;
function saleCodeAt(now) {
  return Number.isFinite(FLASH_START) && now >= FLASH_START && now < FLASH_END ? "FLASH50" : "";
}
function saleEndAt(now) {
  const sale = saleCodeAt(now);
  return sale === "FLASH50" ? FLASH_END : null;
}
const CODES = { GIFT25: { percent: 25, typed: true }, FLASH50: { percent: 50, keychainPercent: 40, premiumSterlingPercent: 35, typed: true }, MULTI15: { percent: 15 }, MULTI20: { percent: 20 } };
function discountPercent(style, code, metal, chain) {
  if (!code || !CODES[code] || style === "two-initial-disc" || style.startsWith("mynsu-")) return 0;
  if (CHARMS[style] && CODES[code].typed) return 0;
  if (code === "FLASH50") return style.includes("keychain") ? CODES[code].keychainPercent : metal === "sterling-silver" && (chain === "figaro" || chain === "paperclip") ? CODES[code].premiumSterlingPercent : CODES[code].percent;
  return CODES[code].percent;
}
function legacyCompatible(now) { return now >= PREVIOUS_FLASH_END && Number.isFinite(FLASH_START) && now < FLASH_START; }
const MAX_PIECES = 9;
const COUPLES_CAPABILITY = "couples-v1";
function couplesAvailable(now) { return Number.isFinite(FLASH_END) && now >= FLASH_END; }
function couplesLine(l) { return ["name-necklace","hebrew-name","two-initial-disc"].includes(l.style); }
function couplesEligible(lines, now, enabled) {
  return enabled && couplesAvailable(now) && lines.reduce((n,l)=>n+l.qty,0) === 2 && lines.every(couplesLine) && lines.some(l=>l.style === "two-initial-disc");
}

function cors(origin) {
  const ok = ALLOWED_ORIGINS.includes(origin) ? origin : SITE;
  return { "Access-Control-Allow-Origin": ok, "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Vary": "Origin" };
}
function json(body, status, origin) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...cors(origin) } });
}
/* ---------- campaign labels and paid-order checks ----------
   Campaign labels come from the shopper's browser, so they are cleaned
   again here: short lowercase words only, no @, no long digit runs (click
   or ad IDs), four known keys. Same rule as assets/pixels.js. */
function campaignLabel(v) {
  v = String(v == null ? "" : v).trim().toLowerCase().replace(/[\s+]+/g, "_");
  return /^[a-z0-9][a-z0-9_.-]{0,39}$/.test(v) && !/\d{6,}/.test(v) ? v : "";
}
function cleanAttribution(a) {
  if (!a || typeof a !== "object" || Array.isArray(a)) return null;
  const out = {};
  for (const k of ["source", "medium", "campaign", "content"]) { const v = campaignLabel(a[k]); if (v) out[k] = v; }
  return out.source ? out : null;
}
/* The thank-you page proves it started this checkout with an HMAC of the
   Stripe session ID, keyed from the Worker's own Stripe key, so no extra
   secret is needed and guessed IDs are refused before Stripe is asked. */
const SESSION_ID_RE = /^cs_(?:live|test)_[A-Za-z0-9_-]{10,200}$/;
const RECEIPT_VERSION = "3";
async function receiptProof(env, id) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode("lirunelle-receipt-key:" + env.STRIPE_KEY), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode("lirunelle-receipt-v3:" + id));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}
function sameProof(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
/* Answers only paid / pending / invalid / unavailable, plus the paid total.
   Never returns the customer's name, email, address or engraving. */
async function purchaseStatus(env, body) {
  const id = body && body.session_id, proof = body && body.proof;
  if (typeof id !== "string" || !SESSION_ID_RE.test(id) || typeof proof !== "string" || !/^[a-f0-9]{64}$/.test(proof)) return { status: "invalid" };
  if (!sameProof(await receiptProof(env, id), proof)) return { status: "invalid" };
  let session;
  try { session = await stripe(env, "GET", "checkout/sessions/" + encodeURIComponent(id)); }
  catch (e) { return { status: "unavailable" }; }
  const meta = session.metadata || {}, ageMs = Date.now() - Number(session.created) * 1000;
  if (session.id !== id || meta.receipt_v !== RECEIPT_VERSION || !(ageMs >= 0 && ageMs < 3 * 86400000)) return { status: "invalid" };
  if (session.mode !== "payment" || session.status !== "complete" || session.payment_status !== "paid" || session.currency !== "usd" ||
      !Number.isSafeInteger(session.amount_total) || session.amount_total <= 0 || String(session.amount_total) !== meta.quoted_amount_cents) return { status: "pending" };
  return { status: "paid", amount_cents: session.amount_total, currency: "USD" };
}
/* Whether the Stripe key may read checkout sessions (needed for paid-order
   checks). Answers true or false only; asked at most every 10 minutes. */
let readCheck = { at: 0, ok: null };
async function receiptReadable(env) {
  if (readCheck.ok !== null && Date.now() - readCheck.at < 600000) return readCheck.ok;
  let ok = false;
  try { await stripe(env, "GET", "checkout/sessions?limit=1"); ok = true; } catch (e) { ok = false; }
  readCheck = { at: Date.now(), ok };
  return ok;
}
const METAL_NAMES = { "gold-tone-sterling": "Gold-tone 925 sterling silver", "gold-plated": "gold plated", "rose-gold-plated": "rose gold plated", "silver-plated": "silver plated", "sterling-silver": "925 sterling silver" };
/* Figaro and paperclip chains cost $10 more at Jeweliful, so they cost $21
   more here: at 50% off that still covers the $10. Keep in step with
   chainExtra in assets/pricing-config.js. */
const CHAIN_EXTRA = { figaro: 2100, paperclip: 2100 };
function chainExtra(style, chain) { return style === "two-initial-disc" || style === "initial-heart" || style.includes("keychain") ? 0 : (CHAIN_EXTRA[chain] || 0); }
function centsFor(style, metal, chain, carat) {
  const m = MYNSU[style];
  if (m) return metal !== m.metal ? 0 : m.carats ? (m.carats[carat] || 0) : m.cents;
  const p = STYLE_PRICES[style];
  if (!p) return 0;
  const base = metal === "sterling-silver" ? (p[1] || 0) : p[0];
  return base ? base + chainExtra(style, chain) : 0;
}
function clean(s, max) { return String(s == null ? "" : s).replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, max); }

// Keep in parity with assets/hebrew-input.js. Exact Hebrew letters and single
// inter-word spaces; no normalization, unsupported marks, or silent truncation.
function validHebrewName(text) {
  return typeof text === "string" && /^[\u05D0-\u05EA]+(?: [\u05D0-\u05EA]+)*(?![\s\S])/.test(text) && text.replace(/ /g, "").length <= 10;
}
function readLines(raw) {
  if (!Array.isArray(raw) || !raw.length || raw.length > MAX_PIECES) throw new Error("cart");
  let pieces = 0;
  const lines = raw.map((l) => {
    const qty = Math.max(1, Math.min(MAX_PIECES, parseInt(l && l.qty, 10) || 1));
    pieces += qty;
    if (!MYNSU_LIVE && l && typeof l.style === 'string' && l.style.startsWith('mynsu-')) throw new Error('unavailable');
    const style = STYLES.includes(l.style) ? l.style : null;
    const metal = METALS.includes(l.metal) || (style === "mynsu-heaven" && l.metal === "gold-tone-sterling") ? l.metal : null;
    /* Strict exact-Hebrew checking applies to carts from the new reviewed
       editor. The live site doesn't send hebrewReviewed yet, so its Hebrew
       orders keep the earlier cleaning instead of being refused. */
    const reviewedHebrew = style === "hebrew-name" && l.hebrewReviewed === "hebrew-v1";
    if (reviewedHebrew && (l.design || !validHebrewName(l.name))) throw new Error("hebrew_name");
    const name = reviewedHebrew ? l.name : clean(l.name, 12);
    const gem = style && MYNSU[style];
    if (gem) {
      const carat = gem.carats ? String(l.carat || "") : "";
      if (metal !== gem.metal || (gem.carats && !gem.carats[carat]) || (!gem.carats && l.carat) || l.name || l.giftMessage || l.design || l.font || l.firstInitial || l.secondInitial || l.chainStyle !== "cable" || String(l.chainLength) !== "16") throw new Error("line");
      return { qty, style, metal, name: "", chain: "cable", length: "16", font: "", month: "", gift: clean(l.giftMessage, 200), picture: false, carat, mynsu: true };
    }
    const charm = style && CHARMS[style];
    if (charm) {
      const month = String(l.birthMonth || ""), variant = String(l.variant || "");
      if (!metal || !CHAINS.includes(l.chainStyle) || !LENGTHS.includes(String(l.chainLength)) || l.design ||
          (charm.month && !/^(1[0-2]|[1-9])$/.test(month)) || (charm.variants && !/^[1-5]$/.test(variant))) throw new Error("line");
      return { qty, style, metal, name: "", chain: l.chainStyle, length: String(l.chainLength), font: "", month: charm.month ? month : "", variant: charm.variants ? variant : "", gift: clean(l.giftMessage, 200), picture: false, charm: true };
    }
    if (style === "two-initial-disc") {
      if (!metal || l.chainStyle !== "cable" || !LENGTHS.includes(String(l.chainLength)) || l.font !== "font-7" || l.design || !/^[A-Za-z]$/.test(l.firstInitial || "") || !/^[A-Za-z]$/.test(l.secondInitial || "")) throw new Error("initials");
      const firstInitial = l.firstInitial.toUpperCase(), secondInitial = l.secondInitial.toUpperCase();
      return { qty, style, metal, name: firstInitial + secondInitial, firstInitial, secondInitial, chain: "cable", length: String(l.chainLength), font: "font-7", month: "", gift: clean(l.giftMessage, 200), picture: false };
    }
    /* Teelaunch's heart: two initials with a heart between, stainless steel in
       a gold, rose gold or silver finish, on its own 17 in chain + 3 in extension. */
    if (style === "initial-heart") {
      if (!metal || metal === "sterling-silver" || l.chainStyle !== "adjustable" || String(l.chainLength) !== "17" || l.font || l.design || !/^[A-Za-z]$/.test(l.firstInitial || "") || !/^[A-Za-z]$/.test(l.secondInitial || "")) throw new Error("initials");
      const firstInitial = l.firstInitial.toUpperCase(), secondInitial = l.secondInitial.toUpperCase();
      return { qty, style, metal, name: firstInitial + secondInitial, firstInitial, secondInitial, chain: "adjustable", length: "17", font: "", month: "", gift: "", picture: false };
    }
    if (style === "name-birthstone" && l.chainStyle !== "cable") throw new Error("chain_unavailable");
    if (!style || !metal || (!name && l.design !== "picture")) throw new Error("line");
    if (!centsFor(style, metal, "cable")) throw new Error("metal");
    const font = clean(l.font, 10).replace(/[^a-z0-9-]/gi, "");
    if (l.design !== "picture" && !fontAllowed(style, font)) throw new Error("font");
    return {
      qty, style, metal, name,
      chain: CHAINS.includes(l.chainStyle) ? l.chainStyle : "cable",
      length: LENGTHS.includes(String(l.chainLength)) ? String(l.chainLength) : "18",
      font: l.design === "picture" ? "" : font,
      month: /^(1[0-2]|[1-9])$/.test(String(l.birthMonth || "")) ? String(l.birthMonth) : "",
      gift: clean(l.giftMessage, 200),
      picture: l.design === "picture"
    };
  });
  if (pieces > MAX_PIECES) throw new Error("count");
  return { lines, pieces };
}

/* One offer per cart; all offers exclude fixed-price supplier and introductory pieces. The Worker owns both the date and the discounted unit cents. */
function pricedUnit(l, code) {
  const base = centsFor(l.style, l.metal, l.chain, l.carat);
  if (!base) throw new Error("price");
  if (!code || l.mynsu) return base;
  if (code === "COUPLES") return l.style === "two-initial-disc" ? base - 400 : couplesLine(l) ? Math.round(base * 85 / 100) : base;
  return Math.round(base * (100 - discountPercent(l.style, code, l.metal, l.chain)) / 100);
}
function quote(lines, typed, now = Date.now(), couplesEnabled = false) {
  const t = String(typed || "").trim().toUpperCase();
  const sale = saleCodeAt(now);
  if (t && t !== "GIFT25" && t !== "FLASH50") throw new Error("promo_invalid");
  if (t === "FLASH50" && sale !== "FLASH50") throw new Error("promo_ended");
  const count = lines.filter(l => !l.mynsu && l.style !== "two-initial-disc").reduce((n,l) => n + l.qty, 0);
  const auto = count >= 3 ? "MULTI20" : count >= 2 ? "MULTI15" : "";
  const subtotal = lines.reduce((n,l) => n + l.qty * pricedUnit(l, ""), 0);
  const totalFor = code => lines.reduce((n,l) => n + l.qty * pricedUnit(l, code), 0);
  const candidates = [sale, t === "GIFT25" ? t : "", auto, couplesEligible(lines, now, couplesEnabled) ? "COUPLES" : ""].filter(Boolean);
  let code = "", best = subtotal;
  for (const candidate of candidates) { const amount = totalFor(candidate); if (amount < best) { best = amount; code = candidate; } }
  return { code, subtotal_cents: subtotal, amount_cents: totalFor(code) };
}

async function stripe(env, method, path, form) {
  const res = await fetch("https://api.stripe.com/v1/" + path, {
    method,
    headers: { Authorization: "Bearer " + env.STRIPE_KEY, "Content-Type": "application/x-www-form-urlencoded" },
    body: form ? form.toString() : undefined
  });
  const data = await res.json();
  if (!res.ok) throw new Error("stripe:" + ((data.error && data.error.code) || res.status));
  return data;
}

/* Teelaunch's heart is stainless steel with a coloured finish, not plating. */
function metalLabel(style, metal) {
  if (style === "initial-heart") return ({ "gold-plated": "gold finish", "rose-gold-plated": "rose gold finish", "silver-plated": "silver finish" }[metal] || "") + " stainless steel";
  return METAL_NAMES[metal];
}
/* The Jeweliful product to order, where it isn't obvious from the style. */
function skuFor(l) {
  if (l.mynsu) return "MYNSU " + MYNSU[l.style].sku + (l.carat ? " " + l.carat + "ct" : "");
  if (l.style === "two-initial-disc") return "Jeweliful LI-DY10-D001159";
  if (l.charm) return "Jeweliful " + CHARMS[l.style].sku + (l.variant ? " (Style " + l.variant + ")" : "");
  if (l.style === "initial-heart") return "Teelaunch Double Initial Heart Necklace";
  if (l.style === "hebrew-name") return "Jeweliful NN-CL-HEB";
  if (l.style === "name-necklace") return l.font === "font-11" ? "Jeweliful NN11" : "Jeweliful NN2";
  if (l.style === "name-birthstone") return "Jeweliful NNB-ENG-SC";
  return "";
}
function describe(l) {
  if (l.mynsu) return [MYNSU[l.style].name, METAL_NAMES[l.metal], l.carat ? l.carat + " ct equivalent" : "", l.qty > 1 ? "x" + l.qty : "", skuFor(l), "order from MYNSU"].filter(Boolean).join(", ");
  if (l.charm) return [STYLE_NAMES[l.style], l.variant ? "lettering style " + l.variant : "", METAL_NAMES[l.metal], l.chain + " " + l.length + "in", l.month ? "birth month " + l.month : "", l.qty > 1 ? "x" + l.qty : "", skuFor(l), "nothing engraved"].filter(Boolean).join(", ");
  if (l.style === "initial-heart") return ["First initial: " + l.firstInitial, "Second initial: " + l.secondInitial, "heart between", metalLabel(l.style, l.metal), "17in chain + 3in extension", skuFor(l), "order from Teelaunch", l.qty > 1 ? "x" + l.qty : ""].filter(Boolean).join(", ");
  if (l.style === "two-initial-disc") return ["First initial: " + l.firstInitial, "Second initial: " + l.secondInitial, "two-initial disc pendant", METAL_NAMES[l.metal], "cable " + l.length + "in", "Jeweliful catalog font 7", skuFor(l), l.qty > 1 ? "x" + l.qty : ""].filter(Boolean).join(", ");
  return [l.name || "Picture", l.style.replace(/-/g, " "), l.metal.replace(/-/g, " "), l.chain + " " + l.length + "in", l.font && l.style !== "hebrew-name" ? "Jeweliful catalog font " + l.font.replace("font-", "") : "", l.month ? "month " + l.month : "", l.qty > 1 ? "x" + l.qty : "", skuFor(l)].filter(Boolean).join(", ");
}

/* Customer-facing confirmation must not expose internal partner SKUs, catalog
   font numbers or fulfillment instructions. Keep describe() exclusively for
   private order metadata; echo only the shopper's actual customization. */
function describeForCustomer(l) {
  const qty = l.qty > 1 ? "x" + l.qty : "";
  const metal = METAL_NAMES[l.metal];
  if (l.mynsu) return [MYNSU[l.style].name, metal, l.carat ? l.carat + " ct equivalent moissanite" : "lab-created moissanite", "adjustable 16–17.7 in", qty].filter(Boolean).join(", ");
  if (l.style === "two-initial-disc") return [STYLE_NAMES[l.style], "First initial: " + l.firstInitial, "Second initial: " + l.secondInitial, metal, "cable " + l.length + " in", qty].filter(Boolean).join(", ");
  if (l.style === "initial-heart") return [STYLE_NAMES[l.style], "First initial: " + l.firstInitial, "Second initial: " + l.secondInitial, metalLabel(l.style, l.metal), "17 in chain + 3 in extension", qty].filter(Boolean).join(", ");
  if (l.charm) return [STYLE_NAMES[l.style], l.variant ? "Lettering style " + l.variant : "", metal, l.chain + " " + l.length + " in", l.month ? "Birth month: " + l.month : "", qty].filter(Boolean).join(", ");
  return [STYLE_NAMES[l.style], l.picture ? "Picture engraving" : "Name: " + l.name, metal, l.style.includes("keychain") ? "" : l.chain + " " + l.length + " in", l.month && (l.style === "name-birthstone" || l.style === "birthstone-bar") ? "Birth month: " + l.month : "", qty].filter(Boolean).join(", ");
}

async function createSession(env, body) {
  const now = Date.now();
  const acceptedVersion = body.pricing_version;
  if (acceptedVersion !== PRICING_VERSION && !(acceptedVersion === LEGACY_VERSION && legacyCompatible(now))) throw new Error("pricing_version");
  if (acceptedVersion === LEGACY_VERSION && body.code) throw new Error("pricing_version");
  const { lines, pieces } = readLines(body.lines);
  if (lines.some(l => l.mynsu) && (acceptedVersion !== PRICING_VERSION || body.catalog_capability !== MYNSU_CAPABILITY)) throw new Error("unavailable");
  const couplesEnabled = acceptedVersion === PRICING_VERSION && body.couples_capability === COUPLES_CAPABILITY;
  const q = quote(lines, body.code, now, couplesEnabled);
  if (!Number.isInteger(body.expected_amount_cents) || body.expected_amount_cents !== q.amount_cents)
    throw new Error("amount_mismatch");
  const form = new URLSearchParams();
  form.set("mode", "payment");
  form.set("success_url", SITE + "/thanks.html?session_id={CHECKOUT_SESSION_ID}");
  form.set("cancel_url", SITE + "/cart.html");
  form.set("shipping_address_collection[allowed_countries][0]", "US");
  form.set("phone_number_collection[enabled]", "false");
  form.set("allow_promotion_codes", "false");
  /* Group lines that share a style and metal, so Stripe shows one row each. */
  const rows = {};
  lines.forEach((l) => {
    const extra = chainExtra(l.style, l.chain) ? l.chain : "";
    const k = l.style + "|" + l.metal + "|" + extra + "|" + (l.carat || "");
    rows[k] = rows[k] || { style: l.style, metal: l.metal, chain: extra, carat: l.carat || "", mynsu: !!l.mynsu, qty: 0 }; rows[k].qty += l.qty;
  });
  const code = q.code;
  let i = 0;
  for (const r of Object.values(rows)) {
    const cents = pricedUnit(r, code);
    const label = r.mynsu
      ? MYNSU[r.style].name + ", " + METAL_NAMES[r.metal] + (r.carat ? ", " + r.carat + " ct equivalent moissanite" : ", moissanite")
      : STYLE_NAMES[r.style] + ", " + metalLabel(r.style, r.metal) + (r.chain ? ", " + r.chain + " chain" : "");
    const percent = r.mynsu ? 0 : discountPercent(r.style, code, r.metal, r.chain);
    const title = label + (code === "COUPLES" ? (r.style === "two-initial-disc" ? " ($4 pair saving)" : " (15% pair saving)") : percent ? " (" + percent + "% off)" : "");
    form.set(`line_items[${i}][price_data][currency]`, "usd");
    form.set(`line_items[${i}][price_data][unit_amount]`, String(cents));
    form.set(`line_items[${i}][price_data][product_data][name]`, title);
    form.set(`line_items[${i}][quantity]`, String(r.qty));
    i++;
  }
  /* Exact private fulfillment details travel with the payment metadata. */
  lines.forEach((l, k) => {
    form.set(`metadata[piece_${k + 1}]`, describe(l).slice(0, 480));
    /* The font as Jeweliful's catalog numbers it (its order page shows
       "Catalog font N"). Its product-page picker counts only that product's
       fonts, so the "Font N" there can be a different number. */
    if (l.font && l.style !== "hebrew-name") form.set(`metadata[catalog_font_${k + 1}]`, l.font.replace("font-", ""));
    if (l.gift) form.set(`metadata[gift_note_${k + 1}]`, l.gift.slice(0, 480));
  });
  form.set("metadata[pieces]", String(pieces));
  const summary = lines.map((l, k) => (k + 1) + ". " + describeForCustomer(l)).join("\n");
  form.set("custom_text[submit][message]", ("Your order: " + summary).slice(0, 1200));
  form.set("payment_intent_data[description]", ("Lirunelle order: " + lines.map((l) => l.mynsu ? MYNSU[l.style].name : l.charm ? STYLE_NAMES[l.style] : l.name || "Picture").join(", ")).slice(0, 1000));
  if (code) form.set("metadata[discount]", code + " on eligible personalized pieces only");
  form.set("metadata[pricing_version]", acceptedVersion);
  form.set("metadata[quoted_amount_cents]", String(q.amount_cents));
  form.set("metadata[receipt_v]", RECEIPT_VERSION);
  const campaign = cleanAttribution(body.attribution);
  if (campaign) for (const [k, v] of Object.entries(campaign)) {
    form.set(`metadata[marketing_${k}]`, v);
    form.set(`payment_intent_data[metadata][marketing_${k}]`, v);
  }
  // Recheck the clock just before calling Stripe, and fail closed on mismatch.
  const beforeStripe = Date.now();
  if (acceptedVersion === LEGACY_VERSION && !legacyCompatible(beforeStripe)) throw new Error("pricing_version");
  const updated = quote(lines, body.code, beforeStripe, couplesEnabled);
  if (updated.code !== q.code || updated.amount_cents !== q.amount_cents) throw new Error("amount_mismatch");
  const session = await stripe(env, "POST", "checkout/sessions", form);
  if (!session.url || !/^https:\/\/checkout\.stripe\.com\//.test(session.url) ||
      session.currency !== "usd" || session.amount_total !== q.amount_cents) {
    // Do not deliver an unverified or incorrectly priced session.
    if (session.id && /^cs_(?:live|test)_[A-Za-z0-9_]+$/.test(session.id)) {
      try { await stripe(env, "POST", "checkout/sessions/" + session.id + "/expire", new URLSearchParams()); } catch (_) {}
    }
    throw new Error("amount_mismatch");
  }
  const result = { url: session.url, code, amount_cents: q.amount_cents, pricing_version: acceptedVersion };
  // Optional extra for the thank-you page; checkout never depends on it.
  if (SESSION_ID_RE.test(session.id || "")) {
    try { const proof = await receiptProof(env, session.id); result.session_id = session.id; result.receipt_proof = proof; } catch (e) {}
  }
  return result;

}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
    const url = new URL(request.url);
    if (url.pathname === "/health") {
      const now = Date.now();
      const common = { ok: true, key: !!env.STRIPE_KEY, prices: true, pricing: "per-style", server_time_ms: now, mynsuLive: MYNSU_LIVE && url.searchParams.get("catalog_capability") === MYNSU_CAPABILITY, catalog_capability: MYNSU_LIVE && url.searchParams.get("catalog_capability") === MYNSU_CAPABILITY ? MYNSU_CAPABILITY : null, initials_live: true };
      // Previously cached v5 storefronts stay compatible at regular prices until the new start.
      if (url.searchParams.get("pricing_version") === LEGACY_VERSION && legacyCompatible(now)) {
        return json({ ...common, pricing_version: LEGACY_VERSION, intro_active: false, intro_ends_at: null, legacy_ends_at: new Date(INTRO_END).toISOString(), flash_starts_at: PREVIOUS_FLASH_START_ISO, flash_ends_at: new Date(PREVIOUS_FLASH_END).toISOString(), sale_code: "", necklace_percent: 0, keychain_percent: 0 }, 200, origin);
      }
      const sale = saleCodeAt(now), end = saleEndAt(now);
      const couplesClient = url.searchParams.get("couples_capability") === COUPLES_CAPABILITY;
      return json({ ...common, couples_capability: couplesClient ? COUPLES_CAPABILITY : null, couples_active: couplesClient && couplesAvailable(now), pricing_version: PRICING_VERSION, manual_promo: true, intro_active: !!sale, intro_ends_at: end ? new Date(end).toISOString() : null,
        legacy_ends_at: new Date(INTRO_END).toISOString(), flash_starts_at: Number.isFinite(FLASH_START) ? new Date(FLASH_START).toISOString() : null,
        flash_ends_at: Number.isFinite(FLASH_END) ? new Date(FLASH_END).toISOString() : null, sale_code: sale,
        necklace_percent: sale ? discountPercent("name-necklace", sale) : 0, keychain_percent: sale ? discountPercent("coin-keychain", sale) : 0, premium_sterling_percent: sale ? discountPercent("name-necklace", sale, "sterling-silver", "figaro") : 0 }, 200, origin);
    }
    if (url.pathname === "/receipt-check" && request.method === "GET") {
      return json({ ok: true, key: !!env.STRIPE_KEY, can_read_sessions: env.STRIPE_KEY ? await receiptReadable(env) : false }, 200, origin);
    }
    if (url.pathname === "/purchase-status" && request.method === "POST") {
      if (!ALLOWED_ORIGINS.includes(origin)) return json({ error: "origin" }, 403, origin);
      if (!env.STRIPE_KEY) return json({ status: "unavailable" }, 200, origin);
      let pbody;
      try { pbody = await request.json(); } catch (e) { return json({ status: "invalid" }, 400, origin); }
      return json(await purchaseStatus(env, pbody || {}), 200, origin);
    }
    if (url.pathname !== "/checkout" || request.method !== "POST") return json({ error: "not_found" }, 404, origin);
    if (!ALLOWED_ORIGINS.includes(origin)) return json({ error: "origin" }, 403, origin);
    if (!env.STRIPE_KEY) return json({ error: "not_set_up" }, 503, origin);
    let body;
    try { body = await request.json(); } catch (e) { return json({ error: "bad_json" }, 400, origin); }
    try {
      return json(await createSession(env, body || {}), 200, origin);
    } catch (e) {
      const m = String(e && e.message || "error");
      return json({ error: m.startsWith("stripe:") ? "stripe" : m }, m.startsWith("stripe:") ? 502 : 400, origin);
    }
  }
};
