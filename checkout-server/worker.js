/* Lirunelle checkout server (Cloudflare Worker).
   Turns the whole cart into ONE Stripe Checkout Session, so mixed pieces pay
   together. Each style has its own price, held here on the server (never
   taken from the browser) and sent to Stripe as the line's amount. One
   discount at a time: the multi-buy discount (2 pieces 15%, 3 or more 20%,
   engraved pieces only) or GIFT25 (all jewelry until the introductory cutoff),
   whichever saves more. Discount is applied to authoritative line prices.

   Settings (Worker > Settings > Variables and Secrets):
     STRIPE_KEY   secret: a Stripe restricted key (never in this file)
   The old PRICE_* variables are no longer used and can be left or removed.
*/
/* Only brand-owned campaign labels. Never send click IDs, arbitrary text,
   referrers, URLs, contact details or customer-provided information. Add new
   labels here before putting them in ad links. Shared by browser and Worker. */
const ALLOWED = {
  source: ["tiktok", "instagram", "facebook", "google", "x", "email"],
  medium: ["paid_social", "organic_social", "cpc", "email", "referral"],
  campaign: ["alice_signature", "florence_three_fits", "charlotte_bar", "christmas_heist", "evergreen", "valentines", "boxing_day", "builder_design", "daytime_grwm", "gift_vlog", "florence_christmas"],
  content: ["alice_v1", "florence_v1", "charlotte_v1", "anime_v1", "name_v1", "heart_v1", "bar_v1"]
};
function sanitizeAttribution(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const safe = {};
  for (const key of Object.keys(ALLOWED)) {
    if (typeof value[key] === "string" && ALLOWED[key].includes(value[key])) safe[key] = value[key];
  }
  // Require an unambiguous source and medium before attributing any order.
  return safe.source && safe.medium ? safe : null;
}

const SITE = "https://lirunelle.com";
const ALLOWED_ORIGINS = [SITE, "https://www.lirunelle.com"];
/* Each style's price in cents: [plated, 925 sterling]. null = not made in
   sterling. Keep in step with assets/pricing-config.js. */
const STYLE_PRICES = {
  "coin-keychain": [7100, null], "vertical-bar-keychain": [7300, null], "rectangle-keychain": [7500, null], "heart-keychain": [7700, null],
  "coin-pendant": [9200, 11200], "vertical-bar-pendant": [9500, 11500], "disc": [9700, 11700], "rectangle-pendant": [9900, 11900],
  "square": [9900, 11900], "vertical-bar": [10100, 12100], "heart-pendant": [10200, 12200], "horizontal-bar": [10300, 12300],
  "heart": [10500, 12500], "name-necklace": [10700, 12700], "hebrew-name": [10900, 12900], "birthstone-bar": [11100, 13100],
  "name-birthstone": [11500, 13500], "two-initial-disc": [4300, 5300]
};
const STYLE_NAMES = {
  "coin-keychain": "Coin keychain", "vertical-bar-keychain": "Vertical bar keychain", "rectangle-keychain": "Rectangle keychain",
  "heart-keychain": "Heart keychain", "coin-pendant": "Coin pendant", "vertical-bar-pendant": "Vertical bar pendant", "disc": "Disc necklace",
  "rectangle-pendant": "Rectangle pendant", "square": "Square necklace", "vertical-bar": "Vertical bar necklace", "heart-pendant": "Heart pendant",
  "horizontal-bar": "Horizontal bar necklace", "heart": "Heart necklace", "name-necklace": "Name necklace", "hebrew-name": "Hebrew name necklace",
  "two-initial-disc": "Intertwined initials disc necklace", "birthstone-bar": "Bar with birthstone", "name-birthstone": "Name necklace with birthstone"
};
/* MYNSU moissanite pieces (draft, Dec 25, 2026). Each comes in one metal on
   an adjustable chain, with no name. Romantic Token is priced by stone size.
   Priced to keep money at a partner cost of half MYNSU's retail; keep in step with
   PRICING.mynsu in assets/pricing-config.js. GIFT25 applies during intro; multi-buy excludes them. */
