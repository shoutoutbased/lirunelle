/* Lirunelle One Only: a numbered heart necklace each person can buy once.

   What this enforces, and nothing more (the listing says the same):
   - one per email address, checked before payment (Gmail dots and +tags
     count as the same address), and the email is locked on Stripe's page;
   - one per US shipping address, checked when the payment is confirmed
     (Stripe collects the address after this server). A second paid order to
     a used email or address is flagged for a refund before anything is made;
   - one piece per checkout, at a fixed price, with no discount codes;
   - every paid order gets the next registered number (No. 0001, 0002...),
     which is engraved on the back.

   Emails and addresses are stored only as keyed hashes (HMAC-SHA256 with
   ONE_ONLY_SALT), never in plain text. Names are stored only when the buyer
   ticks the registry box, and only first names are shown.

   Settings (all four are needed, otherwise the page shows "opening soon"):
     ONE_ONLY_LIVE          variable: "true" to open sales
     ONE_ONLY_SALT          secret: any long random string; never change it
                            once sales start, or old orders stop matching
     ONE_ONLY_DB            D1 database binding (see wrangler.toml)
     STRIPE_KEY             the existing Stripe key
   Optional:
     STRIPE_WEBHOOK_SECRET  secret for the /one-only/webhook endpoint
                            (event checkout.session.completed). Without it,
                            orders register when the thank-you page loads.

   Jeweliful product: Engrave Lab "One Only Heart Necklace" LI-DY3-D001171.
   Front line 1 = their name (up to 12 letters), fixed "ONE ONLY" under it.
   Back engraving (+$5 at Jeweliful, up to 7 letters) = "No. 0042". */

export const ONE_ONLY_VERSION = "one-only-v1";
export const ONE_ONLY_SKU = "Jeweliful LI-DY3-D001171";
/* Fixed prices in cents. Costs: piece $14.90 plated / $19.90 sterling, back
   engraving $5, US shipping $6, pouch and card $1.30, Stripe 2.9% + 30c:
   keeps $68.63 / $83.05 a sale. No code ever applies. */
export const ONE_ONLY_PRICES = { "gold-plated": 9900, "rose-gold-plated": 9900, "silver-plated": 9900, "sterling-silver": 11900 };
const METAL_NAMES = { "gold-plated": "gold plated", "rose-gold-plated": "rose gold plated", "silver-plated": "silver plated", "sterling-silver": "925 sterling silver" };
const LENGTHS = ["14", "16", "18", "20", "22", "24"];
const SESSION_ID_RE = /^cs_(?:live|test)_[A-Za-z0-9_-]{10,200}$/;

/* ---------- cleaning ---------- */
export function normEmail(raw) {
  const e = String(raw == null ? "" : raw).trim().toLowerCase();
  const m = /^([^\s@]{1,64})@([a-z0-9.-]{1,190}\.[a-z]{2,24})$/.exec(e);
  if (!m) return "";
  let [, local, domain] = m;
  if (domain === "googlemail.com") domain = "gmail.com";
  local = local.split("+")[0];
  if (domain === "gmail.com") local = local.replace(/\./g, "");
  return local ? local + "@" + domain : "";
}
const ABBR = { street: "st", avenue: "ave", road: "rd", drive: "dr", boulevard: "blvd", lane: "ln", court: "ct", place: "pl", terrace: "ter",
  circle: "cir", highway: "hwy", parkway: "pkwy", square: "sq", apartment: "", apt: "", suite: "", ste: "", unit: "", building: "", bldg: "", floor: "", fl: "", room: "", rm: "",
  north: "n", south: "s", east: "e", west: "w", northeast: "ne", northwest: "nw", southeast: "se", southwest: "sw", number: "", no: "" };
