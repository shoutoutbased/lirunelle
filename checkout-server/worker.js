/* Lirunelle checkout server (Cloudflare Worker).
   Turns the whole cart into ONE Stripe Checkout Session, so mixed pieces pay
   together. Prices come from Stripe price IDs set here on the server, never
   from the browser. One discount at a time: the multi-buy code (2 pieces
   MULTI15, 3 or more MULTI20, any mix) or a typed code, whichever saves more.

   Settings (Worker > Settings > Variables and Secrets):
     STRIPE_KEY            secret: a Stripe restricted key (never in this file)
     PRICE_PLATED          price ID for plated pieces           ($69)
     PRICE_PLATED_STONE    price ID for plated with birthstone  ($74)
     PRICE_STERLING        price ID for 925 sterling silver     ($84)
     PRICE_STERLING_STONE  price ID for sterling with birthstone ($89)
*/
const SITE = "https://lirunelle.com";
const ALLOWED_ORIGINS = [SITE, "https://www.lirunelle.com"];
const STONE_STYLES = ["birthstone-bar", "name-birthstone"];
const STYLES = ["horizontal-bar", "birthstone-bar", "vertical-bar", "disc", "square", "heart", "heart-pendant",
  "coin-pendant", "rectangle-pendant", "vertical-bar-pendant", "heart-keychain", "coin-keychain",
  "rectangle-keychain", "vertical-bar-keychain", "name-birthstone", "hebrew-name"];
const METALS = ["gold-plated", "rose-gold-plated", "silver-plated", "sterling-silver"];
const CHAINS = ["cable", "box", "figaro", "paperclip"];
const LENGTHS = ["14", "16", "18", "20", "22", "24"];
/* Codes the shop offers, with what each takes off and the order minimum in
   cents that Stripe also checks. Only these are accepted. */
const CODES = { GIFT25: { percent: 25, min: 0 }, MULTI15: { percent: 15, min: 13800 }, MULTI20: { percent: 20, min: 20700 } };
const TIER_CENTS = { plated: 6900, platedStone: 7400, sterling: 8400, sterlingStone: 8900 };
const MAX_PIECES = 9;

function cors(origin) {
  const ok = ALLOWED_ORIGINS.includes(origin) ? origin : SITE;
  return { "Access-Control-Allow-Origin": ok, "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Vary": "Origin" };
}
function json(body, status, origin) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...cors(origin) } });
}
function tierFor(style, metal) {
  return (metal === "sterling-silver" ? "sterling" : "plated") + (STONE_STYLES.includes(style) ? "Stone" : "");
}
/* Lirunelle's Stripe price IDs (not secret). Settings with the same names
   override these. */
const DEFAULT_PRICES = {
  PRICE_PLATED: "price_1UqHIJEiIbxknyS1nxfHNBpx",
  PRICE_PLATED_STONE: "price_1UqHIJEiIbxknyS1uHAJMoSe",
  PRICE_STERLING: "price_1UqHIKEiIbxknyS1IvhWz1ff",
  PRICE_STERLING_STONE: "price_1UqHILEiIbxknyS15qa8b3dz"
};
function priceOf(env, k) { return (env && env[k]) || DEFAULT_PRICES[k]; }
function priceIdFor(tier, env) {
  return { plated: priceOf(env, "PRICE_PLATED"), platedStone: priceOf(env, "PRICE_PLATED_STONE"), sterling: priceOf(env, "PRICE_STERLING"), sterlingStone: priceOf(env, "PRICE_STERLING_STONE") }[tier];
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
    return {
      qty, style, metal, name,
      chain: CHAINS.includes(l.chainStyle) ? l.chainStyle : "cable",
      length: LENGTHS.includes(String(l.chainLength)) ? String(l.chainLength) : "18",
      font: clean(l.font, 10).replace(/[^a-z0-9-]/gi, ""),
      month: /^(1[0-2]|[1-9])$/.test(String(l.birthMonth || "")) ? String(l.birthMonth) : "",
      gift: clean(l.giftMessage, 200),
      picture: l.design === "picture"
    };
  });
  if (pieces > MAX_PIECES) throw new Error("count");
  return { lines, pieces };
}

