/* Run with node checkout-server/one-only.test.mjs. Offline: a local SQLite
   database stands in for Cloudflare D1, and Stripe is mocked. */
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import worker from "./worker.js";
import { normEmail, normAddress, cleanName, verifyStripeSignature, ONE_ONLY_PRICES } from "./one-only.js";

/* ---- a D1-shaped wrapper over node:sqlite ---- */
function d1() {
  const db = new DatabaseSync(":memory:");
  const stmt = (sql, args = []) => ({
    bind: (...a) => stmt(sql, a),
    first: async () => db.prepare(sql).get(...args) ?? null,
    run: async () => { db.prepare(sql).run(...args); return { success: true }; },
    all: async () => ({ results: db.prepare(sql).all(...args) })
  });
  return { prepare: (sql) => stmt(sql), batch: async (list) => Promise.all(list.map((s) => s.run())), raw: db };
}

/* ---- mocked Stripe ---- */
const sessions = new Map();
let created = 0, piUpdates = [];
globalThis.fetch = async (url, opts = {}) => {
  const path = url.replace("https://api.stripe.com/v1/", "");
  const form = new URLSearchParams(opts.body || "");
  if (opts.method === "POST" && path === "checkout/sessions") {
    assert.equal(form.get("allow_promotion_codes"), "false");
    assert.equal(form.get("line_items[0][quantity]"), "1");
    assert.equal(form.get("line_items[1][quantity]"), null);
    assert.equal(form.get("metadata[one_only]"), "one-only-v1");
    assert.equal(form.get("metadata[quoted_amount_cents]"), form.get("line_items[0][price_data][unit_amount]"));
    const id = "cs_test_oneonly" + String(++created).padStart(6, "0");
    const meta = {};
    for (const [k, v] of form) { const m = /^metadata\[(.+)\]$/.exec(k); if (m) meta[m[1]] = v; }
    sessions.set(id, { id, mode: "payment", status: "open", payment_status: "unpaid", currency: "usd", amount_total: Number(form.get("line_items[0][price_data][unit_amount]")),
      metadata: meta, customer_email: form.get("customer_email"), payment_intent: "pi_" + created, form });
    return new Response(JSON.stringify({ ...sessions.get(id), url: "https://checkout.stripe.com/c/pay/" + id }), { status: 200 });
  }
  if (opts.method === "GET" && path.startsWith("checkout/sessions/")) {
    const s = sessions.get(decodeURIComponent(path.split("/")[2]));
    return s ? new Response(JSON.stringify(s), { status: 200 }) : new Response('{"error":{"code":"resource_missing"}}', { status: 404 });
  }
  if (opts.method === "POST" && path.startsWith("payment_intents/")) { piUpdates.push(Object.fromEntries(form)); return new Response("{}", { status: 200 }); }
  throw new Error("unexpected Stripe call " + opts.method + " " + path);
};
function pay(id, email, address) {
  const s = sessions.get(id);
  Object.assign(s, { status: "complete", payment_status: "paid", customer_details: { email }, collected_information: { shipping_details: { name: "X", address } } });
  return s;
}

const SITE = "https://lirunelle.com";
const env = { STRIPE_KEY: "rk_test_x", ONE_ONLY_LIVE: "true", ONE_ONLY_SALT: "test-salt-0123456789abcdef", ONE_ONLY_DB: d1(), STRIPE_WEBHOOK_SECRET: "whsec_test" };
async function call(method, path, body, e = env, origin = SITE, headers = {}) {
  const res = await worker.fetch(new Request("https://w.example" + path, { method, headers: { Origin: origin, "Content-Type": "application/json", ...headers }, body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body) }), e);
  return { status: res.status, body: await res.json() };
}
const order = (o = {}) => ({ email: "Maya.Rose+gift@gmail.com", their_name: "Jordan", buyer_first: "Alex", metal: "gold-plated", length: "18", registry_opt_in: true, expected_amount_cents: 9900, ...o });
const home = { line1: "12 Oak Street", line2: "Apt 4", city: "Austin", state: "TX", postal_code: "78701", country: "US" };