function words(s) {
  return String(s == null ? "" : s).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/#/g, " ").replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean).map((w) => (w in ABBR ? ABBR[w] : w)).filter(Boolean);
}
export function normAddress(a) {
  if (!a || typeof a !== "object") return "";
  const zip = String(a.postal_code || "").replace(/[^0-9]/g, "").slice(0, 5);
  const country = String(a.country || "").toUpperCase();
  const street = words(a.line1).concat(words(a.line2)).join(" ");
  if (!street || !zip || !country) return "";
  return [country, zip, street].join("|");
}
/* Their name as Jeweliful's buyer line takes it: letters, spaces, an
   apostrophe or a hyphen; up to 12 letters (spaces are free). */
export function cleanName(raw, maxLetters) {
  const s = String(raw == null ? "" : raw).replace(/\s+/g, " ").trim();
  if (!/^[A-Za-z][A-Za-z' -]*$/.test(s)) return "";
  const letters = s.replace(/[^A-Za-z]/g, "").length;
  return letters >= 1 && letters <= maxLetters && s.length <= maxLetters + 4 ? s : "";
}
export function serialLabel(n) { return "No. " + String(n).padStart(4, "0"); }

/* ---------- storage ---------- */
async function keyedHash(env, kind, value) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode("lirunelle-one-only:" + env.ONE_ONLY_SALT), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(kind + ":" + value));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}
export function isReady(env) {
  return !!(env && env.ONE_ONLY_LIVE === "true" && env.ONE_ONLY_DB && env.ONE_ONLY_SALT && String(env.ONE_ONLY_SALT).length >= 16 && env.STRIPE_KEY);
}
const schemaDone = new WeakSet();
async function schema(db) {
  if (schemaDone.has(db)) return;
  await db.batch([
    db.prepare("CREATE TABLE IF NOT EXISTS one_only (serial INTEGER PRIMARY KEY AUTOINCREMENT, session_id TEXT NOT NULL UNIQUE, email_hash TEXT NOT NULL UNIQUE, address_hash TEXT NOT NULL UNIQUE, created_at INTEGER NOT NULL, names TEXT)"),
    db.prepare("CREATE TABLE IF NOT EXISTS one_only_flags (session_id TEXT PRIMARY KEY, reason TEXT NOT NULL, created_at INTEGER NOT NULL)")
  ]);
  schemaDone.add(db);
}
async function emailTaken(env, emailHash) {
  const row = await env.ONE_ONLY_DB.prepare("SELECT serial FROM one_only WHERE email_hash = ?").bind(emailHash).first();
  return !!row;
}