const MYNSU = {
  "mynsu-truelove": { sku: "10464", name: "Truelove heart-cut necklace", metal: "sterling-silver", cents: 19800 },
  "mynsu-inseparabile": { sku: "11947", name: "Inseparabile double heart necklace", metal: "sterling-silver", cents: 21800 },
  "mynsu-endear": { sku: "10461", name: "Endear open heart necklace", metal: "sterling-silver", cents: 18800 },
  "mynsu-heaven": { sku: "11961", name: "Heaven winged heart necklace", metal: "gold-plated", cents: 20800 },
  "mynsu-lullaby": { sku: "10463", name: "Lullaby moon and heart necklace", metal: "sterling-silver", cents: 22800 },
  "mynsu-romantic-token": { sku: "10027", name: "Romantic Token solitaire necklace", metal: "sterling-silver", carats: {"1":11800,"2":14400,"3":19800} }
};
const MYNSU_LIVE = false;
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
const LEGACY_VERSION = "2027-intro-v3-countdown";
const PRICING_VERSION = "2027-flash-v5";
const INTRO_END = Date.parse("2027-01-04T05:00:00.000Z");
/* Coordinated release: one exact UTC instant; never auto-reset. Null disables
   the flash and leaves the existing introductory offer in place. */
const FLASH_START_ISO = "2026-12-26T09:45:00.000Z";
const FLASH_START = Date.parse(FLASH_START_ISO);
const FLASH_END = FLASH_START + 86400000;
function saleCodeAt(now) {
  if (Number.isFinite(FLASH_START) && now >= FLASH_START) return now < FLASH_END ? "FLASH50" : "";
  return now < INTRO_END ? "GIFT25" : "";
}
function saleEndAt(now) {
  const sale = saleCodeAt(now);
  return sale === "FLASH50" ? FLASH_END : sale === "GIFT25" ? Math.min(INTRO_END, Number.isFinite(FLASH_START) ? FLASH_START : INTRO_END) : null;
}
const CODES = { GIFT25: { percent: 25, typed: true }, FLASH50: { percent: 50, keychainPercent: 40, typed: true }, MULTI15: { percent: 15 }, MULTI20: { percent: 20 } };
function discountPercent(style, code) {
  if (!code || !CODES[code] || style === "two-initial-disc") return 0;
  if (code === "FLASH50") return style.startsWith("mynsu-") ? 0 : style.includes("keychain") ? CODES[code].keychainPercent : CODES[code].percent;
  return CODES[code].percent;
}
function legacyCompatible(now) { return !Number.isFinite(FLASH_START) || now < FLASH_START; }
const MAX_PIECES = 9;

function cors(origin) {
  const ok = ALLOWED_ORIGINS.includes(origin) ? origin : SITE;
  return { "Access-Control-Allow-Origin": ok, "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Vary": "Origin" };
}
function json(body, status, origin) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...cors(origin) } });
}
const METAL_NAMES = { "gold-plated": "gold plated", "rose-gold-plated": "rose gold plated", "silver-plated": "silver plated", "sterling-silver": "925 sterling silver" };
/* Figaro and paperclip chains cost $10 more at Jeweliful, so they cost $21
   more here: at 50% off that still covers the $10. Keep in step with
   chainExtra in assets/pricing-config.js. */