/* ---- cleaning ---- */
assert.equal(normEmail(" Maya.Rose+gift@GoogleMail.com "), "mayarose@gmail.com");
assert.equal(normEmail("a.b+x@outlook.com"), "a.b@outlook.com");
assert.equal(normEmail("not an email"), "");
assert.equal(normAddress(home), normAddress({ line1: "12 oak st.", line2: "apartment #4", postal_code: "78701-1234", country: "us" }));
assert.notEqual(normAddress(home), normAddress({ ...home, line2: "Apt 5" }));
assert.equal(cleanName("Jordan", 12), "Jordan");
assert.equal(cleanName("Mary Kate", 12), "Mary Kate");
assert.equal(cleanName("Christopherrr", 12), "");
assert.equal(cleanName("<b>x</b>", 12), "");
assert.deepEqual(ONE_ONLY_PRICES, { "gold-plated": 9900, "rose-gold-plated": 9900, "silver-plated": 9900, "sterling-silver": 11900 });

/* ---- closed until every setting exists ---- */
for (const missing of ["ONE_ONLY_LIVE", "ONE_ONLY_SALT", "ONE_ONLY_DB", "STRIPE_KEY"]) {
  const e = { ...env, [missing]: undefined };
  assert.equal((await call("GET", "/one-only/status", undefined, e)).body.live, false);
  assert.equal((await call("POST", "/one-only/checkout", order(), e)).status, 503);
}
assert.equal((await call("POST", "/one-only/checkout", order(), env, "https://evil.example")).status, 403);

/* ---- status and checks ---- */
let r = await call("GET", "/one-only/status");
assert.deepEqual([r.body.live, r.body.next_number, r.body.registered, r.body.prices.plated, r.body.prices.sterling], [true, 1, 0, 99, 119]);
assert.equal((await call("POST", "/one-only/check", { email: "maya.rose@gmail.com" })).body.available, true);

/* ---- checkout refuses bad input and wrong prices ---- */
for (const [o, err] of [[{ their_name: "" }, "name"], [{ their_name: "Bartholomew Jr" }, "name"], [{ metal: "platinum" }, "metal"], [{ length: "30" }, "length"],
  [{ expected_amount_cents: 4950 }, "amount_mismatch"], [{ metal: "sterling-silver" }, "amount_mismatch"], [{ email: "x" }, "email"]]) {
  r = await call("POST", "/one-only/checkout", order(o));
  assert.equal(r.status, 400); assert.equal(r.body.error, err);
}
r = await call("POST", "/one-only/checkout", order({ metal: "sterling-silver", expected_amount_cents: 11900 }));
assert.equal(r.status, 200); assert.equal(r.body.amount_cents, 11900);

/* ---- first order: pays, registers No. 0001 ---- */
r = await call("POST", "/one-only/checkout", order());
assert.equal(r.status, 200); assert.equal(r.body.amount_cents, 9900);
const first = [...sessions.keys()].pop();
const sent = sessions.get(first).form;
assert.equal(sent.get("customer_email"), "Maya.Rose+gift@gmail.com");
assert.equal(sent.get("success_url"), SITE + "/one-only-thanks.html?session_id={CHECKOUT_SESSION_ID}");
assert.match(sent.get("metadata[piece_1]"), /Jordan.*LI-DY3-D001171/);
assert.equal((await call("POST", "/one-only/claim", { session_id: first })).body.status, "pending");
pay(first, "maya.rose+gift@gmail.com", home);
r = await call("POST", "/one-only/claim", { session_id: first });
assert.deepEqual(r.body, { status: "registered", number: 1, label: "No. 0001" });
assert.deepEqual((await call("POST", "/one-only/claim", { session_id: first })).body, r.body, "claim again = same number");
assert.equal(piUpdates.pop()["metadata[one_only_number]"], "No. 0001");

