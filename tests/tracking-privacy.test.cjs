/* Run with node tests/tracking-privacy.test.cjs. Checks that assets/pixels.js
   sends only allow-listed fields and never personal or Stripe data. */
const fs = require("node:fs"), vm = require("node:vm"), assert = require("node:assert/strict"), path = require("node:path");
const raw = fs.readFileSync(path.resolve(__dirname, "../assets/pixels.js"), "utf8");
assert.match(raw, /umami: "",/, "IDs stay empty in the repo until Joshua pastes his own");
assert.match(raw, /meta: "",/);

function run({ search = "", referrer = "", gpc = false, store = {}, ids = { umami: "8f3c1d2e-1a2b-4c3d-9e8f-0a1b2c3d4e5f", meta: "" } } = {}) {
  const src = raw.replace('umami: "",', `umami: "${ids.umami}",`).replace('meta: "",', `meta: "${ids.meta}",`);
  const mem = new Map(Object.entries(store)), sess = new Map();
  const sent = [], replaced = [], appended = [];
  const loc = { search, pathname: "/thanks.html", hash: "", hostname: "lirunelle.com", origin: "https://lirunelle.com" };
  const window = { umami: { track: (n, d) => sent.push([n, d]) }, PRICING: { pricedStyles: ["two-initial-disc", "horizontal-bar"], isMynsu: () => false }, addEventListener() {} };
  const document = { readyState: "complete", referrer, head: { appendChild: (n) => appended.push(n) }, createElement: () => ({ setAttribute() {}, addEventListener() {}, style: {} }), querySelector: () => null, addEventListener() {} };
  const ctx = { window, document, location: loc, navigator: { globalPrivacyControl: gpc }, history: { state: null, replaceState: (s, t, u) => { replaced.push(u); } },
    localStorage: { getItem: (k) => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) },
    sessionStorage: { getItem: (k) => sess.has(k) ? sess.get(k) : null, setItem: (k, v) => sess.set(k, String(v)), removeItem: (k) => sess.delete(k) },
    URL, URLSearchParams, JSON, Date, Math, Object, Array, String, Number, isFinite, setTimeout: () => 0, MutationObserver: undefined };
  ctx.window.window = ctx.window;
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return { T: ctx.window.LirunelleTracking, legacy: ctx.window.LirunellePixels, beforeSend: ctx.window.lirunelleUmamiBeforeSend, sent, replaced, mem, appended };
}

// Stripe's session ID leaves the address bar before anything can send it.
let r = run({ search: "?session_id=cs_test_a1B2c3D4e5F6g7H8i9J0&utm_source=Instagram&utm_medium=paid_social" });
assert.equal(r.T.returnSession(), "cs_test_a1B2c3D4e5F6g7H8i9J0");
assert.equal(r.replaced[0], "/thanks.html?utm_source=Instagram&utm_medium=paid_social");

// Campaign labels: cleaned, emails and ad IDs dropped, click IDs never stored.
r = run({ search: "?utm_source=Instagram&utm_medium=paid%20social&utm_campaign=120200000000001&utm_content=jane@example.com&fbclid=IwAR123" });
assert.deepEqual({ ...r.T.attribution() }, { source: "instagram", medium: "paid_social" });
assert.ok(![...r.mem.values()].join().includes("IwAR"));
r = run({ search: "?fbclid=IwAR1234567890" });
assert.deepEqual({ ...r.T.attribution() }, { source: "meta", medium: "social" });
r = run({ referrer: "https://l.instagram.com/?u=https%3A%2F%2Flirunelle.com" });
assert.deepEqual({ ...r.T.attribution() }, { source: "instagram", medium: "referral" });
// A plain referral doesn't overwrite an earlier tagged visit.
const tagged = JSON.stringify({ touch: { source: "tiktok", medium: "paid_social", campaign: "valentines" }, at: Date.now() });
r = run({ referrer: "https://www.google.com/", store: { lirunelle_campaign_v1: tagged } });
assert.equal(r.T.attribution().source, "tiktok");
// Older than 7 days: gone.
r = run({ store: { lirunelle_campaign_v1: JSON.stringify({ touch: { source: "tiktok", medium: "x" }, at: Date.now() - 8 * 86400000 }) } });
assert.equal(r.T.attribution(), null);
// Global Privacy Control and the opt-out keep nothing.
r = run({ search: "?utm_source=instagram&utm_medium=organic_social", gpc: true });
assert.equal(r.T.attribution(), null);
assert.equal(r.mem.get("lirunelle_campaign_v1"), undefined);
r = run({ search: "?utm_source=instagram&utm_medium=organic_social", store: { lirunelle_analytics_off_v1: "1" } });
assert.equal(r.T.attribution(), null);
assert.equal(r.appended.length, 0, "no analytics script after opting out");

// Events: only style, metal, where, value and items ever leave the page.
r = run();
r.T.track("add_to_cart", { style: "two-initial-disc", metal: "gold-plated", value: 43, name: "Claire", firstInitial: "A", secondInitial: "J", giftMessage: "Love you", email: "jane@example.com" });
r.T.track("add_to_cart", { style: "Claire" });
r.T.track("made_up_event", { value: 1 });
r.legacy.track("Purchase", 999);
assert.deepEqual(JSON.parse(JSON.stringify(r.sent)), [["add_to_cart", { style: "two-initial-disc", metal: "gold-plated", value: 43 }], ["add_to_cart", {}]]);

// Page addresses keep only campaign tags; referrers keep only their site.
const p = r.beforeSend("event", { url: "https://lirunelle.com/thanks.html?session_id=cs_test_x&utm_source=TikTok&email=a@b.co", referrer: "https://www.instagram.com/p/abc?igsh=123", data: { value: 43, name: "Claire" } });
assert.equal(p.url, "https://lirunelle.com/thanks.html?utm_source=tiktok");
assert.equal(p.referrer, "https://www.instagram.com/");
assert.deepEqual({ ...p.data }, { value: 43 });

// With no IDs set (the repo default), nothing loads and nothing is sent.
r = run({ ids: { umami: "", meta: "" } });
r.T.track("add_to_cart", { style: "two-initial-disc", value: 43 });
assert.equal(r.appended.length, 0);
assert.equal(r.T.on, false);

console.log("PASS session ID stripped, cleaned campaign labels (7-day, GPC and opt-out respected), allow-listed event fields only, trimmed page addresses and referrers, nothing loads without IDs");