const CHAIN_EXTRA = { figaro: 2100, paperclip: 2100 };
function chainExtra(style, chain) { return style === "two-initial-disc" || style.includes("keychain") ? 0 : (CHAIN_EXTRA[chain] || 0); }
function centsFor(style, metal, chain, carat) {
  const m = MYNSU[style];
  if (m) return metal !== m.metal ? 0 : m.carats ? (m.carats[carat] || 0) : m.cents;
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
    if (!MYNSU_LIVE && l && typeof l.style === 'string' && l.style.startsWith('mynsu-')) throw new Error('unavailable');
    const style = STYLES.includes(l.style) ? l.style : null;
    const metal = METALS.includes(l.metal) ? l.metal : null;
    const name = clean(l.name, 12);
    const gem = style && MYNSU[style];
    if (gem) {
      const carat = gem.carats ? String(l.carat || "") : "";
      if (metal !== gem.metal || (gem.carats && !gem.carats[carat])) throw new Error("line");
      return { qty, style, metal, name: "", chain: "cable", length: "16", font: "", month: "", gift: clean(l.giftMessage, 200), picture: false, carat, mynsu: true };
    }
    if (style === "two-initial-disc") {
      if (!metal || l.chainStyle !== "cable" || !LENGTHS.includes(String(l.chainLength)) || l.font !== "font-7" || l.design || !/^[A-Za-z]$/.test(l.firstInitial || "") || !/^[A-Za-z]$/.test(l.secondInitial || "")) throw new Error("initials");
      const firstInitial = l.firstInitial.toUpperCase(), secondInitial = l.secondInitial.toUpperCase();
      return { qty, style, metal, name: firstInitial + secondInitial, firstInitial, secondInitial, chain: "cable", length: String(l.chainLength), font: "font-7", month: "", gift: clean(l.giftMessage, 200), picture: false };
    }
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

/* One offer per cart; GIFT25 covers all jewelry, volume codes only engraved
   jewelry. The Worker owns both the date and the discounted unit cents. */
function pricedUnit(l, code) {
  const base = centsFor(l.style, l.metal, l.chain, l.carat);
  if (!base) throw new Error("price");
  if (!code || (l.mynsu && code !== "GIFT25")) return base;
  return Math.round(base * (100 - discountPercent(l.style, code)) / 100);
}
function quote(lines, typed, now = Date.now()) {
  const t = String(typed || "").trim().toUpperCase();
  const sale = saleCodeAt(now);
  if (t && t !== "GIFT25" && t !== "FLASH50") throw new Error("promo_invalid");
  if ((t === "GIFT25" && !sale) || (t === "FLASH50" && sale !== "FLASH50")) throw new Error("promo_ended");
  const count = lines.filter(l => !l.mynsu && l.style !== "two-initial-disc").reduce((n,l) => n + l.qty, 0);
  const auto = count >= 3 ? "MULTI20" : count >= 2 ? "MULTI15" : "";
  const subtotal = lines.reduce((n,l) => n + l.qty * pricedUnit(l, ""), 0);
  const totalFor = code => lines.reduce((n,l) => n + l.qty * pricedUnit(l, code), 0);
  const code = sale && totalFor(sale) < subtotal && totalFor(sale) <= totalFor(auto) ? sale : auto;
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

/* The Jeweliful product to order, where it isn't obvious from the style. */
function skuFor(l) {
  if (l.mynsu) return "MYNSU " + MYNSU[l.style].sku + (l.carat ? " " + l.carat + "ct" : "");
  if (l.style === "two-initial-disc") return "Jeweliful LI-DY10-D001159";
  if (l.style === "hebrew-name") return "Jeweliful NN-CL-HEB";
  if (l.style === "name-necklace") return l.font === "font-11" ? "Jeweliful NN11" : "Jeweliful NN2";
  if (l.style === "name-birthstone") return "Jeweliful NNB-ENG-SC";
  return "";
}
function describe(l) {
  if (l.mynsu) return [MYNSU[l.style].name, METAL_NAMES[l.metal], l.carat ? l.carat + " ct" : "", l.qty > 1 ? "x" + l.qty : "", skuFor(l), "order from MYNSU"].filter(Boolean).join(", ");
  if (l.style === "two-initial-disc") return ["First initial: " + l.firstInitial, "Second initial: " + l.secondInitial, "two-initial disc pendant", METAL_NAMES[l.metal], "cable " + l.length + "in", "Jeweliful catalog font 7", skuFor(l), l.qty > 1 ? "x" + l.qty : ""].filter(Boolean).join(", ");
  return [l.name || "Picture", l.style.replace(/-/g, " "), l.metal.replace(/-/g, " "), l.chain + " " + l.length + "in", l.font && l.style !== "hebrew-name" ? "Jeweliful catalog font " + l.font.replace("font-", "") : "", l.month ? "month " + l.month : "", l.qty > 1 ? "x" + l.qty : "", skuFor(l)].filter(Boolean).join(", ");
}


const SESSION_ID_RE = /^cs_(?:live|test)_[A-Za-z0-9_-]{10,200}$/;
function receiptEnabled(env) { return typeof env.RECEIPT_STATUS_SECRET === "string" && env.RECEIPT_STATUS_SECRET.length >= 32 && typeof env.RECEIPT_LIMITER?.limit === "function"; }
async function receiptProof(env, id) {
  const bytes = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", bytes.encode(env.RECEIPT_STATUS_SECRET), {name:"HMAC",hash:"SHA-256"}, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, bytes.encode("lirunelle-receipt-v2:" + id));
  return Array.from(new Uint8Array(signature), x => x.toString(16).padStart(2,"0")).join("");
}
function equalProof(left, right) {
  if (typeof left !== "string" || typeof right !== "string" || left.length !== right.length) return false;
  let diff = 0; for (let i=0;i<left.length;i++) diff |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return diff === 0;
}
async function purchaseStatus(env, body) {
  if (!receiptEnabled(env)) return {status:"unavailable"};
  const id = body.session_id, proof = body.proof;
  // Reject bogus or guessed receipts before making any Stripe API request.
  if (typeof id!=="string" || !SESSION_ID_RE.test(id) || typeof proof!=="string" || !/^[a-f0-9]{64}$/.test(proof) ||
      !equalProof(await receiptProof(env,id), proof)) return {status:"invalid"};
  // Rate limit only authenticated proof holders, using the proof rather than customer data.
  const allowed = await env.RECEIPT_LIMITER.limit({key: proof});
  if (!allowed.success) return {status:"rate_limited"};
  const session = await stripe(env,"GET","checkout/sessions/"+encodeURIComponent(id));
  if (session.id!==id || session.metadata?.receipt_v!=="2" || !Number.isSafeInteger(session.created) || Date.now() - session.created * 1000 < 0 || Date.now() - session.created * 1000 > 86400000) return {status:"invalid"};
  if (session.mode!=="payment" || session.status!=="complete" || session.payment_status!=="paid" ||
      session.currency!=="usd" || !Number.isSafeInteger(session.amount_total) || session.amount_total<=0 ||
      String(session.amount_total)!==session.metadata?.quoted_amount_cents) return {status:"pending"};
  return {status:"paid",amount_cents:session.amount_total,currency:"USD"};
}

async function createSession(env, body) {
  const now = Date.now();
  const acceptedVersion = body.pricing_version;
  if (acceptedVersion !== PRICING_VERSION && !(acceptedVersion === LEGACY_VERSION && legacyCompatible(now))) throw new Error("pricing_version");
  const { lines, pieces } = readLines(body.lines);
  const q = quote(lines, body.code, now);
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
      ? MYNSU[r.style].name + ", " + METAL_NAMES[r.metal] + (r.carat ? ", " + r.carat + " ct moissanite" : ", moissanite")
      : STYLE_NAMES[r.style] + ", " + METAL_NAMES[r.metal] + (r.chain ? ", " + r.chain + " chain" : "");
    const percent = r.mynsu && code !== "GIFT25" ? 0 : discountPercent(r.style, code);
    const title = label + (percent ? " (" + percent + "% off)" : "");
    form.set(`line_items[${i}][price_data][currency]`, "usd");
    form.set(`line_items[${i}][price_data][unit_amount]`, String(cents));
    form.set(`line_items[${i}][price_data][product_data][name]`, title);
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
  if (receiptEnabled(env)) form.set("metadata[receipt_v]", "2");
  const attribution = sanitizeAttribution(body.attribution);
  if (attribution) for (const [key,value] of Object.entries(attribution)) {
    form.set(`metadata[marketing_${key}]`,value); form.set(`payment_intent_data[metadata][marketing_${key}]`,value);
  }
  const summary = lines.map((l, k) => (k + 1) + ". " + describe(l)).join("\n");
  form.set("custom_text[submit][message]", ((lines.every((l) => l.mynsu) ? "Your order: " : "Engraving: ") + summary).slice(0, 1200));
  form.set("payment_intent_data[description]", ("Lirunelle order: " + lines.map((l) => l.mynsu ? MYNSU[l.style].name : l.name || "Picture").join(", ")).slice(0, 1000));
  if (code) form.set("metadata[discount]", code + (code === "GIFT25" ? " introductory offer" : " on personalized pieces only"));
  form.set("metadata[pricing_version]", acceptedVersion);
  form.set("metadata[quoted_amount_cents]", String(q.amount_cents));
  // Recheck the clock just before calling Stripe, and fail closed on mismatch.
  const beforeStripe = Date.now();
  if (acceptedVersion === LEGACY_VERSION && !legacyCompatible(beforeStripe)) throw new Error("pricing_version");
  const updated = quote(lines, body.code, beforeStripe);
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
  if (receiptEnabled(env) && SESSION_ID_RE.test(session.id || "")) { result.session_id=session.id; result.receipt_proof=await receiptProof(env,session.id); }
  return result;

}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
    const url = new URL(request.url);
    if (url.pathname === "/health") {
      const now = Date.now();
      const common = { ok: true, key: !!env.STRIPE_KEY, prices: true, pricing: "per-style", server_time_ms: now, mynsuLive: MYNSU_LIVE, initials_live: true, receipt_proof_available: receiptEnabled(env) };
      // Previously cached v3 storefronts remain compatible before the actual start.
      if (url.searchParams.get("pricing_version") !== PRICING_VERSION && legacyCompatible(now)) {
        return json({ ...common, pricing_version: LEGACY_VERSION, intro_active: now < INTRO_END, intro_ends_at: new Date(INTRO_END).toISOString() }, 200, origin);
      }
      const sale = saleCodeAt(now), end = saleEndAt(now);
      return json({ ...common, pricing_version: PRICING_VERSION, intro_active: !!sale, intro_ends_at: end ? new Date(end).toISOString() : null,
        legacy_ends_at: new Date(INTRO_END).toISOString(), flash_starts_at: Number.isFinite(FLASH_START) ? new Date(FLASH_START).toISOString() : null,
        flash_ends_at: Number.isFinite(FLASH_END) ? new Date(FLASH_END).toISOString() : null, sale_code: sale,
        necklace_percent: sale ? discountPercent("name-necklace", sale) : 0, keychain_percent: sale ? discountPercent("coin-keychain", sale) : 0 }, 200, origin);
    }
    if (!["/checkout","/purchase-status"].includes(url.pathname) || request.method !== "POST") return json({ error: "not_found" }, 404, origin);
    if (!ALLOWED_ORIGINS.includes(origin)) return json({ error: "origin" }, 403, origin);
    if (!env.STRIPE_KEY) return json({ error: "not_set_up" }, 503, origin);
    let body;
    try { body = await request.json(); } catch (e) { return json({ error: "bad_json" }, 400, origin); }
    try {
      return json(await (url.pathname === "/purchase-status" ? purchaseStatus(env,body || {}) : createSession(env,body || {})), 200, origin);
    } catch (e) {
      const m = String(e && e.message || "error");
      return json({ error: m.startsWith("stripe:") ? "stripe" : m }, m.startsWith("stripe:") ? 502 : 400, origin);
    }
  }
};
