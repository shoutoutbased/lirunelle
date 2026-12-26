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
/* MYNSU moissanite pieces (draft, Dec 25, 2026). Each comes in one metal on
   an adjustable chain, with no name. Romantic Token is priced by stone size.
   Priced to keep money at a partner cost of half MYNSU's retail; keep in step with
   PRICING.mynsu in assets/pricing-config.js. GIFT25 and multi-buy skip them. */
const MYNSU = {
  "mynsu-truelove": { sku: "10464", name: "Truelove heart-cut necklace", metal: "sterling-silver", cents: 9900 },
  "mynsu-inseparabile": { sku: "11947", name: "Inseparabile double heart necklace", metal: "sterling-silver", cents: 10900 },
  "mynsu-endear": { sku: "10461", name: "Endear open heart necklace", metal: "sterling-silver", cents: 9400 },
  "mynsu-heaven": { sku: "11961", name: "Heaven winged heart necklace", metal: "gold-plated", cents: 10400 },
  "mynsu-lullaby": { sku: "10463", name: "Lullaby moon and heart necklace", metal: "sterling-silver", cents: 11400 },
  "mynsu-romantic-token": { sku: "10027", name: "Romantic Token solitaire necklace", metal: "sterling-silver", carats: { "1": 5900, "2": 7200, "3": 9900 } }
};
const MYNSU_LIVE = false; // Paused until supplier approval; keep catalog source for later.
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
  on: true,
  /* the friend's first order: $10 off an order of $54 or more */
  friend: { type: "amount", value: 1000, min: 5400 },
  referCash: 1000,
  backPercent: 0,
  idleDays: 365
};
/* Every sale keeps at least this much after Jeweliful's cost and Stripe's
   fee (Josh, Dec 25: "at least $20 per sale"). Cash, the friend discount and
   the Valentine's sale are cut down to keep it; GIFT25 and multi-buy are
   left as they are unless FLOOR_ALL is true. */
const PROFIT_FLOOR = 2000;
const FLOOR_ALL = false;
/* Valentine's sale: SALE.percent off each piece priced SALE.minPrice or more,
   no code needed, until SALE.ends (Jan 28, 11:59 PM Eastern, Jeweliful's
   last day for Valentine's orders). Keep in step with assets/sale-banner.js. */
const SALE = { on: true, name: "Valentine's sale", percent: 15, minPrice: 5200, ends: Date.parse("2027-01-29T04:59:00Z") };
/* What Jeweliful charges us, in cents: the piece, a birthstone, sterling,
   the dearer chains, and shipping ($6 for the first piece, $3 each after). */
