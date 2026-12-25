/* Lirunelle checkout server (Cloudflare Worker).
   Turns the whole cart into ONE Stripe Checkout Session, so mixed pieces pay
   together. Each style has its own price, held here on the server (never
   taken from the browser) and sent to Stripe as the line's amount. One
   discount at a time: the multi-buy discount (2 pieces 15%, 3 or more 20%,
   any mix) or GIFT25, whichever saves more.

   Settings (Worker > Settings > Variables and Secrets):
     STRIPE_KEY   secret: a Stripe restricted key (never in this file).
                  Lirunelle Cash (CASH below) also needs it to read Checkout
                  Sessions and to write Customers, Coupons and Promotion codes.
   The old PRICE_* variables are no longer used and can be left or removed.
*/
const SITE = "https://lirunelle.com";
const ALLOWED_ORIGINS = [SITE, "https://www.lirunelle.com"];
/* Each style's price in cents: [plated, 925 sterling]. null = not made in
   sterling. Keep in step with assets/pricing-config.js. */
const STYLE_PRICES = {
  "coin-keychain": [3600, null], "vertical-bar-keychain": [3700, null], "rectangle-keychain": [3800, null], "heart-keychain": [3900, null],
  "coin-pendant": [4400, 5400], "vertical-bar-pendant": [4600, 5600], "disc": [4800, 5800], "rectangle-pendant": [4900, 5900],
  "square": [4900, 5900], "vertical-bar": [5200, 6200], "heart-pendant": [5200, 6200], "horizontal-bar": [5400, 6400],
  "heart": [5600, 6600], "name-necklace": [5800, 6800], "hebrew-name": [5900, 6900], "birthstone-bar": [6200, 7200],
  "name-birthstone": [6400, 7400]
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
const CODES = { GIFT25: { percent: 25, typed: true }, MULTI15: { percent: 15 }, MULTI20: { percent: 20 } };
const MAX_PIECES = 9;
/* Lirunelle Cash. A dollar balance each customer can spend on a later
   order, kept as their Stripe Customer balance (Stripe's own ledger, with a
   history line for every change).
   - Every paid order gets a private wallet code (LC-XXXX-XXXX) and a share
     code for friends, shown on the thank-you page and at lirunelle.com/cash.
   - A friend who orders through the share link gets FRIEND off a first order.
   - Once that friend's order is paid, the sharer earns REFER_CASH.
   - Optional: every paid order earns BACK_PERCENT of what was paid.
   - Cash is spent in the cart with the wallet code, on top of any one code,
     and is taken off the balance when checkout opens (given back if that
     checkout expires unpaid). It expires after a year with no activity.
   Set the amounts here (and the words in assets/cash.js), then on: true.
   Changing FRIEND makes a new Stripe coupon id, so codes already shared keep
   what they promised. Amounts in cents unless marked percent. */
const CASH = {
  on: false,
  friend: { type: "percent", value: 25 },
  referCash: 1000,
  backPercent: 0,
  /* Cash never takes an order below this much paid per piece, so a small
     piece with a code and Cash still covers its cost (Jeweliful $20.90
     landed plus Stripe's fee). Raise it for pieces that cost more. */
  floorPerPiece: 2900,
  idleDays: 365
};

function cors(origin) {
  const ok = ALLOWED_ORIGINS.includes(origin) ? origin : SITE;
  return { "Access-Control-Allow-Origin": ok, "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Vary": "Origin" };
}
function json(body, status, origin) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...cors(origin) } });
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

