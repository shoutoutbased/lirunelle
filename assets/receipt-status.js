/* Only a verified, paid Stripe Checkout session may generate Purchase or
   clear the cart. Do not put the receipt/session ID in any analytics URL. */
(function () {
  var PENDING = "lirunelle_pending_receipt_v1", PAID = "lirunelle_paid_receipt_v1";
  var maxAge = 24 * 60 * 60 * 1000;
  var params = new URLSearchParams(location.search), state = history.state || {};
  var sid = params.get("session_id") || state.lirunelleReturnSession || "";
  if (!/^cs_(?:live|test)_[A-Za-z0-9_-]{10,200}$/.test(sid)) sid = "";
  // Before pixels.js is even loaded: remove the Stripe session ID and any query.
  if (location.search) {
    try { history.replaceState({ lirunelleReturnSession: sid }, "", location.pathname + location.hash); } catch (_) {}
  }
  function read(key) { try { return JSON.parse(sessionStorage.getItem(key) || "null"); } catch (_) { return null; } }
  function write(key, value) { try { sessionStorage.setItem(key, JSON.stringify(value)); } catch (_) {} }
  function remove(key) { try { sessionStorage.removeItem(key); } catch (_) {} }
  function recent(entry) { return entry && entry.id === sid && Date.now() - entry.at >= 0 && Date.now() - entry.at < maxAge; }
  function init() {
    var title = document.querySelector("[data-receipt-title]"), eyebrow = document.querySelector("[data-receipt-eyebrow]");
    var copy = document.querySelector("[data-receipt-copy]"), retry = document.querySelector("[data-receipt-retry]");
    if (!title || !copy || !retry || !eyebrow) return;
    function show(ey, head, text, canRetry) {
      eyebrow.textContent = ey; title.textContent = head; copy.textContent = text; retry.hidden = !canRetry;
    }
    function showPaid() {
      show("Order received", "Thank you. Your order is in.", "Your payment is confirmed. Stripe is emailing your receipt. Each piece is engraved and made to order, then shipped free in the US.", false);
      document.querySelector("[data-receipt-contact]").hidden = false;
    }
    if (sid && recent(read(PAID))) { showPaid(); return; }
    function verify() {
      var pending = read(PENDING);
      var server = window.PRICING && window.PRICING.checkout && window.PRICING.checkout.serverUrl;
      if (!sid || !recent(pending) || !/^[a-f0-9]{64}$/.test(pending.proof || "") || !/^https:\/\/[a-z0-9.-]+$/.test(server || "")) {
        show("Checkout", "Check your receipt.", "We cannot confirm your payment on this page. If you completed checkout, check your Stripe receipt email or contact us. Please do not pay again if you already have a receipt.", false);
        return;
      }
      show("Checkout", "Checking your order…", "Please wait while Stripe confirms your payment.", false);
      fetch(server + "/purchase-status", {
        method: "POST", headers: { "Content-Type": "application/json" }, cache: "no-store",
        body: JSON.stringify({ session_id: sid, proof: pending.proof })
      }).then(function (r) {
        if (!r.ok) throw Error("verify");
        return r.json();
      }).then(function (result) {
        if (result.status !== "paid") {
          show("Checkout", "Payment is not confirmed yet.", "Check your Stripe receipt email before trying to pay again. You can check the status here again.", true);
          return;
        }
        if (!Number.isSafeInteger(result.amount_cents) || result.amount_cents <= 0 || result.currency !== "USD") throw Error("amount");
        // The paid marker precedes any optional configured browser conversion.
        // A refresh/back navigation cannot fire it again.
        if (!recent(read(PAID))) {
          write(PAID, { id: sid, at: Date.now() });
          remove(PENDING);
          try {
            localStorage.removeItem("lirunelle_last_total");
            // Do not erase a different cart created in another tab after checkout.
            if (typeof pending.cartSnapshot === "string" && localStorage.getItem("lirunelle_cart_v1") === pending.cartSnapshot) {
              localStorage.removeItem("lirunelle_cart_v1");
              localStorage.removeItem("lirunelle_promo_code");
            }
          } catch (_) {}
          // Third-party purchase events intentionally disabled; Stripe is the source of truth.
        }
        showPaid();
      }).catch(function () {
        show("Checkout", "We couldn’t confirm your order here.", "Check your Stripe receipt email; if you paid, do not pay again. You can also check the status again.", true);
      });
    }
    retry.addEventListener("click", verify);
    verify();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
