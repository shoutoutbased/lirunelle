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
// No storage of attribution labels until the visitor explicitly opts in.
const CHOICE_KEY = "lirunelle_analytics_choice_v1";
function consented() { return navigator.globalPrivacyControl !== true && read(CHOICE_KEY) === true; }
if (inbound && navigator.globalPrivacyControl !== true) {
  if (consented()) write(TOUCH_KEY, {touch:inbound, at:Date.now()});
  else if (read(CHOICE_KEY)!==false) {
    function ask() {
      const box=document.createElement("aside");
      box.setAttribute("aria-label","Anonymous shopping analytics");
      box.style.cssText="position:fixed;bottom:0;left:0;right:0;z-index:1000;padding:12px 16px;background:#f8f3eb;color:#242221;display:flex;gap:12px;align-items:center;flex-wrap:wrap;font:14px system-ui";
      const text=document.createElement("span"); text.textContent="Help us understand which posts lead to orders? Only anonymous campaign labels."; box.appendChild(text);
      for (const [label,choice] of [["Allow",true],["No thanks",false]]) {
        const btn=document.createElement("button");btn.type="button";btn.textContent=label;btn.style.cssText="padding:8px 12px;cursor:pointer";
        btn.addEventListener("click",()=>{write(CHOICE_KEY,choice); if(choice) write(TOUCH_KEY,{touch:inbound,at:Date.now()}); else try {sessionStorage.removeItem(TOUCH_KEY);} catch(_){};box.remove();});
        box.appendChild(btn);
      }
      document.body.appendChild(box);
    }
    if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",ask,{once:true}); else ask();
  }
}
function disableAnalytics() {
  write(CHOICE_KEY,false);
  try { sessionStorage.removeItem(TOUCH_KEY); } catch (_) {}
}
function bindPrivacy() { const btn=document.querySelector("[data-disable-analytics]"); if(btn) btn.addEventListener("click",()=>{disableAnalytics();btn.textContent="Anonymous analytics disabled";btn.disabled=true;}); }
if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",bindPrivacy,{once:true}); else bindPrivacy();
function checkoutAttribution() {
  if (!consented()) return null;
  const saved = read(TOUCH_KEY);
  return saved && Date.now() - saved.at >= 0 && Date.now() - saved.at < MAX_AGE ? sanitizeAttribution(saved.touch) : null;
}
function rememberReceipt(sessionId, proof) {
  if (/^cs_(?:live|test)_[A-Za-z0-9_-]{10,200}$/.test(sessionId || "") && /^[a-f0-9]{64}$/.test(proof || "")) {
    let cartSnapshot = null; try { cartSnapshot=localStorage.getItem("lirunelle_cart_v1"); } catch (_) {}
    write(RECEIPT_KEY, { id: sessionId, proof, at: Date.now(), cartSnapshot });
  }
}
window.LirunelleAttribution = { checkoutAttribution, rememberReceipt };
