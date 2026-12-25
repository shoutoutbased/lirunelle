import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import vm from "node:vm";
import worker from "../worker.js";
import { sanitizeAttribution } from "../../assets/attribution-rules.js";
const SID = "cs_test_abc1234567890";
const ENV = { STRIPE_KEY: "rk_test_mock" };
const ORIGIN = "https://lirunelle.com";
const CART = { lines: [{ qty: 1, style: "name-necklace", metal: "gold-plated", chainStyle: "cable", chainLength: "18", font: "font-2", name: "Alice" }], code: "", pricing_version: "post-holiday-v1" };
const TAGS = { source: "tiktok", medium: "paid_social", campaign: "alice_signature", content: "alice_v1" };
const request = (path, body, origin = ORIGIN) => new Request("https://worker.test" + path, { method: "POST", headers: { Origin: origin, "Content-Type": "application/json" }, body: JSON.stringify(body) });
const ok = x => Response.json(x);
const originalFetch = globalThis.fetch;
const responseBody = async (path, body, origin) => {
  const response = await worker.fetch(request(path, body, origin), ENV);
  return [response.status, await response.json(), response.headers.get("cache-control")];
};
test("campaign labels are explicit and arbitrary or identifying values are discarded", () => {
  assert.deepEqual(sanitizeAttribution(TAGS), TAGS);
  assert.deepEqual(sanitizeAttribution({ ...TAGS, campaign: "customer@example.com", content: "15551234567", click_id: "secret" }), { source: TAGS.source, medium: TAGS.medium });
  assert.equal(sanitizeAttribution({ source: "tiktok", medium: "unknown" }), null);
  assert.equal(sanitizeAttribution({ source: "unknown", medium: "cpc" }), null);
});
test("Worker checkout retains proposed pricing, tags only allowlisted campaign fields, and verifies paid result without leaking customer details", async () => {
  let posted, paymentState = "unpaid", readCount = 0;
  globalThis.fetch = async (url, opts) => {
    if (String(url).includes("promotion_codes?")) return ok({ data: [{ id: "promo_mock", coupon: "coupon_mock" }] });
    if (String(url).endsWith("checkout/sessions") && opts.method === "POST") {
      posted = new URLSearchParams(opts.body); return ok({ id: SID, url: "https://checkout.stripe.com/c/pay/mock", amount_total: 5900, currency: "usd" });
    }
    if (String(url).endsWith("checkout/sessions/" + SID)) {
      readCount++;
      return ok({ id: SID, metadata: { receipt_v: "1", receipt_proof_hash: posted.get("metadata[receipt_proof_hash]"), marketing_source: "tiktok" }, mode: "payment", status: "complete", payment_status: paymentState, currency: "usd", amount_total: 4350, customer_details: { email: "private@example.com", address: "never return" } });
    }
    throw Error("unexpected request");
  };
  try {
    const [status, created, cache] = await responseBody("/checkout", { ...CART, attribution: { ...TAGS, extra: "private@example.com" } });
    assert.equal(status, 200); assert.equal(cache, "no-store");
    assert.equal(created.code, ""); assert.equal(created.session_id, SID);
    assert.match(created.receipt_proof, /^[a-f0-9]{64}$/);
    assert.equal(posted.get("line_items[0][price_data][unit_amount]"), "5900");
    assert.equal(posted.has("discounts[0][promotion_code]"), false);
    for (const [key, val] of Object.entries(TAGS)) {
      assert.equal(posted.get(`metadata[marketing_${key}]`), val);
      assert.equal(posted.get(`payment_intent_data[metadata][marketing_${key}]`), val);
    }
    assert.equal(posted.has("metadata[marketing_extra]"), false);
    assert.equal(posted.toString().includes(created.receipt_proof), false);
    assert.match(posted.get("metadata[receipt_proof_hash]"), /^[a-f0-9]{64}$/);
    assert.deepEqual((await responseBody("/purchase-status", { session_id: SID, proof: "bad" }))[1], { status: "invalid" });
    assert.equal(readCount, 0);
    assert.deepEqual((await responseBody("/purchase-status", { session_id: SID, proof: "0".repeat(64) }))[1], { status: "invalid" });
    assert.deepEqual((await responseBody("/purchase-status", { session_id: SID, proof: created.receipt_proof }))[1], { status: "pending" });
    paymentState = "paid";
    assert.deepEqual((await responseBody("/purchase-status", { session_id: SID, proof: created.receipt_proof }))[1], { status: "paid", amount_cents: 4350, currency: "USD" });
    assert.equal((await responseBody("/purchase-status", { session_id: SID, proof: created.receipt_proof }, "https://other.example"))[0], 403);
  } finally { globalThis.fetch = originalFetch; }
});
function storage(values = {}) {
  const map = new Map(Object.entries(values));
  return { getItem: k => map.get(k) ?? null, setItem: (k, v) => map.set(k, String(v)), removeItem: k => map.delete(k) };
}
const proof = "a".repeat(64);
const pendingKey = "lirunelle_pending_receipt_v1", paidKey = "lirunelle_paid_receipt_v1";
const receiptScript = await fs.readFile(new URL("../../assets/receipt-status.js", import.meta.url), "utf8");
async function receiptHarness({ response, pending, paid, session = SID, historyState = null, local, pixels = true } = {}) {
  const page = new Map(["[data-receipt-title]","[data-receipt-eyebrow]","[data-receipt-copy]","[data-receipt-retry]","[data-receipt-contact]"].map(k => [k, { textContent: "", hidden: true, addEventListener: () => {} }]));
  const loc = { pathname: "/thanks.html", search: session ? "?session_id=" + session : "", hash: "" };
  let fetchCount = 0, tracked = [];
  const ss = storage({ ...(pending ? { [pendingKey]: JSON.stringify(pending) } : {}), ...(paid ? { [paidKey]: JSON.stringify(paid) } : {}) });
  const ls = local || storage({ lirunelle_cart_v1: "keep", lirunelle_promo_code: "GIFT25" });
  const history = { state: historyState, replaceState: (state, title, url) => { history.state = state; assert.equal(url, "/thanks.html"); loc.search = ""; } };
  const context = {
    URLSearchParams, location: loc, history, sessionStorage: ss, localStorage: ls,
    document: { readyState: "complete", querySelector: k => page.get(k) },
    window: { PRICING: { checkout: { serverUrl: "https://worker.test" } }, LirunellePixels: { on: pixels, track: (...args) => tracked.push(args) } },
    fetch: async (url, options) => {
      fetchCount++; assert.equal(url, "https://worker.test/purchase-status");
      assert.deepEqual(JSON.parse(options.body), { session_id: SID, proof });
      return { ok: true, json: async () => response };
    }
  };
  vm.runInNewContext(receiptScript, context);
  await new Promise(resolve => setImmediate(resolve));
  return { title: page.get("[data-receipt-title]").textContent, page, ls, ss, fetchCount, tracked, history, loc };
}
test("forged/unverified return is not a purchase and cannot clear the cart; URL is stripped", async () => {
  const result = await receiptHarness({ response: { status: "paid", amount_cents: 4350, currency: "USD" } });
  assert.equal(result.loc.search, ""); assert.equal(result.fetchCount, 0);
  assert.equal(result.ls.getItem("lirunelle_cart_v1"), "keep"); assert.equal(result.tracked.length, 0);
  assert.equal(result.title, "Check your receipt.");
});
test("pending order retains cart; paid order uses Stripe amount once and strips proof", async () => {
  const pending = { id: SID, proof, at: Date.now() };
  const waiting = await receiptHarness({ pending, response: { status: "pending" } });
  assert.equal(waiting.ls.getItem("lirunelle_cart_v1"), "keep"); assert.equal(waiting.tracked.length, 0);
  const done = await receiptHarness({ pending, response: { status: "paid", amount_cents: 4350, currency: "USD" } });
  assert.equal(done.ls.getItem("lirunelle_cart_v1"), null); assert.equal(done.ss.getItem(pendingKey), null);
  assert.deepEqual(done.tracked, [["Purchase", 43.5]]);
  assert.match(done.title, /Thank you/);
  const reload = await receiptHarness({ session: "", historyState: done.history.state, paid: JSON.parse(done.ss.getItem(paidKey)) });
  assert.equal(reload.fetchCount, 0); assert.equal(reload.tracked.length, 0); assert.match(reload.title, /Thank you/);
});
test("configured pixels remain off unless explicitly enabled", async () => {
  const pending = { id: SID, proof, at: Date.now() };
  const done = await receiptHarness({ pending, pixels: false, response: { status: "paid", amount_cents: 4350, currency: "USD" } });
  assert.equal(done.tracked.length, 0); assert.match(done.title, /Thank you/);
});
test("browser saves only a same-tab allowlisted campaign, preserves direct navigation, and expires old labels", async () => {
  const ss = storage();
  globalThis.sessionStorage = ss;
  globalThis.window = {};
  try {
    globalThis.location = { search: "?utm_source=tiktok&utm_medium=paid_social&utm_campaign=alice_signature&utm_content=alice_v1&ttclid=secret" };
    await import("../../assets/checkout-attribution.js?test-first");
    assert.deepEqual(window.LirunelleAttribution.checkoutAttribution(), TAGS);
    assert.equal(ss.getItem("lirunelle_campaign_v1").includes("secret"), false);
    globalThis.location = { search: "" };
    await import("../../assets/checkout-attribution.js?test-direct");
    assert.deepEqual(window.LirunelleAttribution.checkoutAttribution(), TAGS);
    window.LirunelleAttribution.rememberReceipt(SID, proof);
    assert.equal(JSON.parse(ss.getItem(pendingKey)).id, SID);
    ss.setItem("lirunelle_campaign_v1", JSON.stringify({ touch: TAGS, at: Date.now() - 25 * 60 * 60 * 1000 }));
    assert.equal(window.LirunelleAttribution.checkoutAttribution(), null);
  } finally {
    delete globalThis.sessionStorage; delete globalThis.location; delete globalThis.window;
  }
});