/* ---------- registration (thank-you page and webhook both land here) ---------- */
function shippingOf(session) {
  const s = session.shipping_details || (session.collected_information && session.collected_information.shipping_details) || null;
  return s && s.address ? s.address : null;
}
export async function register(env, session, now = Date.now()) {
  const meta = (session && session.metadata) || {};
  if (!session || meta.one_only !== ONE_ONLY_VERSION || !SESSION_ID_RE.test(session.id || "")) return { status: "invalid" };
  if (session.mode !== "payment" || session.status !== "complete" || session.payment_status !== "paid" || session.currency !== "usd" ||
      String(session.amount_total) !== meta.quoted_amount_cents) return { status: "pending" };
  const db = env.ONE_ONLY_DB;
  await schema(db);
  const existing = await db.prepare("SELECT serial FROM one_only WHERE session_id = ?").bind(session.id).first();
  if (existing) return { status: "registered", number: existing.serial, label: serialLabel(existing.serial) };
  const flagged = await db.prepare("SELECT reason FROM one_only_flags WHERE session_id = ?").bind(session.id).first();
  if (flagged) return { status: "duplicate", reason: flagged.reason };
  const email = normEmail((session.customer_details && session.customer_details.email) || session.customer_email);
  const address = normAddress(shippingOf(session));
  if (!email || !address) return { status: "pending" };
  const emailHash = await keyedHash(env, "email", email), addressHash = await keyedHash(env, "address", address);
  /* The email was checked before payment under the hash kept in metadata;
     if Stripe somehow holds a different one, both must be unused. */
  const checkoutHash = /^[a-f0-9]{64}$/.test(meta.oo_email_hash || "") ? meta.oo_email_hash : emailHash;
  const reasonFor = async () => {
    const e = await db.prepare("SELECT serial FROM one_only WHERE email_hash = ? OR email_hash = ?").bind(emailHash, checkoutHash).first();
    if (e) return "email";
    const a = await db.prepare("SELECT serial FROM one_only WHERE address_hash = ?").bind(addressHash).first();
    return a ? "address" : "";
  };
  let reason = await reasonFor();
  if (!reason) {
    const names = meta.oo_opt_in === "yes" ? [meta.oo_buyer_first, meta.oo_their_name].filter(Boolean).join(" \u2192 ").slice(0, 60) : null;
    try {
      const res = await db.prepare("INSERT INTO one_only (session_id, email_hash, address_hash, created_at, names) VALUES (?, ?, ?, ?, ?) RETURNING serial")
        .bind(session.id, emailHash, addressHash, now, names).first();
      if (res && res.serial) {
        await noteOnStripe(env, session, res.serial);
        return { status: "registered", number: res.serial, label: serialLabel(res.serial) };
      }
    } catch (e) {
      /* A unique key refused it: another order got there first (same email or
         address, even at the same moment), or this session just registered. */
      const again = await db.prepare("SELECT serial FROM one_only WHERE session_id = ?").bind(session.id).first();
      if (again) return { status: "registered", number: again.serial, label: serialLabel(again.serial) };
      reason = (await reasonFor()) || "conflict";
    }
  }
  await db.prepare("INSERT OR IGNORE INTO one_only_flags (session_id, reason, created_at) VALUES (?, ?, ?)").bind(session.id, reason || "conflict", now).run();
  await noteOnStripe(env, session, 0, reason || "conflict");
  return { status: "duplicate", reason: reason || "conflict" };
}
/* Writes the number (or the refund flag) onto the Stripe payment, so it
   shows next to the order. Best effort: a key without write access just
   leaves the number in the registry and on the thank-you page. */
async function noteOnStripe(env, session, serial, reason) {
  const pi = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent && session.payment_intent.id;
  if (!pi || !/^pi_[A-Za-z0-9]+$/.test(pi) || !env.__stripe) return;
  const form = new URLSearchParams();
  if (serial) { form.set("metadata[one_only_number]", serialLabel(serial)); form.set("metadata[one_only_back_engraving]", serialLabel(serial)); }
  else form.set("metadata[one_only_refund]", "duplicate " + reason + ": refund before ordering from Jeweliful");
  try { await env.__stripe(env, "POST", "payment_intents/" + pi, form); } catch (e) {}
}

