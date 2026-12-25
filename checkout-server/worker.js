/* Lirunelle checkout server (Cloudflare Worker).
   Turns the whole cart into ONE Stripe Checkout Session, so mixed pieces pay
   together. Each style has its own price, held here on the server (never
   taken from the browser) and sent to Stripe as the line's amount. One
   discount at a time: proposed post-test multi-buy (2 pieces 10%, 3 or more
   15%, any mix). This release must be coordinated with Stripe and Pages.

   Settings (Worker > Settings > Variables and Secrets):
     STRIPE_KEY   secret: a Stripe restricted key (never in this file)
   The old PRICE_* variables are no longer used and can be left or removed.
*/
import { sanitizeAttribution } from "../assets/attribution-rules.js";
const PRICING_VERSION = "post-holiday-v1";
const SITE = "https://lirunelle.com";
const ALLOWED_ORIGINS = [SITE, "https://www.lirunelle.com"];
/* Each style's price in cents: [plated, 925 sterling]. null = not made in
   sterling. Keep in step with assets/pricing-config.js. */
const STYLE_PRICES = {
  "coin-keychain": [3200, null], "vertical-bar-keychain": [3300, null], "rectangle-keychain": [3400, null], "heart-keychain": [3500, null],
  "coin-pendant": [5500, 6900], "vertical-bar-pendant": [5500, 6900], "disc": [5500, 6900], "rectangle-pendant": [5600, 7200],
  "square": [5600, 7200], "vertical-bar": [5600, 7400], "heart-pendant": [5700, 7400], "horizontal-bar": [5700, 7400],
  "heart": [5800, 7600], "name-necklace": [5900, 7900], "hebrew-name": [6000, 7900], "birthstone-bar": [6000, 8400],
  "name-birthstone": [6000, 8900]
};
const STYLE_NAMES = {
  "coin-keychain": "Coin keychain", "vertical-bar-keychain": "Vertical bar keychain", "rectangle-keychain": "Rectangle keychain",
  "heart-keychain": "Heart keychain", "coin-pendant": "Coin pendant", "vertical-bar-pendant": "Vertical bar pendant", "disc": "Disc necklace",
  "rectangle-pendant": "Rectangle pendant", "square": "Square necklace", "vertical-bar": "Vertical bar necklace", "heart-pendant": "Heart pendant",
  "horizontal-bar": "Horizontal bar necklace", "heart": "Heart necklace", "name-necklace": "Name necklace", "hebrew-name": "Hebrew name necklace",
  "birthstone-bar": "Bar with birthstone", "name-birthstone": "Name necklace with birthstone"
};
const STYLES = Object.keys(STYLE_PRICES);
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
  "name-necklace": [2, 11]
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
const CODES = { MULTI10: { percent: 10 }, MULTI15: { percent: 15 } };
const MAX_PIECES = 9;

function cors(origin) {
  const ok = ALLOWED_ORIGINS.includes(origin) ? origin : SITE;
  return { "Access-Control-Allow-Origin": ok, "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Vary": "Origin" };
}
function json(body, status, origin) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...cors(origin) } });
}
function hex(bytes) { return Array.from(bytes, x => x.toString(16).padStart(2, "0")).join(""); }
async function hashProof(value) {
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))));
}
function equalProof(left, right) {
  if (typeof left !== "string" || typeof right !== "string" || left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i++) diff |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return diff === 0;
}
const METAL_NAMES = { "gold-plated": "gold plated", "rose-gold-plated": "rose gold plated", "silver-plated": "silver plated", "sterling-silver": "925 sterling silver" };
/* Figaro and paperclip chains cost $10 more at Jeweliful, so they cost $10
   more here. Keep in step with chainExtra in assets/pricing-config.js. */
const CHAIN_EXTRA = { figaro: 1000, paperclip: 1000 };
function chainExtra(style, chain) { return style.includes("keychain") ? 0 : (CHAIN_EXTRA[chain] || 0); }
function centsFor(style, metal, chain) {
  const p = STYLE_PRICES[style];
  if (!p) return 0;
  const base = metal === "sterling-silver" ? (p[1] || 0) : p[0];
  return base ? base + chainExtra(style, chain) : 0;
}
function clean(s, max) { return String(s == null ? "" : s).replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, max); }

