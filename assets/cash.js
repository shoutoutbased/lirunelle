/* Lirunelle Cash: the shopper's side. Off until LIRUNELLE_CASH.on is true,
   and the checkout server's CASH.on too. Words for the amounts live here;
   the amounts themselves are set in checkout-server/worker.js. */
window.LIRUNELLE_CASH = {
  on: true,
  friendText: "$10 off their first order of $54 or more",
  referText: "$10 in Lirunelle Cash",
  backText: ""              /* e.g. "5% back in Lirunelle Cash on every order" */
};
(function () {
  var C = window.LIRUNELLE_CASH;
  if (!C || !C.on) return;
  var REF = "lirunelle_ref", WALLET = "lirunelle_wallet", DAY = 86400000;
  function get(k) { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } }
  function set(k, v) { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) {} }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function money(c) { return "$" + (c / 100).toFixed(2).replace(/\.00$/, ""); }
  function server() { var u = ((window.PRICING || {}).checkout || {}).serverUrl || ""; return /^https:\/\//.test(u) ? u.replace(/\/$/, "") : ""; }
  function post(path, body) {
    return fetch(server() + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (d) { if (!r.ok) throw new Error(d.error || "error"); return d; }); });
  }

  /* a friend's share link: keep the code for 30 days */
  var m = /[?&]ref=([A-Za-z0-9-]{3,24})/.exec(location.search);
  if (m) set(REF, JSON.stringify({ code: m[1].toUpperCase(), at: Date.now() }));
  function refCode() {
    try { var r = JSON.parse(get(REF) || "null"); if (r && Date.now() - r.at < 30 * DAY) return r.code; } catch (e) {}
    return "";
  }
  window.LirunelleCash = { ref: refCode, wallet: function () { return get(WALLET); } };

  function share(link, btn) {
    if (navigator.share) { navigator.share({ title: "Lirunelle", text: "Here's " + C.friendText + " at Lirunelle.", url: link }).catch(function () {}); return; }
    if (navigator.clipboard) navigator.clipboard.writeText(link).then(function () { btn.textContent = "Link copied"; });
  }
  function card(d) {
    return '<div class="lc-card"><img src="assets/lc-coin.png" alt="" width="64" height="64">' +
      '<div><p class="lc-eyebrow">Lirunelle Cash</p><p class="lc-balance">' + money(d.cash || 0) + '</p></div></div>' +
      '<p class="small">Your wallet code: <strong class="lc-code">' + esc(d.wallet) + '</strong>. Keep it private. You spend your Cash with it in the cart, and see it any time at <a href="cash.html">lirunelle.com/cash</a>.</p>' +
      (d.link ? '<p class="small">Share your link. Friends get ' + esc(C.friendText) + ', and you get ' + esc(C.referText) + ' when they order.</p>' +
        '<p class="lc-share"><input readonly value="' + esc(d.link) + '" aria-label="Your share link"><button class="btn btn-primary" type="button" data-lc-share>Share</button></p>' : "");
  }
  function show(el, d) {
    el.innerHTML = card(d); el.hidden = false;
    set(WALLET, d.wallet);
    var b = el.querySelector("[data-lc-share]"); if (b) b.addEventListener("click", function () { share(d.link, b); });
  }

  function thanks() {
    var el = document.querySelector("[data-lc-thanks]"), s = /session_id=(cs_[A-Za-z0-9_]+)/.exec(location.search);
    if (!el || !s) return;
    set(REF, "");
    post("/cash/claim", { session_id: s[1] }).then(function (d) { show(el, d); }).catch(function () {});
  }
  function page() {
    var f = document.querySelector("[data-lc-form]"), out = document.querySelector("[data-lc-result]");
    if (!f || !out) return;
    document.querySelectorAll("[data-lc-off]").forEach(function (e) { e.hidden = true; });
    document.querySelectorAll("[data-lc-on]").forEach(function (e) { e.hidden = false; });
    document.querySelectorAll("[data-lc-friend]").forEach(function (e) { e.textContent = C.friendText; });
    document.querySelectorAll("[data-lc-refer]").forEach(function (e) { e.textContent = C.referText; });
    if (C.backText) document.querySelectorAll("[data-lc-back]").forEach(function (e) { e.textContent = " You also get " + C.backText + "."; });
    var input = f.querySelector("input");
    input.value = get(WALLET);
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      out.hidden = false; out.textContent = "Checking…";
      post("/cash/wallet", { wallet: input.value.trim().toUpperCase() })
        .then(function (d) { show(out, d); })
        .catch(function () { out.textContent = "We couldn't find that wallet code. It looks like LC-ABCD-1234 and is on your order's thank-you page. If you lost it, contact us with your order email."; });
    });
    if (input.value) f.requestSubmit ? f.requestSubmit() : f.dispatchEvent(new Event("submit"));
  }
  function cart() {
    var form = document.querySelector("[data-promo-form]");
    if (!form || document.querySelector("[data-lc-cart]")) return;
    var box = document.createElement("div");
    box.className = "lc-cart"; box.setAttribute("data-lc-cart", "");
    var ref = refCode();
    box.innerHTML = (ref ? '<p class="small"><strong>' + esc(ref) + '</strong>: a friend shared ' + esc(C.friendText) + '. It comes off at checkout if it saves the most.</p>' : "") +
      '<label class="small" for="lc-wallet"><img src="assets/lc-coin.png" alt="" width="18" height="18"> Lirunelle Cash wallet code</label>' +
      '<div class="promo-box-row"><input id="lc-wallet" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="12" placeholder="LC-ABCD-1234"><button class="btn" type="button">Use</button></div>' +
      '<p class="small muted" data-lc-msg aria-live="polite"></p>';
    form.parentNode.insertBefore(box, form.nextSibling);
    var input = box.querySelector("input"), msg = box.querySelector("[data-lc-msg]");
    function check() {
      var v = input.value.trim().toUpperCase();
      if (!v) { set(WALLET, ""); msg.textContent = ""; return; }
      msg.textContent = "Checking…";
      post("/cash/wallet", { wallet: v }).then(function (d) {
        set(WALLET, d.wallet);
        msg.textContent = d.cash > 0 ? money(d.cash) + " in Lirunelle Cash comes off at checkout." : "This wallet has no Cash yet.";
      }).catch(function () { set(WALLET, ""); msg.textContent = "That wallet code wasn't found."; });
    }
    input.value = get(WALLET);
    box.querySelector("button").addEventListener("click", check);
    if (input.value) check();
  }
  function start() { thanks(); page(); cart(); setTimeout(cart, 400); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