/* ---- the same person again ---- */
assert.equal((await call("POST", "/one-only/check", { email: "mayarose@gmail.com" })).body.available, false);
r = await call("POST", "/one-only/checkout", order({ email: "m.a.y.a.rose@gmail.com" }));
assert.equal(r.body.error, "already_used");

/* ---- new email, same address: paid, then flagged for refund ---- */
r = await call("POST", "/one-only/checkout", order({ email: "other@example.com" }));
const second = [...sessions.keys()].pop();
pay(second, "other@example.com", { ...home, line1: "12 OAK ST", line2: "#4" });
r = await call("POST", "/one-only/claim", { session_id: second });
assert.deepEqual(r.body, { status: "duplicate", reason: "address" });
assert.match(piUpdates.pop()["metadata[one_only_refund]"], /duplicate address/);

/* ---- two checkouts that both started before either paid (same email) ---- */
await call("POST", "/one-only/checkout", order({ email: "race@example.com" }));
const raceA = [...sessions.keys()].pop();
await call("POST", "/one-only/checkout", order({ email: "race@example.com" }));
const raceB = [...sessions.keys()].pop();
pay(raceA, "race@example.com", { ...home, line1: "1 Elm Rd", line2: "" });
pay(raceB, "race@example.com", { ...home, line1: "9 Pine Rd", line2: "" });
assert.equal((await call("POST", "/one-only/claim", { session_id: raceA })).body.label, "No. 0002");
assert.deepEqual((await call("POST", "/one-only/claim", { session_id: raceB })).body, { status: "duplicate", reason: "email" });

/* ---- webhook ---- */
await call("POST", "/one-only/checkout", order({ email: "hook@example.com", registry_opt_in: false }));
const hooked = pay([...sessions.keys()].pop(), "hook@example.com", { ...home, line1: "5 Birch Ln", line2: "" });
const payload = JSON.stringify({ type: "checkout.session.completed", data: { object: hooked } });
const t = Math.floor(Date.now() / 1000);
const { createHmac } = await import("node:crypto");
const good = "t=" + t + ",v1=" + createHmac("sha256", "whsec_test").update(t + "." + payload).digest("hex");
assert.equal((await call("POST", "/one-only/webhook", payload, env, "", { "Stripe-Signature": "t=" + t + ",v1=" + "0".repeat(64) })).status, 400);
r = await call("POST", "/one-only/webhook", payload, env, "", { "Stripe-Signature": good });
assert.deepEqual(r.body, { received: true, status: "registered" });
assert.equal((await call("POST", "/one-only/claim", { session_id: hooked.id })).body.label, "No. 0003", "thank-you page sees the webhook's number");
assert.equal(await verifyStripeSignature("whsec_test", good, payload, (t + 600) * 1000), false, "old signatures refused");

/* ---- registry: names only when opted in ---- */
r = await call("GET", "/one-only/registry?no=1");
assert.equal(r.body.registered, true); assert.equal(r.body.names, "Alex \u2192 Jordan"); assert.match(r.body.month, /^[A-Z][a-z]{2} \d{4}$/);
assert.equal((await call("GET", "/one-only/registry?no=3")).body.names, null);
assert.equal((await call("GET", "/one-only/registry?no=50")).body.registered, false);
r = await call("GET", "/one-only/status");
assert.deepEqual([r.body.registered, r.body.next_number], [3, 4]);

/* ---- nothing personal stored in plain text ---- */
const dump = JSON.stringify(env.ONE_ONLY_DB.raw.prepare("SELECT * FROM one_only").all()) + JSON.stringify(env.ONE_ONLY_DB.raw.prepare("SELECT * FROM one_only_flags").all());
for (const s of ["maya", "gmail", "oak", "78701", "race@", "hook@"]) assert.ok(!dump.toLowerCase().includes(s), "stored in plain text: " + s);

/* ---- the cart checkout is untouched ---- */
assert.equal((await call("GET", "/nope")).status, 404);
console.log("one-only tests passed");