test("current ad campaign labels survive browser capture, both Stripe metadata fields and a verified paid checkout", async () => {
  const campaigns = ["builder_design","daytime_grwm","gift_vlog","florence_christmas"];
  const ss = storage();
  globalThis.sessionStorage = ss;
  globalThis.window = {};
  let posted, actualAmount;
  globalThis.fetch = async (url, opts) => {
    if (String(url).includes("promotion_codes?")) return ok({ data: [{ id: "promo_mock", coupon: "coupon_mock" }] });
    if (String(url).endsWith("checkout/sessions") && opts.method === "POST") {
      posted = new URLSearchParams(opts.body);
      const subtotal = Number(posted.get("line_items[0][price_data][unit_amount]"));
      actualAmount = posted.has("discounts[0][promotion_code]") ? subtotal - Math.round(subtotal * 0.25) : subtotal;
      return ok({ id: SID, url: "https://checkout.stripe.com/c/pay/mock", amount_total: actualAmount, currency: "usd" });
    }
    if (String(url).endsWith("checkout/sessions/" + SID)) {
      return ok({
        id: SID,
        metadata: { receipt_v: "1", receipt_proof_hash: posted.get("metadata[receipt_proof_hash]"), marketing_campaign: posted.get("metadata[marketing_campaign]") },
        mode: "payment", status: "complete", payment_status: "paid", currency: "usd", amount_total: actualAmount
      });
    }
    throw Error("unexpected mock Stripe request");
  };
  try {
    for (const campaign of campaigns) {
      globalThis.location = { search: "?utm_source=tiktok&utm_medium=paid_social&utm_campaign=" + campaign + "&utm_content=customer@example.com&ttclid=private" };
      await import("../../assets/checkout-attribution.js?campaign=" + campaign);
      const captured = window.LirunelleAttribution.checkoutAttribution();
      assert.deepEqual(captured, { source: "tiktok", medium: "paid_social", campaign });
      assert.equal(ss.getItem("lirunelle_campaign_v1").includes("customer@example.com"), false);
      assert.equal(ss.getItem("lirunelle_campaign_v1").includes("ttclid"), false);
      const [status, created] = await responseBody("/checkout", { ...CART, attribution: captured });
      assert.equal(status, 200, campaign);
      assert.equal(posted.get("metadata[marketing_campaign]"), campaign, campaign);
      assert.equal(posted.get("payment_intent_data[metadata][marketing_campaign]"), campaign, campaign);
      assert.equal(posted.has("metadata[marketing_content]"), false);
      assert.equal(posted.has("payment_intent_data[metadata][marketing_content]"), false);
      assert.deepEqual((await responseBody("/purchase-status", { session_id: SID, proof: created.receipt_proof }))[1],
        { status: "paid", amount_cents: actualAmount, currency: "USD" }, campaign);
    }
  } finally {
    globalThis.fetch = originalFetch;
    delete globalThis.sessionStorage; delete globalThis.location; delete globalThis.window;
  }
});