/* ---------- checkout ---------- */
export async function createOneOnlySession(env, body, site) {
  const email = normEmail(body.email);
  if (!email) throw new Error("email");
  const their = cleanName(body.their_name, 12);
  if (!their) throw new Error("name");
  const buyerFirst = body.buyer_first ? cleanName(body.buyer_first, 20) : "";
  if (body.buyer_first && !buyerFirst) throw new Error("buyer_name");
  const metal = Object.prototype.hasOwnProperty.call(ONE_ONLY_PRICES, body.metal) ? body.metal : "";
  if (!metal) throw new Error("metal");
  const length = LENGTHS.includes(String(body.length)) ? String(body.length) : "";
  if (!length) throw new Error("length");
  const cents = ONE_ONLY_PRICES[metal];
  if (body.expected_amount_cents !== cents) throw new Error("amount_mismatch");
  const optIn = body.registry_opt_in === true;
  await schema(env.ONE_ONLY_DB);
  const emailHash = await keyedHash(env, "email", email);
  if (await emailTaken(env, emailHash)) throw new Error("already_used");

  const rawEmail = String(body.email).trim();
  const form = new URLSearchParams();
  form.set("mode", "payment");
  form.set("customer_email", rawEmail);
  form.set("success_url", site + "/one-only-thanks.html?session_id={CHECKOUT_SESSION_ID}");
  form.set("cancel_url", site + "/one-only.html");
  form.set("shipping_address_collection[allowed_countries][0]", "US");
  form.set("phone_number_collection[enabled]", "false");
  form.set("allow_promotion_codes", "false");
  form.set("line_items[0][price_data][currency]", "usd");
  form.set("line_items[0][price_data][unit_amount]", String(cents));
  form.set("line_items[0][price_data][product_data][name]", "One Only Heart Necklace, " + METAL_NAMES[metal] + ", cable chain " + length + "in");
  form.set("line_items[0][price_data][product_data][description]", "Front: " + their + " over ONE ONLY. Back: your registered number.");
  form.set("line_items[0][quantity]", "1");
  const piece = [their, "One Only heart", METAL_NAMES[metal], "cable " + length + "in", "front line 1 in font 1", "back = registered number (assigned after payment)", ONE_ONLY_SKU].join(", ");
  form.set("metadata[one_only]", ONE_ONLY_VERSION);
  form.set("metadata[piece_1]", piece.slice(0, 480));
  form.set("metadata[pieces]", "1");
  form.set("metadata[oo_email_hash]", emailHash);
  form.set("metadata[oo_their_name]", their);
  if (buyerFirst) form.set("metadata[oo_buyer_first]", buyerFirst);
  form.set("metadata[oo_metal]", metal);
  form.set("metadata[oo_length]", length);
  form.set("metadata[oo_opt_in]", optIn ? "yes" : "no");
  form.set("metadata[pricing_version]", ONE_ONLY_VERSION);
  form.set("metadata[quoted_amount_cents]", String(cents));
  form.set("payment_intent_data[metadata][one_only]", ONE_ONLY_VERSION);
  form.set("payment_intent_data[description]", ("Lirunelle One Only: " + their).slice(0, 1000));
  form.set("custom_text[submit][message]", ("Engraving: \u201c" + their + "\u201d over ONE ONLY on the front, your registered number on the back. One per person: a second order to the same email or shipping address is refunded before anything is made.").slice(0, 1200));
  const session = await env.__stripe(env, "POST", "checkout/sessions", form);
  if (!session.url || !/^https:\/\/checkout\.stripe\.com\//.test(session.url) || session.currency !== "usd" || session.amount_total !== cents) {
    if (session.id && SESSION_ID_RE.test(session.id)) { try { await env.__stripe(env, "POST", "checkout/sessions/" + session.id + "/expire", new URLSearchParams()); } catch (_) {} }
    throw new Error("amount_mismatch");
  }
  return { url: session.url, amount_cents: cents, pricing_version: ONE_ONLY_VERSION };
}

/* ---------- webhook signature (Stripe-Signature: t=...,v1=...) ---------- */
export async function verifyStripeSignature(secret, header, payload, now = Date.now(), toleranceSec = 300) {
  if (!secret || !header) return false;
  const parts = Object.create(null), v1 = [];
  for (const p of String(header).split(",")) { const i = p.indexOf("="); if (i < 1) continue; const k = p.slice(0, i).trim(), v = p.slice(i + 1).trim(); if (k === "v1") v1.push(v); else parts[k] = v; }
  const t = Number(parts.t);
  if (!Number.isFinite(t) || Math.abs(now / 1000 - t) > toleranceSec || !v1.length) return false;
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(t + "." + payload));
  const hex = Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
  return v1.some((s) => s.length === hex.length && [...s].reduce((d, c, i) => d | (c.charCodeAt(0) ^ hex.charCodeAt(i)), 0) === 0);
}

