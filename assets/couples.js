/* Couples set: two pieces designed one after the other, his and hers,
   bought together. The two-piece discount (multiBuy in pricing-config.js,
   applied by the checkout server) comes off automatically. Each piece is
   designed on its own product page, so it only offers the fonts and options
   Jeweliful makes that piece in. */
window.LIRUNELLE_SETS = [
  { id: "hearts-bars", title: "Heart and bar", her: "heart", him: "vertical-bar", note: "Her heart, his vertical bar." },
  { id: "matching-bars", title: "Matching bars", her: "horizontal-bar", him: "vertical-bar", note: "A bar across for her, straight down for him." },
  { id: "name-keys", title: "Her name, his keys", her: "name-necklace", him: "coin-keychain", note: "Her name in script, his on a coin keychain." },
  { id: "matching-discs", title: "Matching discs", her: "disc", him: "disc", note: "The same round disc, one for each of you." }
];
(function () {
  var P = window.PRICING || {}, SETS = window.LIRUNELLE_SETS, KEY = "lirunelle_set";
  var CART = ((window.PROMO_CONFIG || {}).cartKey) || "lirunelle_cart_v1";
  function get() { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { return null; } }
  function put(v) { try { if (v) localStorage.setItem(KEY, JSON.stringify(v)); else localStorage.removeItem(KEY); } catch (e) {} }
  function count() { try { return (JSON.parse(localStorage.getItem(CART) || "null") || {}).engraved || 0; } catch (e) { return 0; } }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function pct() { var m = ((P.checkout || {}).multiBuy || []).filter(function (t) { return t.qty === 2; })[0]; var c = m && ((P.checkout || {}).promoCodes || {})[m.code]; return c ? c.percent : 0; }
  function from(style) { return P.fromPrice ? P.fromPrice(style) : 0; }
  function money(n) { return "$" + n.toFixed(2).replace(/\.00$/, ""); }
  function pageFor(side, style) { return (side === "him" ? "product-engraved-men.html" : "product-engraved.html") + "?style=" + encodeURIComponent(style) + "&set=" + side; }
  function find(id) { return SETS.filter(function (s) { return s.id === id; })[0]; }
  var NAMES = { heart: "Heart necklace", "vertical-bar": "Vertical bar necklace", "horizontal-bar": "Horizontal bar necklace", "name-necklace": "Name necklace", "coin-keychain": "Coin keychain", disc: "Disc necklace" };
  function photo(side, style) { return side === "him" ? "assets/styled/men/" + style + ".jpg" : "assets/styled/sm/" + style + ".jpg"; }
  function cover(side, style) { return side === "him" ? "assets/covers/men/" + style + ".webp" : "assets/covers/" + style + ".webp"; }

  /* the set listing */
  function list() {
    var grid = document.querySelector("[data-couples]");
    if (!grid) return;
    var off = pct();
    grid.innerHTML = SETS.map(function (s) {
      var full = from(s.her) + from(s.him), now = full * (1 - off / 100);
      return '<article class="couple">' +
        '<div class="couple-pics"><figure><img src="' + photo("her", s.her) + '" alt="' + esc(NAMES[s.her] || s.her) + '" loading="lazy"><figcaption>Hers</figcaption></figure>' +
        '<figure><img src="' + photo("him", s.him) + '" alt="' + esc(NAMES[s.him] || s.him) + '" loading="lazy"><figcaption>His</figcaption></figure></div>' +
        '<h2>' + esc(s.title) + '</h2><p class="muted small">' + esc(s.note) + '</p>' +
        '<p class="couple-price">' + (off ? 'Both from <strong>' + money(now) + '</strong> <s>' + money(full) + '</s> <span class="small">' + off + '% off the pair, or the sale price if lower</span>' : 'Both from <strong>' + money(full) + '</strong>') + '</p>' +
        '<button class="btn btn-primary" type="button" data-start-set="' + esc(s.id) + '">Design the set</button></article>';
    }).join("");
    Array.prototype.forEach.call(grid.querySelectorAll(".couple"), function (card, i) {
      var s = SETS[i], imgs = card.querySelectorAll("img");
      [["her", s.her], ["him", s.him]].forEach(function (p, k) { var im = imgs[k]; if (im) im.addEventListener("error", function once() { im.removeEventListener("error", once); im.src = cover(p[0], p[1]); }); });
    });
    grid.addEventListener("click", function (e) {
      var b = e.target.closest("[data-start-set]"); if (!b) return;
      var s = find(b.getAttribute("data-start-set"));
      put({ id: s.id, step: "her", base: count(), at: Date.now() });
      location.href = pageFor("her", s.her);
    });
  }
  /* the banner on each product page while a set is being designed */
  function banner() {
    var st = get(), side = new URLSearchParams(location.search).get("set");
    if (!st || !side || st.step !== side || Date.now() - st.at > 3 * 3600000) return;
    var s = find(st.id); if (!s) return;
    var main = document.querySelector("main"); if (!main) return;
    var b = document.createElement("p");
    b.className = "couple-banner";
    b.innerHTML = '<strong>Couples set, piece ' + (side === "her" ? "1" : "2") + ' of 2: ' + (side === "her" ? "hers" : "his") + '.</strong> ' +
      (side === "her" ? "Add it to your cart, and the second piece opens next." : "Add it to your cart. At checkout you get " + pct() + "% off the pair, or the sale price if it saves more.") +
      ' <a href="#" data-cancel-set>Stop the set</a>';
    main.insertBefore(b, main.firstChild);
    b.querySelector("[data-cancel-set]").addEventListener("click", function (e) { e.preventDefault(); put(null); b.remove(); });
  }
  /* after each add, the cart moves the set along */
  function cart() {
    if (!/cart\.html$/.test(location.pathname)) return;
    var st = get(); if (!st) return;
    var s = find(st.id);
    if (!s || Date.now() - st.at > 3 * 3600000) { put(null); return; }
    if (st.step === "her" && count() > st.base) { put({ id: st.id, step: "him", base: count(), at: Date.now() }); location.replace(pageFor("him", s.him)); return; }
    if (st.step === "him" && count() > st.base) {
      put(null);
      var row = document.querySelector("[data-checkout-note]");
      if (row) { var n = document.createElement("p"); n.className = "couple-banner small"; n.textContent = "Your couples set is in the cart. At checkout you get " + pct() + "% off the pair, or the sale price if it saves more."; row.parentNode.insertBefore(n, row); }
    }
  }
  function start() { list(); banner(); cart(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