/* One discount: the bigger of the multi-buy code and the typed code. */
function pickCode(lines, pieces, typed) {
  const subtotal = lines.reduce((n, l) => n + l.qty * TIER_CENTS[tierFor(l.style, l.metal)], 0);
  const save = (code) => (CODES[code] && subtotal >= CODES[code].min ? subtotal * CODES[code].percent / 100 : 0);
  const auto = pieces >= 3 ? "MULTI20" : pieces >= 2 ? "MULTI15" : "";
  let best = auto && save(auto) > 0 ? auto : "";
  const t = String(typed || "").toUpperCase();
  if (CODES[t] && save(t) > save(best)) best = t;
  return best;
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

async function promotionId(env, code) {
  const q = new URLSearchParams({ code, active: "true", limit: "1" });
  const data = await stripe(env, "GET", "promotion_codes?" + q.toString());
  return data.data && data.data[0] ? data.data[0].id : "";
}

function describe(l) {
  return [l.name || "Picture", l.style.replace(/-/g, " "), l.metal.replace(/-/g, " "), l.chain + " " + l.length + "in", l.font ? "font " + l.font.replace("font-", "") : "", l.month ? "month " + l.month : "", l.qty > 1 ? "x" + l.qty : ""].filter(Boolean).join(", ");
}

async function createSession(env, body) {
  const { lines, pieces } = readLines(body.lines);
  const form = new URLSearchParams();
  form.set("mode", "payment");
  form.set("success_url", SITE + "/thanks.html?session_id={CHECKOUT_SESSION_ID}");
  form.set("cancel_url", SITE + "/cart.html");
  form.set("shipping_address_collection[allowed_countries][0]", "US");
  form.set("phone_number_collection[enabled]", "false");
  /* Group lines that share a price, so Stripe shows one row per price. */
  const byTier = {};
  lines.forEach((l) => { const t = tierFor(l.style, l.metal); byTier[t] = (byTier[t] || 0) + l.qty; });
  let i = 0;
  for (const tier of Object.keys(byTier)) {
    const price = priceIdFor(tier, env);
    if (!price) throw new Error("price");
    form.set(`line_items[${i}][price]`, price);
    form.set(`line_items[${i}][quantity]`, String(byTier[tier]));
    i++;
  }
  /* Every piece's engraving goes with the payment and on the receipt page. */
  lines.forEach((l, k) => {
    form.set(`metadata[piece_${k + 1}]`, describe(l).slice(0, 480));
    if (l.gift) form.set(`metadata[gift_note_${k + 1}]`, l.gift.slice(0, 480));
  });
  form.set("metadata[pieces]", String(pieces));
  const summary = lines.map((l, k) => (k + 1) + ". " + describe(l)).join("\n");
  form.set("custom_text[submit][message]", ("Engraving: " + summary).slice(0, 1200));
  form.set("payment_intent_data[description]", ("Lirunelle order: " + lines.map((l) => l.name || "Picture").join(", ")).slice(0, 1000));
  const code = pickCode(lines, pieces, body.code);
  if (code) {
    const id = await promotionId(env, code);
    if (id) { form.set("discounts[0][promotion_code]", id); form.set("metadata[discount]", code); }
  }
  const session = await stripe(env, "POST", "checkout/sessions", form);
  return { url: session.url, code: code || "" };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
    const url = new URL(request.url);
    if (url.pathname === "/health") return json({ ok: true, key: !!env.STRIPE_KEY, prices: ["PRICE_PLATED", "PRICE_PLATED_STONE", "PRICE_STERLING", "PRICE_STERLING_STONE"].every((k) => /^price_[A-Za-z0-9]+$/.test(priceOf(env, k) || "")) }, 200, origin);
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