/* ---- Lirunelle Cash --------------------------------------------------- */
const ABC = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
function randomCode(n) {
  const b = new Uint8Array(n); crypto.getRandomValues(b);
  return [...b].map((x) => ABC[x % ABC.length]).join("");
}
function lower(s) { return String(s || "").trim().toLowerCase(); }
function friendCouponId() {
  const o = CASH.friend;
  return "lc-friend-" + (o.type === "percent" ? o.value + "pct" : o.value + "c");
}
function friendCents(subtotal) {
  const o = CASH.friend;
  return Math.round(o.type === "percent" ? subtotal * o.value / 100 : Math.min(o.value, subtotal));
}
async function ensureFriendCoupon(env) {
  const id = friendCouponId();
  try { await stripe(env, "GET", "coupons/" + id); return id; } catch (e) { if (!/resource_missing/.test(e.message)) throw e; }
  const f = new URLSearchParams();
  f.set("id", id); f.set("duration", "once"); f.set("name", "Friend's first order");
  if (CASH.friend.type === "percent") f.set("percent_off", String(CASH.friend.value));
  else { f.set("amount_off", String(CASH.friend.value)); f.set("currency", "usd"); }
  f.set("metadata[program]", "lirunelle_cash");
  await stripe(env, "POST", "coupons", f, "coupon-" + id);
  return id;
}
/* Cash is a credit on the Stripe Customer: a negative balance. */
function cashOf(customer) {
  const idle = Number((customer.metadata || {}).lc_active || 0);
  if (idle && Date.now() / 1000 - idle > CASH.idleDays * 86400) return 0;
  return Math.max(0, -(customer.balance || 0));
}
async function move(env, customerId, cents, why, key) {
  const f = new URLSearchParams();
  f.set("amount", String(cents)); f.set("currency", "usd"); f.set("description", why);
  await stripe(env, "POST", "customers/" + customerId + "/balance_transactions", f, key);
  const m = new URLSearchParams(); m.set("metadata[lc_active]", String(Math.floor(Date.now() / 1000)));
  await stripe(env, "POST", "customers/" + customerId, m);
}
async function customerBy(env, field, value) {
  const q = new URLSearchParams({ query: `metadata['${field}']:'${String(value).replace(/[^A-Z0-9-]/gi, "")}'`, limit: "1" });
  return ((await stripe(env, "GET", "customers/search?" + q.toString())).data || [])[0] || null;
}
async function walletCustomer(env, code) {
  const c = String(code || "").toUpperCase().replace(/[^A-Z0-9-]/g, "");
  if (!/^LC-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(c)) return null;
  const cu = await customerBy(env, "lc_wallet", c);
  return cu && cu.metadata.lc_wallet === c ? cu : null;
}
/* A friend's share code, if it is one of ours and still on. */
async function shareCode(env, code) {
  const c = String(code || "").toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 24);
  if (!c || c.startsWith("LC-")) return null;
  const q = new URLSearchParams({ code: c, active: "true", limit: "1" });
  const p = ((await stripe(env, "GET", "promotion_codes?" + q.toString())).data || [])[0];
  if (!p || !p.metadata || p.metadata.program !== "lirunelle_cash") return null;
  return { id: p.id, code: p.code, customer: p.metadata.customer || "", email: lower(p.metadata.email) };
}
/* Give back Cash held for checkouts that expired unpaid. */
async function release(env, customerId) {
  const q = new URLSearchParams({ customer: customerId, limit: "20" });
  const list = (await stripe(env, "GET", "checkout/sessions?" + q.toString())).data || [];
  for (const s of list) {
    const held = Number((s.metadata || {}).lc_spent || 0);
    if (held > 0 && s.status === "expired") await move(env, customerId, -held, "Cash returned: checkout not finished", "release-" + s.id);
  }
}
/* What a paid order earns: the sharer's Cash for a friend's first order,
   and the buyer's own Cash back, each once per order. */
