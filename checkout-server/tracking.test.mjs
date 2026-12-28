/* Run with: node --test checkout-server/tracking.test.mjs
   Offline: Stripe is mocked, no live calls, no charges. */
import test from "node:test";
import assert from "node:assert/strict";
import worker from "./worker.js";

const env = { STRIPE_KEY: "rk_test_mock_not_real" };
const origin = "https://lirunelle.com";
const req = (path, body, o = origin) => new Request("https://worker.test" + path, { method: "POST", headers: { Origin: o, "Content-Type": "application/json" }, body: JSON.stringify(body) });
const SID = "cs_test_a1B2c3D4e5F6g7H8i9J0";

function mockStripe(state) {
  return async (url, opt) => {
    url = String(url);
    state.calls.push({ url, method: opt && opt.method });
    if (url === "https://api.stripe.com/v1/checkout/sessions" && opt.method === "POST") {
      state.sent = new URLSearchParams(opt.body);
      return Response.json({ id: SID, url: "https://checkout.stripe.com/c/pay/mock", currency: "usd", amount_total: Number(state.sent.get("metadata[quoted_amount_cents]")) });
    }
    if (url.startsWith("https://api.stripe.com/v1/checkout/sessions?limit=1")) {
      return state.readable ? Response.json({ data: [] }) : Response.json({ error: { code: "secret_key_required" } }, { status: 403 });
    }
    if (url === "https://api.stripe.com/v1/checkout/sessions/" + SID && opt.method === "GET") {
      if (!state.readable) return Response.json({ error: { code: "permission" } }, { status: 403 });
      return Response.json({
        id: SID, created: Math.floor(Date.now() / 1000) - 60, mode: "payment",
        status: state.paid ? "complete" : "open", payment_status: state.paid ? "paid" : "unpaid", currency: "usd",
        amount_total: state.badTotal ? 1 : Number(state.sent.get("metadata[quoted_amount_cents]")),
        metadata: Object.fromEntries([...state.sent].filter(([k]) => k.startsWith("metadata[")).map(([k, v]) => [k.slice(9, -1), v])),
        customer_details: { email: "private@example.test", name: "Private Person" }
      });
    }
    throw new Error("unexpected call " + url);
  };
}

// The $43 intertwined initials necklace (plated, cable). Launch price, no discounts.
const initials = { qty: 1, style: "two-initial-disc", metal: "gold-plated", chainStyle: "cable", chainLength: "18", font: "font-7", firstInitial: "A", secondInitial: "J" };
// Keep this offline receipt/attribution test pinned to the current Worker's
// contract rather than whichever earlier flash-sale version was active.
const health = await worker.fetch(new Request("https://worker.test/health", { headers: { Origin: origin } }), env);
assert.equal(health.status, 200);
const { pricing_version: pricingVersion } = await health.json();
assert.match(pricingVersion, /^2027-[a-z0-9-]+$/);

test("checkout keeps its price, adds only clean campaign labels, and returns a proof", async () => {
  const state = { calls: [], readable: true };
  const orig = globalThis.fetch; globalThis.fetch = mockStripe(state);
  try {
    const r = await worker.fetch(req("/checkout", { lines: [initials], code: "", pricing_version: pricingVersion, expected_amount_cents: 4300,
      attribution: { source: "Instagram", medium: "paid social", campaign: "valentines", content: "jane@example.com", fbclid: "IwAR123456789", campaign_id: "120200000000001" } }), env);
    const d = await r.json();
    assert.equal(r.status, 200, JSON.stringify(d));
    assert.equal(d.amount_cents, 4300);
    assert.equal(state.sent.get("line_items[0][price_data][unit_amount]"), "4300");
    assert.equal(state.sent.get("metadata[marketing_source]"), "instagram");
    assert.equal(state.sent.get("metadata[marketing_medium]"), "paid_social");
    assert.equal(state.sent.get("metadata[marketing_campaign]"), "valentines");
    assert.equal(state.sent.get("metadata[marketing_content]"), null, "an email is never a label");
    assert.equal(state.sent.get("payment_intent_data[metadata][marketing_campaign]"), "valentines");
    assert.ok(![...state.sent.keys()].some((k) => /fbclid|campaign_id/.test(k)));
    assert.equal(state.sent.get("metadata[receipt_v]"), "3");
    assert.equal(d.session_id, SID);
    assert.match(d.receipt_proof, /^[a-f0-9]{64}$/);

    // Labels made only of digits (ad IDs) are dropped; no source means no labels at all.
    await worker.fetch(req("/checkout", { lines: [initials], code: "", pricing_version: pricingVersion, expected_amount_cents: 4300, attribution: { source: "120200000000001", campaign: "x" } }), env);
    assert.ok(![...state.sent.keys()].some((k) => k.includes("marketing_")));
  } finally { globalThis.fetch = orig; }
});

test("purchase status: guessed proofs never reach Stripe; only a paid, matching session counts; no personal data", async () => {
  const state = { calls: [], readable: true, paid: false };
  const orig = globalThis.fetch; globalThis.fetch = mockStripe(state);
  try {
    const d = await (await worker.fetch(req("/checkout", { lines: [initials], code: "", pricing_version: pricingVersion, expected_amount_cents: 4300 }), env)).json();
    const check = async (body, o) => (await worker.fetch(req("/purchase-status", body, o), env)).json();
    const before = state.calls.length;
    assert.deepEqual(await check({ session_id: SID, proof: "a".repeat(64) }), { status: "invalid" });
    assert.deepEqual(await check({ session_id: "cs_test_other123456789", proof: d.receipt_proof }), { status: "invalid" });
    assert.deepEqual(await check({ session_id: SID }), { status: "invalid" });
    assert.equal(state.calls.length, before, "no Stripe call for a bad proof");
    assert.equal((await worker.fetch(req("/purchase-status", { session_id: SID, proof: d.receipt_proof }, "https://evil.example"), env)).status, 403);

    assert.deepEqual(await check({ session_id: SID, proof: d.receipt_proof }), { status: "pending" });
    state.paid = true; state.badTotal = true;
    assert.deepEqual(await check({ session_id: SID, proof: d.receipt_proof }), { status: "pending" });
    state.badTotal = false;
    const paid = await check({ session_id: SID, proof: d.receipt_proof });
    assert.deepEqual(paid, { status: "paid", amount_cents: 4300, currency: "USD" });
    assert.ok(!JSON.stringify(paid).includes("private"));

    state.readable = false;
    assert.deepEqual(await check({ session_id: SID, proof: d.receipt_proof }), { status: "unavailable" });
  } finally { globalThis.fetch = orig; }
});

test("receipt-check reports only whether the key can read sessions", async () => {
  const state = { calls: [], readable: true };
  const orig = globalThis.fetch; globalThis.fetch = mockStripe(state);
  try {
    const r = await worker.fetch(new Request("https://worker.test/receipt-check", { headers: { Origin: origin } }), env);
    assert.deepEqual(await r.json(), { ok: true, key: true, can_read_sessions: true });
  } finally { globalThis.fetch = orig; }
});