function readLines(raw) {
  if (!Array.isArray(raw) || !raw.length || raw.length > MAX_PIECES) throw new Error("cart");
  let pieces = 0;
  const lines = raw.map((l) => {
    const qty = Math.max(1, Math.min(MAX_PIECES, parseInt(l && l.qty, 10) || 1));
    pieces += qty;
    const style = STYLES.includes(l.style) ? l.style : null;
    const metal = METALS.includes(l.metal) ? l.metal : null;
    const name = clean(l.name, 12);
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

/* A single automatic discount determined by the total piece count. */
function pickCode(pieces, typed) {
  // No manual code is promised in this pricing version; a stale/manual code
  // must not be silently accepted at a customer-unexpected price.
  if (String(typed || "").trim()) throw new Error("promo_ended");
  return pieces >= 3 ? "MULTI15" : pieces >= 2 ? "MULTI10" : "";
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

/* The promotion code's coupon. Multi-buy uses the coupon itself, so the
   order minimums set on the old codes don't block the lower prices. */
async function promotion(env, code) {
  const q = new URLSearchParams({ code, active: "true", limit: "1" });
  const data = await stripe(env, "GET", "promotion_codes?" + q.toString());
  const p = data.data && data.data[0];
  if (!p) throw new Error("promotion_unavailable");
  const c = p.coupon || (p.promotion && p.promotion.coupon) || "";
  const couponId = typeof c === "string" ? c : (c && c.id) || "";
  if (!couponId) throw new Error("promotion_unavailable");
  // Verify the actual Stripe coupon, not a label or client-supplied amount.
  const actual = await stripe(env, "GET", "coupons/" + encodeURIComponent(couponId));
  if (actual.id !== couponId || actual.valid !== true || actual.percent_off !== CODES[code].percent ||
      (actual.applies_to?.products || []).length) throw new Error("promotion_unavailable");
  return { id: p.id, coupon: couponId };
}

/* The Jeweliful product to order, where it isn't obvious from the style. */
function skuFor(l) {
  if (l.style === "hebrew-name") return "Jeweliful NN-CL-HEB";
  if (l.style === "name-necklace") return l.font === "font-11" ? "Jeweliful NN11" : "Jeweliful NN2";
  if (l.style === "name-birthstone") return "Jeweliful NNB-ENG-SC";
  return "";
}
function describe(l) {
  return [l.name || "Picture", l.style.replace(/-/g, " "), l.metal.replace(/-/g, " "), l.chain + " " + l.length + "in", l.font && l.style !== "hebrew-name" ? "Jeweliful catalog font " + l.font.replace("font-", "") : "", l.month ? "month " + l.month : "", l.qty > 1 ? "x" + l.qty : "", skuFor(l)].filter(Boolean).join(", ");
}

async function createSession(env, body) {
  if (body.pricing_version !== PRICING_VERSION) throw new Error("pricing_version");
  const { lines, pieces } = readLines(body.lines);
  const receiptProof = hex(crypto.getRandomValues(new Uint8Array(32)));
  const form = new URLSearchParams();
  form.set("mode", "payment");
  form.set("success_url", SITE + "/thanks.html?session_id={CHECKOUT_SESSION_ID}");
  form.set("cancel_url", SITE + "/cart.html");
  form.set("shipping_address_collection[allowed_countries][0]", "US");
  form.set("phone_number_collection[enabled]", "false");
  /* Group lines that share a style and metal, so Stripe shows one row each. */
  const rows = {};
  lines.forEach((l) => {
    const extra = chainExtra(l.style, l.chain) ? l.chain : "";
    const k = l.style + "|" + l.metal + "|" + extra;
    rows[k] = rows[k] || { style: l.style, metal: l.metal, chain: extra, qty: 0 }; rows[k].qty += l.qty;
  });
  let i = 0;
  for (const r of Object.values(rows)) {
    const cents = centsFor(r.style, r.metal, r.chain);
    if (!cents) throw new Error("price");
    form.set(`line_items[${i}][price_data][currency]`, "usd");
    form.set(`line_items[${i}][price_data][unit_amount]`, String(cents));
    form.set(`line_items[${i}][price_data][product_data][name]`, STYLE_NAMES[r.style] + ", " + METAL_NAMES[r.metal] + (r.chain ? ", " + r.chain + " chain" : ""));
    form.set(`line_items[${i}][quantity]`, String(r.qty));
    i++;
  }
  /* Every piece's engraving goes with the payment and on the receipt page. */
  lines.forEach((l, k) => {
    form.set(`metadata[piece_${k + 1}]`, describe(l).slice(0, 480));
    /* The font as Jeweliful's catalog numbers it (its order page shows
       "Catalog font N"). Its product-page picker counts only that product's
       fonts, so the "Font N" there can be a different number. */
    if (l.font && l.style !== "hebrew-name") form.set(`metadata[catalog_font_${k + 1}]`, l.font.replace("font-", ""));
    if (l.gift) form.set(`metadata[gift_note_${k + 1}]`, l.gift.slice(0, 480));
  });
  form.set("metadata[pieces]", String(pieces));
  // Only the hash enters Stripe. The raw receipt proof stays in the buyer's tab.
  form.set("metadata[receipt_v]", "1");
  form.set("metadata[receipt_proof_hash]", await hashProof(receiptProof));
  const attribution = sanitizeAttribution(body.attribution);
  if (attribution) for (const [key, value] of Object.entries(attribution)) {
    form.set(`metadata[marketing_${key}]`, value);
    form.set(`payment_intent_data[metadata][marketing_${key}]`, value);
  }
  const summary = lines.map((l, k) => (k + 1) + ". " + describe(l)).join("\n");
  form.set("custom_text[submit][message]", ("Engraving: " + summary).slice(0, 1200));
  form.set("payment_intent_data[description]", ("Lirunelle order: " + lines.map((l) => l.name || "Picture").join(", ")).slice(0, 1000));
  const code = pickCode(pieces, body.code);
  if (code) {
    const p = await promotion(env, code);
    form.set("discounts[0][coupon]", p.coupon); form.set("metadata[discount]", code);
  }
  const subtotal = lines.reduce((n, l) => n + l.qty * centsFor(l.style, l.metal, l.chain), 0);
  const expected = subtotal - Math.round(subtotal * (code ? CODES[code].percent : 0) / 100);
  const session = await stripe(env, "POST", "checkout/sessions", form);
  if (session.amount_total !== expected || session.currency !== "usd") throw new Error("amount_mismatch");
  return { url: session.url, code: code || "", session_id: session.id, receipt_proof: receiptProof,
    amount_cents: session.amount_total, pricing_version: PRICING_VERSION };
}

async function purchaseStatus(env, body) {
  const sessionId = body.session_id, proof = body.proof;
  if (typeof sessionId !== "string" || !/^cs_(?:live|test)_[A-Za-z0-9_-]{10,200}$/.test(sessionId) ||
      typeof proof !== "string" || !/^[a-f0-9]{64}$/.test(proof)) return { status: "invalid" };
  const session = await stripe(env, "GET", "checkout/sessions/" + encodeURIComponent(sessionId));
  if (session.id !== sessionId || session.metadata?.receipt_v !== "1" ||
      !equalProof(session.metadata?.receipt_proof_hash, await hashProof(proof))) return { status: "invalid" };
  if (session.mode !== "payment" || session.status !== "complete" || session.payment_status !== "paid") return { status: "pending" };
  if (session.currency !== "usd" || !Number.isSafeInteger(session.amount_total) || session.amount_total <= 0) return { status: "pending" };
  // Never expose the Session or PaymentIntent object, metadata or customer data.
  return { status: "paid", amount_cents: session.amount_total, currency: "USD" };
}
export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
    const url = new URL(request.url);
    if (url.pathname === "/health") return json({ ok: true, key: !!env.STRIPE_KEY, prices: true, pricing: "per-style", pricing_version: PRICING_VERSION }, 200, origin);
    if (!["/checkout", "/purchase-status"].includes(url.pathname) || request.method !== "POST") return json({ error: "not_found" }, 404, origin);
    if (!ALLOWED_ORIGINS.includes(origin)) return json({ error: "origin" }, 403, origin);
    if (!env.STRIPE_KEY) return json({ error: "not_set_up" }, 503, origin);
    let body;
    try { body = await request.json(); } catch (e) { return json({ error: "bad_json" }, 400, origin); }
    try {
      return json(await (url.pathname === "/purchase-status" ? purchaseStatus(env, body || {}) : createSession(env, body || {})), 200, origin);
    } catch (e) {
      const m = String(e && e.message || "error");
      return json({ error: m.startsWith("stripe:") ? "stripe" : m }, m.startsWith("stripe:") ? 502 : 400, origin);
    }
  }
};