async function settle(env, s) {
  const m = s.metadata || {};
  const email = lower(s.customer_details && s.customer_details.email);
  if (m.referral && CASH.referCash > 0) {
    const share = await shareCode(env, m.referral);
    if (share && share.customer && email && email !== share.email && share.customer !== s.customer) {
      const q = new URLSearchParams({ "customer_details[email]": email, status: "complete", limit: "10" });
      const earlier = ((await stripe(env, "GET", "checkout/sessions?" + q.toString())).data || [])
        .filter((x) => x.payment_status === "paid" && x.id !== s.id && x.created < s.created);
      if (!earlier.length) await move(env, share.customer, -CASH.referCash, "Lirunelle Cash: a friend's first order", "refer-" + s.id);
    }
  }
  if (CASH.backPercent > 0 && s.customer) {
    const back = Math.floor((s.amount_total || 0) * CASH.backPercent / 100);
    if (back > 0) await move(env, s.customer, -back, "Lirunelle Cash back on order", "back-" + s.id);
  }
}
/* Thank-you page: settle the order, then the buyer's wallet and share codes. */
async function claim(env, sessionId) {
  if (!/^cs_(live|test)_[A-Za-z0-9]{10,200}$/.test(sessionId || "")) throw new Error("session");
  const s = await stripe(env, "GET", "checkout/sessions/" + sessionId);
  if (s.payment_status !== "paid" || !s.customer) throw new Error("unpaid");
  await settle(env, s).catch(() => null);
  let cu = await stripe(env, "GET", "customers/" + s.customer);
  const email = lower(s.customer_details && s.customer_details.email);
  if (!cu.metadata.lc_wallet) {
    const m = new URLSearchParams();
    m.set("metadata[lc_wallet]", "LC-" + randomCode(4) + "-" + randomCode(4));
    m.set("metadata[lc_active]", String(Math.floor(Date.now() / 1000)));
    cu = await stripe(env, "POST", "customers/" + cu.id, m, "wallet-" + cu.id);
  }
  if (!cu.metadata.lc_share) {
    const first = String((s.customer_details && s.customer_details.name) || "").split(/\s+/)[0].toUpperCase().replace(/[^A-Z]/g, "").slice(0, 10) || "FRIEND";
    const f = new URLSearchParams();
    f.set("coupon", await ensureFriendCoupon(env));
    f.set("code", first + "-" + randomCode(4));
    f.set("restrictions[first_time_transaction]", "true");
    f.set("metadata[program]", "lirunelle_cash");
    f.set("metadata[customer]", cu.id);
    f.set("metadata[email]", email);
    const p = await stripe(env, "POST", "promotion_codes", f, "share-" + cu.id);
    const m = new URLSearchParams(); m.set("metadata[lc_share]", p.code);
    cu = await stripe(env, "POST", "customers/" + cu.id, m);
  }
  return view(cu);
}
function view(cu) {
  return { wallet: cu.metadata.lc_wallet, cash: cashOf(cu), share: cu.metadata.lc_share || "", link: cu.metadata.lc_share ? SITE + "/?ref=" + encodeURIComponent(cu.metadata.lc_share) : "" };
}
/* The cash page: a wallet code shows its balance and share link. */
async function wallet(env, code) {
  let cu = await walletCustomer(env, code);
  if (!cu) throw new Error("no_wallet");
  /* settle any friend order whose thank-you page was never opened */
  const share = cu.metadata.lc_share;
  if (share && CASH.referCash > 0) {
    const since = Math.floor(Date.now() / 1000) - 90 * 86400;
    const q = new URLSearchParams({ status: "complete", limit: "100", "created[gte]": String(since) });
    for (const s of ((await stripe(env, "GET", "checkout/sessions?" + q.toString())).data || []))
      if (s.payment_status === "paid" && s.metadata && s.metadata.referral === share) await settle(env, s).catch(() => null);
  }
  await release(env, cu.id).catch(() => null);
  cu = await stripe(env, "GET", "customers/" + cu.id);
  return view(cu);
}

/* One discount: the bigger of the multi-buy discount (by piece count) and a
   typed code. Multi-buy codes can't be typed; they come from the count. */
function pickCode(lines, pieces, typed) {
  const subtotal = lines.reduce((n, l) => n + l.qty * centsFor(l.style, l.metal, l.chain), 0);
  const save = (code) => (CODES[code] ? subtotal * CODES[code].percent / 100 : 0);
  const auto = pieces >= 3 ? "MULTI20" : pieces >= 2 ? "MULTI15" : "";
  let best = auto;
  const t = String(typed || "").toUpperCase();
  if (CODES[t] && CODES[t].typed && save(t) > save(best)) best = t;
  return best;
}