function costCents(lines) {
  let n = 0, c = 0;
  lines.forEach((l) => {
    let one = 1490;
    if (l.style === "birthstone-bar" || l.style === "name-birthstone") one += 200;
    if (l.metal === "sterling-silver") one += 500;
    if (!l.style.includes("keychain")) one += l.chain === "box" ? 300 : (CHAIN_EXTRA[l.chain] || 0);
    c += one * l.qty; n += l.qty;
  });
  return c + (n ? 600 + 300 * (n - 1) : 0);
}
/* The most an order can be discounted and still keep PROFIT_FLOOR. */
function maxOff(lines, subtotal) {
  const mustPay = Math.ceil((costCents(lines) + 30 + PROFIT_FLOOR) / 0.971);
  return Math.max(0, subtotal - mustPay);
}
function saleCents(lines) {
  if (!SALE.on || Date.now() > SALE.ends) return 0;
  return Math.round(lines.reduce((n, l) => {
    const c = centsFor(l.style, l.metal, l.chain);
    return n + (c >= SALE.minPrice ? l.qty * c * SALE.percent / 100 : 0);
  }, 0));
}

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
  if (subtotal < (o.min || 0)) return 0;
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
    if (CASH.friend.min) { f.set("restrictions[minimum_amount]", String(CASH.friend.min)); f.set("restrictions[minimum_amount_currency]", "usd"); }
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
  /* only the engraved pieces count; MYNSU pieces take no discount */
  lines = lines.filter((l) => !l.mynsu);
  pieces = lines.reduce((n, l) => n + l.qty, 0);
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
  if (l.mynsu) return "MYNSU " + MYNSU[l.style].sku + (l.carat ? " " + l.carat + "ct" : "");
  if (l.style === "hebrew-name") return "Jeweliful NN-CL-HEB";
  if (l.style === "name-necklace") return l.font === "font-11" ? "Jeweliful NN11" : "Jeweliful NN2";
  if (l.style === "name-birthstone") return "Jeweliful NNB-ENG-SC";
  return "";
}
function describe(l) {
  if (l.mynsu) return [MYNSU[l.style].name, METAL_NAMES[l.metal], l.carat ? l.carat + " ct" : "", l.qty > 1 ? "x" + l.qty : "", skuFor(l), "order from MYNSU"].filter(Boolean).join(", ");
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
    const k = l.style + "|" + l.metal + "|" + extra + "|" + (l.carat || "");
    rows[k] = rows[k] || { style: l.style, metal: l.metal, chain: extra, carat: l.carat || "", mynsu: !!l.mynsu, qty: 0 }; rows[k].qty += l.qty;
  });
  /* A Stripe discount would also take money off MYNSU pieces, so when the
     cart mixes both, the discount is taken off the engraved pieces' own
     prices instead, and named on their rows. */
  const code = pickCode(lines, pieces, body.code);
  const baked = code && lines.some((l) => l.mynsu) ? CODES[code].percent : 0;
  let i = 0;
  for (const r of Object.values(rows)) {
    let cents = centsFor(r.style, r.metal, r.chain, r.carat);
    if (!cents) throw new Error("price");
    if (baked && !r.mynsu) cents = Math.round(cents * (100 - baked) / 100);
    const title = r.mynsu
      ? MYNSU[r.style].name + ", " + METAL_NAMES[r.metal] + (r.carat ? ", " + r.carat + " ct moissanite" : ", moissanite")
      : STYLE_NAMES[r.style] + ", " + METAL_NAMES[r.metal] + (r.chain ? ", " + r.chain + " chain" : "") + (baked ? " (" + code + ", " + baked + "% off)" : "");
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
  const summary = lines.map((l, k) => (k + 1) + ". " + describe(l)).join("\n");
  form.set("custom_text[submit][message]", ((lines.every((l) => l.mynsu) ? "Your order: " : "Engraving: ") + summary).slice(0, 1200));
  form.set("payment_intent_data[description]", ("Lirunelle order: " + lines.map((l) => l.mynsu ? MYNSU[l.style].name : l.name || "Picture").join(", ")).slice(0, 1000));
  /* Lirunelle Cash, the friend discount and the Valentine's sale are for
     engraved pieces; a cart with MYNSU pieces keeps the plain discount. */
  if (!lines.some((l) => l.mynsu)) {
    const subtotal = lines.reduce((n, l) => n + l.qty * centsFor(l.style, l.metal, l.chain), 0);
    let dcode = code;
    let off = dcode && CODES[dcode] ? Math.round(subtotal * CODES[dcode].percent / 100) : 0, label = dcode;
    const room = maxOff(lines, subtotal);
    let customer = null, spend = 0, share = null, kind = dcode ? "code" : "";
    /* the Valentine's sale, cut to keep the profit floor */
    const sale = Math.min(saleCents(lines), room);
    if (sale > off) { off = sale; label = SALE.name; dcode = ""; kind = "sale"; }
    if (CASH.on) {
      /* Lirunelle Cash from the shopper's wallet, on top of the one discount */
      customer = body.wallet ? await walletCustomer(env, body.wallet).catch(() => null) : null;
      /* a wallet means an earlier order, so no friend's first-order discount */
      share = customer ? null : await shareCode(env, body.ref || body.code).catch(() => null);
      if (share) {
        form.set("metadata[referral]", share.code);
        const fr = Math.min(friendCents(subtotal), room);
        if (fr > 0 && fr >= off) { off = fr; label = "FRIEND " + share.code; dcode = ""; kind = fr === friendCents(subtotal) ? "friend" : "friend-cut"; }
      }
      if (customer) {
        await release(env, customer.id).catch(() => null);
        customer = await stripe(env, "GET", "customers/" + customer.id);
        const left = (kind === "code" && !FLOOR_ALL) ? Math.max(0, maxOff(lines, subtotal) - off) : Math.max(0, room - off);
        spend = Math.min(cashOf(customer), left);
      }
    }
    if (FLOOR_ALL && kind === "code" && off > room) { off = room; kind = "code-cut"; }
    if (customer) form.set("customer", customer.id); else if (CASH.on) form.set("customer_creation", "always");
    if (kind === "friend" && !spend) {
      /* the share code itself, so Stripe checks it is a first order */
      form.set("discounts[0][promotion_code]", share.id);
      form.set("metadata[discount]", label);
      const session = await stripe(env, "POST", "checkout/sessions", form);
      return { url: session.url, code: share.code };
    }
    if (spend > 0 || kind === "sale" || kind === "friend-cut" || kind === "code-cut") {
      /* Checkout takes one discount, so it goes in as one amount made for
         this checkout only */
      const total = off + spend;
      const f = new URLSearchParams();
      f.set("amount_off", String(total)); f.set("currency", "usd"); f.set("duration", "once"); f.set("max_redemptions", "1");
      f.set("redeem_by", String(Math.floor(Date.now() / 1000) + 3600));
      f.set("name", [label, spend ? "$" + (spend / 100).toFixed(2) + " Lirunelle Cash" : ""].filter(Boolean).join(" + ").slice(0, 40));
      f.set("metadata[program]", "lirunelle_cash");
      let coupon = null;
      try { coupon = await stripe(env, "POST", "coupons", f); } catch (e) { coupon = null; }
      if (coupon) {
        form.set("discounts[0][coupon]", coupon.id);
        form.set("metadata[discount]", label || "");
        if (spend) { form.set("metadata[lc_spent]", String(spend)); form.set("expires_at", String(Math.floor(Date.now() / 1000) + 1800)); }
        const session = await stripe(env, "POST", "checkout/sessions", form);
        if (spend) await move(env, customer.id, spend, "Lirunelle Cash spent on order", "hold-" + session.id);
        return { url: session.url, code: label || "", cash: spend };
      }
      /* the key can't make coupons: open checkout with the plain code instead */
    }
  }
  if (baked) form.set("metadata[discount]", code + " on engraved pieces only");
  else if (code) {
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
    if (url.pathname === "/health") return json({ ok: true, key: !!env.STRIPE_KEY, prices: true, pricing: "per-style", mynsuLive: MYNSU_LIVE }, 200, origin);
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
