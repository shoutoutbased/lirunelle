/* Thank-you page. A purchase is counted only when the checkout server has
   asked Stripe and Stripe says this checkout is paid. The browser never
   decides the amount, and a refresh or a second visit cannot count it again.
   Nothing on this page changes what the shopper sees. */
(function () {
  var PENDING = "lirunelle_pending_receipt_v1", COUNTED = "lirunelle_counted_receipts_v1";
  // As before: coming back from checkout empties the cart.
  try {
    localStorage.removeItem("lirunelle_last_total");
    localStorage.removeItem("lirunelle_cart_v1");
    localStorage.removeItem("lirunelle_promo_code");
  } catch (e) {}

  var T = window.LirunelleTracking;
  var sid = T && T.returnSession ? T.returnSession() : "";
  if (!T || !sid) return;
  var pending = null;
  try { pending = JSON.parse(sessionStorage.getItem(PENDING) || "null"); } catch (e) {}
  var age = pending && typeof pending.at === "number" ? Date.now() - pending.at : -1;
  if (!pending || pending.id !== sid || !/^[a-f0-9]{64}$/.test(pending.proof || "") || age < 0 || age > 86400000) return;
  var server = window.PRICING && window.PRICING.checkout && window.PRICING.checkout.serverUrl;
  if (!/^https:\/\/[a-z0-9.-]+$/.test(server || "") || !window.crypto || !crypto.subtle || !window.fetch) return;

  function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ("0" + b.toString(16)).slice(-2); }).join(""); }
  function counted() { try { var l = JSON.parse(localStorage.getItem(COUNTED) || "[]"); return Array.isArray(l) ? l : []; } catch (e) { return []; } }

  crypto.subtle.digest("SHA-256", new TextEncoder().encode("lirunelle-order:" + sid)).then(function (d) {
    var ref = hex(d).slice(0, 32);
    if (counted().indexOf(ref) >= 0) { try { sessionStorage.removeItem(PENDING); } catch (e) {} return; }
    var tries = 0;
    function ask() {
      tries++;
      fetch(server + "/purchase-status", {
        method: "POST", headers: { "Content-Type": "application/json" }, cache: "no-store",
        body: JSON.stringify({ session_id: sid, proof: pending.proof })
      }).then(function (r) { return r.ok ? r.json() : { status: "unavailable" }; }).then(function (res) {
        if (res && res.status === "paid" && Number.isSafeInteger(res.amount_cents) && res.amount_cents > 0 && res.currency === "USD") {
          var list = counted();
          if (list.indexOf(ref) >= 0) return;
          list.push(ref);
          try { localStorage.setItem(COUNTED, JSON.stringify(list.slice(-20))); sessionStorage.removeItem(PENDING); } catch (e) {}
          T.track("purchase", { value: res.amount_cents / 100, items: pending.items }, { eventId: "order_" + ref });
        } else if (res && res.status === "pending" && tries < 3) {
          setTimeout(ask, tries * 4000);
        }
      }).catch(function () { if (tries < 3) setTimeout(ask, tries * 4000); });
    }
    ask();
  }).catch(function () {});
})();
