import { sanitizeAttribution } from "./attribution-rules.js?v=1";
const TOUCH_KEY = "lirunelle_campaign_v1";
const RECEIPT_KEY = "lirunelle_pending_receipt_v1";
const MAX_AGE = 24 * 60 * 60 * 1000;
function read(key) {
  try { return JSON.parse(sessionStorage.getItem(key) || "null"); } catch (_) { return null; }
}
function write(key, value) {
  try { sessionStorage.setItem(key, JSON.stringify(value)); } catch (_) {}
}
const params = new URLSearchParams(location.search);
const inbound = sanitizeAttribution({
  source: params.get("utm_source"),
  medium: params.get("utm_medium"),
  campaign: params.get("utm_campaign"),
  content: params.get("utm_content")
});
if (inbound) write(TOUCH_KEY, { touch: inbound, at: Date.now() });
function checkoutAttribution() {
  const saved = read(TOUCH_KEY);
  return saved && Date.now() - saved.at >= 0 && Date.now() - saved.at < MAX_AGE ? sanitizeAttribution(saved.touch) : null;
}
function rememberReceipt(sessionId, proof) {
  if (/^cs_(?:live|test)_[A-Za-z0-9_-]{10,200}$/.test(sessionId || "") && /^[a-f0-9]{64}$/.test(proof || "")) {
    write(RECEIPT_KEY, { id: sessionId, proof, at: Date.now() });
  }
}
window.LirunelleAttribution = { checkoutAttribution, rememberReceipt };