/* ---------- routes ---------- */
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export async function handleOneOnly(request, env, h) {
  const { json, origin, allowed, site, stripe } = h;
  const url = new URL(request.url);
  const path = url.pathname;
  const ready = isReady(env);
  const e = { ...env, __stripe: stripe };

  if (path === "/one-only/status" && request.method === "GET") {
    const prices = { plated: ONE_ONLY_PRICES["gold-plated"] / 100, sterling: ONE_ONLY_PRICES["sterling-silver"] / 100 };
    if (!ready) return json({ live: false, prices }, 200, origin);
    await schema(env.ONE_ONLY_DB);
    const row = await env.ONE_ONLY_DB.prepare("SELECT COUNT(*) AS n, MAX(serial) AS top FROM one_only").first();
    const registered = (row && row.n) || 0;
    return json({ live: true, prices, registered, next_number: ((row && row.top) || 0) + 1, version: ONE_ONLY_VERSION }, 200, origin);
  }
  if (path === "/one-only/registry" && request.method === "GET") {
    const no = parseInt(url.searchParams.get("no") || "", 10);
    if (!ready) return json({ live: false }, 200, origin);
    if (!Number.isSafeInteger(no) || no < 1 || no > 999999) return json({ error: "number" }, 400, origin);
    await schema(env.ONE_ONLY_DB);
    const row = await env.ONE_ONLY_DB.prepare("SELECT serial, created_at, names FROM one_only WHERE serial = ?").bind(no).first();
    if (!row) return json({ live: true, number: no, label: serialLabel(no), registered: false }, 200, origin);
    const d = new Date(row.created_at);
    return json({ live: true, number: row.serial, label: serialLabel(row.serial), registered: true, month: MONTHS[d.getUTCMonth()] + " " + d.getUTCFullYear(), names: row.names || null }, 200, origin);
  }
  if (path === "/one-only/webhook" && request.method === "POST") {
    if (!ready || !env.STRIPE_WEBHOOK_SECRET) return json({ error: "not_set_up" }, 503, origin);
    const payload = await request.text();
    if (!(await verifyStripeSignature(env.STRIPE_WEBHOOK_SECRET, request.headers.get("Stripe-Signature"), payload))) return json({ error: "signature" }, 400, origin);
    let event; try { event = JSON.parse(payload); } catch (_) { return json({ error: "bad_json" }, 400, origin); }
    if (event && event.type === "checkout.session.completed" && event.data && event.data.object && (event.data.object.metadata || {}).one_only === ONE_ONLY_VERSION) {
      const result = await register(e, event.data.object);
      return json({ received: true, status: result.status }, 200, origin);
    }
    return json({ received: true }, 200, origin);
  }

  if (request.method !== "POST" || !["/one-only/check", "/one-only/checkout", "/one-only/claim"].includes(path)) return json({ error: "not_found" }, 404, origin);
  if (!allowed.includes(origin)) return json({ error: "origin" }, 403, origin);
  if (!ready) return json({ error: "not_open" }, 503, origin);
  let body; try { body = await request.json(); } catch (_) { return json({ error: "bad_json" }, 400, origin); }
  body = body && typeof body === "object" ? body : {};
  try {
    if (path === "/one-only/check") {
      const email = normEmail(body.email);
      if (!email) return json({ error: "email" }, 400, origin);
      await schema(env.ONE_ONLY_DB);
      return json({ available: !(await emailTaken(env, await keyedHash(env, "email", email))) }, 200, origin);
    }
    if (path === "/one-only/checkout") return json(await createOneOnlySession(e, body, site), 200, origin);
    /* claim: the thank-you page asks for its number. Answers only the
       number or the order's state, never names, email or address. */
    const id = body.session_id;
    if (typeof id !== "string" || !SESSION_ID_RE.test(id)) return json({ status: "invalid" }, 400, origin);
    let session;
    try { session = await stripe(env, "GET", "checkout/sessions/" + encodeURIComponent(id)); }
    catch (_) { return json({ status: "unavailable" }, 200, origin); }
    if (session.id !== id) return json({ status: "invalid" }, 200, origin);
    const r = await register(e, session);
    return json(r.status === "registered" ? { status: r.status, number: r.number, label: r.label } : { status: r.status, reason: r.reason }, 200, origin);
  } catch (err) {
    const m = String((err && err.message) || "error");
    return json({ error: m.startsWith("stripe:") ? "stripe" : m }, m.startsWith("stripe:") ? 502 : 400, origin);
  }
}
