import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import vm from "node:vm";
import worker from "../worker.js";
const context = { window: {} };
vm.runInNewContext(await fs.readFile(new URL("../../assets/pricing-config.js", import.meta.url), "utf8"), context);
const P = context.window.PRICING;
const VERSION = P.checkout.pricingVersion;
const ENV = { STRIPE_KEY: "rk_test_mock" };
const ORIGIN = "https://lirunelle.com";
const request = (body) => new Request("https://worker.test/checkout", { method: "POST", headers: { Origin: ORIGIN, "Content-Type": "application/json" }, body: JSON.stringify(body) });
const mockSessionId = "cs_test_abc123456789";
const originalFetch = globalThis.fetch;
function item(style, metal = "gold-plated", chainStyle = "cable", qty = 1) {
  const picture = !P.fontsFor(style).length && style !== "hebrew-name";
  return { style, metal, chainStyle, qty, chainLength: "18", font: "font-" + (P.fontsFor(style)[0] || 1), name: "Alice", ...(picture ? { design: "picture" } : {}) };
}
function installMock({ percentOverride, noPromo = false, mismatch = false } = {}) {
  const calls = []; let form, couponPercent = 0;
  globalThis.fetch = async (url, opts) => {
    calls.push([url, opts.method]);
    if (String(url).includes("promotion_codes?")) {
      const code = new URL(url).searchParams.get("code");
      couponPercent = code === "MULTI10" ? 10 : code === "MULTI15" ? 15 : 0;
      return Response.json({ data: noPromo ? [] : [{ id: "promo_mock", coupon: "coupon_mock" }] });
    }
    if (String(url).endsWith("coupons/coupon_mock")) return Response.json({ id: "coupon_mock", valid: true, percent_off: percentOverride ?? couponPercent });
    if (String(url).endsWith("checkout/sessions") && opts.method === "POST") {
      form = new URLSearchParams(opts.body);
      let subtotal = 0;
      for (let i = 0; form.has(`line_items[${i}][quantity]`); i++) subtotal += Number(form.get(`line_items[${i}][quantity]`)) * Number(form.get(`line_items[${i}][price_data][unit_amount]`));
      const amount = subtotal - Math.round(subtotal * (form.has("discounts[0][coupon]") ? couponPercent : 0) / 100);
      return Response.json({ id: mockSessionId, url: "https://checkout.stripe.com/c/pay/mock", currency: "usd", amount_total: amount + (mismatch ? 1 : 0) });
    }
    throw Error("unexpected fetch");
  };
  return { calls, getForm: () => form };
}
async function checkout(lines, other = {}) {
  const r = await worker.fetch(request({ pricing_version: VERSION, lines, ...other }), ENV);
  return [r.status, await r.json()];
}
test("all 17 style prices match the backend for plated and available sterling; name fonts/chain prices unchanged", async () => {
  try {
    assert.equal(Object.keys(P.stylePrices).length, 17);
    assert.deepEqual(Array.from(P.fontsFor("name-necklace")), [2, 11]);
    for (const [style, prices] of Object.entries(P.stylePrices)) {
      for (const metal of ["gold-plated","sterling-silver"]) {
        if (metal === "sterling-silver" && prices[1] == null) {
          const [status, body] = await checkout([item(style, metal)]); assert.equal(status, 400); assert.equal(body.error, "metal"); continue;
        }
        installMock();
        const [status, body] = await checkout([item(style, metal)]);
        assert.equal(status, 200, style); assert.equal(body.pricing_version, VERSION);
        assert.equal(body.amount_cents, P.priceFor(style, metal, "cable") * 100, style);
        assert.equal(body.code, "");
        installMock();
        const [premiumStatus, premium] = await checkout([item(style, metal, "paperclip")]);
        assert.equal(premiumStatus, 200, style);
        assert.equal(premium.amount_cents, P.priceFor(style, metal, "paperclip") * 100, style);
      }
    }
  } finally { globalThis.fetch = originalFetch; }
});
test("automatic real 10% for 2 and 15% for 3; check actual Stripe coupon and exact amount", async () => {
  try {
    let mock = installMock();
    let [status, body] = await checkout([item("name-necklace"), item("coin-keychain")]);
    assert.equal(status, 200); assert.equal(body.amount_cents, 8190); assert.equal(body.code,"MULTI10");
    assert.equal(mock.getForm().get("discounts[0][coupon]"), "coupon_mock");
    mock = installMock();
    [status, body] = await checkout([item("name-necklace","gold-plated","cable",3)]);
    assert.equal(status, 200); assert.equal(body.amount_cents, 15045); assert.equal(body.code, "MULTI15");
    for (const options of [{ percentOverride: 25 }, { noPromo: true }]) {
      mock = installMock(options);
      [status, body] = await checkout([item("name-necklace","gold-plated","cable",2)]);
      assert.equal(status, 400); assert.equal(body.error, "promotion_unavailable"); assert.equal(mock.getForm(), undefined);
    }
    mock = installMock({ mismatch: true });
    [status, body] = await checkout([item("name-necklace")]);
    assert.equal(status, 400); assert.equal(body.error, "amount_mismatch");
    assert.equal(body.url, undefined);
  } finally { globalThis.fetch = originalFetch; }
});
test("stale pricing clients and retired codes fail closed, and price banner never claims a single-piece markdown", async () => {
  try {
    const mock = installMock();
    for (const version of ["old", undefined]) {
      const [status, body] = await checkout([item("name-necklace")], { pricing_version: version });
      assert.equal(status, 400); assert.equal(body.error, "pricing_version");
    }
    const [status, body] = await checkout([item("name-necklace")], { code: "GIFT25" });
    assert.equal(status, 400); assert.equal(body.error, "promo_ended");
    assert.equal(mock.calls.length, 0);
    const el = { innerHTML: "", hidden: true, getAttribute() { return ""; } };
    const context = { window: { PRICING: P }, document: { readyState: "complete", querySelectorAll() { return [el]; } } };
    vm.runInNewContext(await fs.readFile(new URL("../../assets/sale-prices.js", import.meta.url), "utf8"), context);
    assert.equal(context.window.LirunelleSale, undefined);
    assert.match(el.innerHTML, /Buy 2, save 10%/); assert.match(el.innerHTML, /Buy 3\+, save 15%/);
    assert.match(el.innerHTML, /Automatically applied in cart/); assert.equal(el.hidden, false);
    assert.doesNotMatch(el.innerHTML, /GIFT25|<s>|25%/);
    assert.equal(P.checkout.giftCardLink, "");
    assert.equal(P.checkout.giftCardPrice, 74);
  } finally { globalThis.fetch = originalFetch; }
});