async function stripe(env, method, path, form, idem) {
  const headers = { Authorization: "Bearer " + env.STRIPE_KEY, "Content-Type": "application/x-www-form-urlencoded" };
  if (idem) headers["Idempotency-Key"] = idem;
  /* promotion codes are made with the "coupon" field, which newer API
     versions renamed, so those calls pin a version that takes it */
  if (method === "POST" && path === "promotion_codes") headers["Stripe-Version"] = "2025-08-27.basil";
  const res = await fetch("https://api.stripe.com/v1/" + path, {
    method,
    headers,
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
  if (!p) return { id: "", coupon: "" };
  const c = p.coupon || (p.promotion && p.promotion.coupon) || "";
  return { id: p.id, coupon: typeof c === "string" ? c : (c && c.id) || "" };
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
  const { lines, pieces } = readLines(body.lines);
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
  const summary = lines.map((l, k) => (k + 1) + ". " + describe(l)).join("\n");
  form.set("custom_text[submit][message]", ("Engraving: " + summary).slice(0, 1200));
  form.set("payment_intent_data[description]", ("Lirunelle order: " + lines.map((l) => l.name || "Picture").join(", ")).slice(0, 1000));
  let code = pickCode(lines, pieces, body.code);
  const subtotal = lines.reduce((n, l) => n + l.qty * centsFor(l.style, l.metal, l.chain), 0);
  let off = code && CODES[code] ? Math.round(subtotal * CODES[code].percent / 100) : 0, label = code;
  let customer = null, spend = 0, share = null;
  if (CASH.on) {
    /* a friend's share code, from the link or typed: the one code when it saves the most */
    /* Lirunelle Cash from the shopper's wallet, on top of the one code */
    customer = body.wallet ? await walletCustomer(env, body.wallet).catch(() => null) : null;
    /* a wallet means an earlier order, so no friend's first-order discount */
    share = customer ? null : await shareCode(env, body.ref || body.code).catch(() => null);
    if (share) {
      form.set("metadata[referral]", share.code);
      if (friendCents(subtotal) >= off) { off = friendCents(subtotal); label = "FRIEND " + share.code; code = ""; }
    }
    if (customer) {
      await release(env, customer.id).catch(() => null);
      customer = await stripe(env, "GET", "customers/" + customer.id);
      spend = Math.min(cashOf(customer), Math.max(0, subtotal - off - CASH.floorPerPiece * pieces));
    }
  }
  if (customer) form.set("customer", customer.id); else if (CASH.on) form.set("customer_creation", "always");
  if (share && label !== code && !spend) {
    /* the share code itself, so Stripe checks it is a first order */
    form.set("discounts[0][promotion_code]", share.id);
    form.set("metadata[discount]", label);
    const session = await stripe(env, "POST", "checkout/sessions", form);
    return { url: session.url, code: share.code };
  }
  if (spend > 0) {
    /* Checkout takes one discount, so the code and the Cash go in as one
       amount made for this checkout only */
    const total = off + spend;
    const f = new URLSearchParams();
    f.set("amount_off", String(total)); f.set("currency", "usd"); f.set("duration", "once"); f.set("max_redemptions", "1");
    f.set("redeem_by", String(Math.floor(Date.now() / 1000) + 3600));
    f.set("name", [label, spend ? "$" + (spend / 100).toFixed(2) + " Lirunelle Cash" : ""].filter(Boolean).join(" + ").slice(0, 40));
    f.set("metadata[program]", "lirunelle_cash");
    const coupon = await stripe(env, "POST", "coupons", f);
    form.set("discounts[0][coupon]", coupon.id);
    form.set("metadata[discount]", label || "");
    if (spend) { form.set("metadata[lc_spent]", String(spend)); form.set("expires_at", String(Math.floor(Date.now() / 1000) + 1800)); }
    const session = await stripe(env, "POST", "checkout/sessions", form);
    if (spend) await move(env, customer.id, spend, "Lirunelle Cash spent on order", "hold-" + session.id);
    return { url: session.url, code: label || "", cash: spend };
  }
  if (code) {
    const p = await promotion(env, code);
    if (CODES[code].typed && p.id) { form.set("discounts[0][promotion_code]", p.id); form.set("metadata[discount]", code); }
    else if (p.coupon) { form.set("discounts[0][coupon]", p.coupon); form.set("metadata[discount]", code); }
  }
  const session = await stripe(env, "POST", "checkout/sessions", form);
  return { url: session.url, code: code || "" };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
    const url = new URL(request.url);
    if (url.pathname === "/health") return json({ ok: true, key: !!env.STRIPE_KEY, prices: true, pricing: "per-style" }, 200, origin);
    const refPaths = ["/cash/claim", "/cash/wallet"];
    if ((url.pathname !== "/checkout" && !refPaths.includes(url.pathname)) || request.method !== "POST") return json({ error: "not_found" }, 404, origin);
    if (!ALLOWED_ORIGINS.includes(origin)) return json({ error: "origin" }, 403, origin);
    if (!env.STRIPE_KEY) return json({ error: "not_set_up" }, 503, origin);
    if (refPaths.includes(url.pathname)) {
      if (!CASH.on) return json({ error: "off" }, 404, origin);
      let rb;
      try { rb = await request.json(); } catch (e) { return json({ error: "bad_json" }, 400, origin); }
      try {
        const out = url.pathname === "/cash/claim" ? await claim(env, String(rb.session_id || "")) : await wallet(env, rb.wallet);
        return json(out, 200, origin);
      } catch (e) {
        const m = String(e && e.message || "error");
        return json({ error: m.startsWith("stripe:") ? "stripe" : m }, m.startsWith("stripe:") ? 502 : 400, origin);
      }
    }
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
