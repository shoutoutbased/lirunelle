/* Multi-buy tiers, bundle (BOGO-style) offer with its own honest countdown,
   optional upsells, working draft cart quantities, and the cart discount rule.
   Runs after promo.js. DRAFT: checkout is disabled; nothing is charged.

   Combination rule (see promo-config.js):
   - welcome / Heart Tap / email offers: only the single best one counts.
   - multi-buy tier / bundle offer: only the one that saves more counts.
   - the best order-level offer may combine with the best bundle saving
     (bundleCombinesWithOrderOffer: true). */
(function () {
  var C = window.PROMO_CONFIG, P = window.PRICING;
  if (!C || !P) return;
  var KEY = C.storageKey || "lirunelle_promo_v1";
  var CART = C.cartKey || "lirunelle_cart_v1";
  var E = C.emailSignup || {};
  var page = (location.pathname.split("/").pop() || "index.html");

  function load(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || "null"); return v || d; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function now() { return Date.now(); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function money(n) { return "$" + n.toFixed(2); }
  function fmt(ms) { var t = Math.max(0, Math.ceil(ms / 1000)); return String(Math.floor(t / 60)).padStart(2, "0") + ":" + String(t % 60).padStart(2, "0"); }
  var prop = '<span class="proposed-tag">proposed</span>';

  function cart() {
    var c = load(CART, null);
    if (!c) c = { pendant: 0, engraved: 0, gift: false };
    c.pendant = Math.max(0, c.pendant | 0); c.engraved = Math.max(0, c.engraved | 0);
    return c;
  }

  /* ---------- offer states ---------- */
  function st() { return load(KEY, {}); }
  function welcomeActive(s) { return s.welcomeUnlockedAt && now() < s.welcomeExpiresAt; }
  function gameActive(s) { return C.allowStacking && s.gameOfferUnlockedAt && now() < s.gameOfferExpiresAt; }
  function orderOffer() {
    var s = st(), list = [];
    if (welcomeActive(s)) list.push({ name: "Welcome offer", percent: C.bestOfferPercent, timed: true, exp: s.welcomeExpiresAt });
    if (gameActive(s)) list.push({ name: "Game offer", percent: C.game.gameOfferPercent, timed: true, exp: s.gameOfferExpiresAt });
    if (E.enabled && s.emailUnlockedAt) list.push({ name: "Email signup offer", percent: E.percent, timed: false });
    if (!list.length) return { list: list, best: null, percent: 0 };
    if (C.stackingMode === "stack") return { list: list, best: null, stacked: true, percent: list.reduce(function (a, o) { return a + o.percent; }, 0) };
    var best = list.slice().sort(function (a, b) { return b.percent - a.percent; })[0];
    return { list: list, best: best, percent: best.percent };
  }

  /* ---------- bundle timer (starts once, when pendant + engraved are first together in the cart) ---------- */
  function bogoStatus(c) {
    var s = st();
    var qualifies = C.bogo.enabled && c[C.bogo.buyProduct] > 0 && c[C.bogo.getProduct] > 0;
    if (!s.bogoStartedAt) return qualifies ? "eligible-not-started" : "none";
    if (now() >= s.bogoExpiresAt) return "expired";
    return qualifies ? "active" : "active-not-qualifying";
  }
  function maybeStartBogo(c) {
    var s = st();
    if (!C.bogo.enabled || s.bogoStartedAt) return;
    if (c[C.bogo.buyProduct] > 0 && c[C.bogo.getProduct] > 0 && page === "cart.html") {
      s.bogoStartedAt = now();
      s.bogoExpiresAt = s.bogoStartedAt + C.bogo.minutes * 60000;
      save(KEY, s);
    }
  }

  /* ---------- pricing math ---------- */
  function compute() {
    var c = cart();
    var pp = P.products.pendant.price, pe = P.products.engraved.price;
    var sub = c.pendant * pp + c.engraved * pe;
    var qty = c.pendant + c.engraved;

    // multi-buy
    var tier = null;
    if (C.multiBuy.enabled) C.multiBuy.tiers.forEach(function (t) { if (qty >= t.qty && (!tier || t.percent > tier.percent)) tier = t; });
    var multiSave = tier ? sub * tier.percent / 100 : 0;

    // bundle
    var bs = bogoStatus(c);
    var bogoUnits = Math.min(c[C.bogo.buyProduct], c[C.bogo.getProduct]);
    var bogoSave = (bs === "active") ? bogoUnits * P.products[C.bogo.getProduct].price * C.bogo.percent / 100 : 0;

    var bundleType = null, bundleSave = 0;
    if (multiSave > 0 || bogoSave > 0) {
      if (bogoSave > multiSave) { bundleType = "bogo"; bundleSave = bogoSave; }
      else { bundleType = "multi"; bundleSave = multiSave; }
    }

    var oo = orderOffer();
    var base = C.bundleCombinesWithOrderOffer ? (sub - bundleSave) : sub;
    var orderSave = base * oo.percent / 100;
    // if bundle does not combine, choose whichever saves more
    if (!C.bundleCombinesWithOrderOffer && bundleSave > orderSave) orderSave = 0;
    else if (!C.bundleCombinesWithOrderOffer) { bundleSave = 0; bundleType = null; }

    return { c: c, sub: sub, qty: qty, tier: tier, multiSave: multiSave, bogoStatus: bs, bogoSave: bogoSave, bogoUnits: bogoUnits,
             bundleType: bundleType, bundleSave: bundleSave, order: oo, orderSave: orderSave, total: sub - bundleSave - orderSave };
  }

  /* ---------- cart page rendering ---------- */
  var itemsBox;
  function renderItems() {
    if (!itemsBox) return;
    var c = cart();
    var rows = [];
    [["pendant", "Lab-Grown Diamond Pendant", "product-pendant.html", "assets/solitaire.svg", "Solitaire · four-prong setting"],
     ["engraved", "Personalized Engraved Necklace", "product-engraved.html", "assets/engraved-gold.jpg", "Engraved bar"]].forEach(function (p) {
      var q = c[p[0]];
      if (!q) return;
      rows.push('<div class="cart-item"><div class="ph' + (p[0] === "engraved" ? " ph-photo" : "") + '"><img src="' + p[3] + '" alt=""></div><div>' +
        '<h3 style="margin:0"><a href="' + p[2] + '" style="color:var(--ink)">' + p[1] + '</a></h3>' +
        '<p class="small muted" style="margin:.2rem 0">' + p[4] + '</p>' +
        '<p class="price" style="margin:0">' + money(P.products[p[0]].price).replace(".00", "") + ' <span class="price-status">' + esc(P.statusLabel) + '</span></p>' +
        '<div class="cart-line-actions"><div class="qty"><button type="button" data-qty="' + p[0] + '" data-d="-1" aria-label="Decrease quantity">−</button><span>' + q + '</span><button type="button" data-qty="' + p[0] + '" data-d="1" aria-label="Increase quantity">+</button></div>' +
        '<button type="button" class="promo-skip" data-remove="' + p[0] + '">Remove</button></div></div></div>');
    });
    if (c.gift && C.giftPackaging.enabled) {
      rows.push('<div class="cart-item"><div class="ph"><img src="assets/placeholder-giftbox.svg" alt="Placeholder gift box illustration"></div><div>' +
        '<h3 style="margin:0">Gift packaging <span class="small muted">(optional add-on)</span></h3>' +
        '<p class="price placeholder-text" style="margin:.2rem 0">' + esc(C.giftPackaging.priceLabel) + '</p>' +
        '<button type="button" class="promo-skip" data-gift-remove>Remove</button></div></div>');
    }
    if (!c.pendant && !c.engraved) rows.push('<p class="muted">Your cart is empty. <a href="collection.html">Browse the collection</a></p>');
    rows.push('<a class="link-line" href="collection.html" style="margin-top:1.4rem">Continue shopping</a>');
    itemsBox.innerHTML = rows.join("");
  }

  function tierList() {
    return C.multiBuy.tiers.map(function (t) { return "Buy " + t.qty + (t === C.multiBuy.tiers[C.multiBuy.tiers.length - 1] ? "+" : "") + " save " + t.percent + "%"; }).join(" · ");
  }

  function renderSummary() {
    var slot = document.querySelector("[data-cart-offer]");
    if (!slot) return;
    var r = compute(), s = st();
    slot.querySelector("[data-cart-subtotal]").textContent = money(r.sub);

    // Quiet summary: at most one short offer line, naming only what is applied.
    var names = [];
    if (r.bundleType === "bogo" && r.bundleSave > 0) names.push("Bundle");
    if (r.bundleType === "multi" && r.bundleSave > 0) names.push("Multi-buy");
    if (r.orderSave > 0 && r.order.best) names.push(r.order.best.name.replace(" offer", ""));
    var saved = r.bundleSave + r.orderSave;
    slot.querySelector("[data-cart-offers]").innerHTML = "";
    var dRow = slot.querySelector("[data-discount-row]");
    var dEl = slot.querySelector("[data-cart-discount]");
    if (saved > 0) { dEl.textContent = "\u2212" + money(saved); if (dRow) { dRow.hidden = false; var lab = dRow.querySelector("span"); if (lab) lab.textContent = names.length ? "Discount \u00b7 " + names.join(" + ") : "Discount"; } }
    else { dEl.textContent = "\u2014"; if (dRow) dRow.hidden = true; }
    slot.querySelector("[data-cart-total]").textContent = money(r.total);

    renderUpsells(r);
  }

  function renderUpsells(r) {
    var box = document.querySelector("[data-cart-upsells]");
    if (!box) return;
    var c = r.c, html = [];
    // Bundle nudge: only when the cart has a pendant but no engraved necklace, and the bundle can still apply.
    if (C.bogo.enabled && c.pendant > 0 && !c.engraved && r.bogoStatus !== "expired") {
      html.push('<div class="moment moment-bundle"><p class="eyebrow">Complete the pair</p>' +
        '<div class="upsell-card"><div class="ph ph-photo"><img src="assets/engraved-gold.jpg" alt=""></div><div><b>Personalized Engraved Necklace</b>' +
        '<p class="small muted" style="margin:.2rem 0">' + money(P.products.engraved.price).replace(".00", "") + ' · ' + C.bogo.percent + '% off with your pendant</p></div>' +
        '<button type="button" class="btn btn-outline" data-add="engraved">Add</button></div></div>');
    }
    // Multi-buy: only when a tier applies, or the cart is exactly one item short of the next tier.
    if (C.multiBuy.enabled && r.qty > 0) {
      if (r.bundleType === "multi" && r.bundleSave > 0) {
        // already shown as the applied discount; nothing more to say
      } else {
        var next = C.multiBuy.tiers.filter(function (t) { return r.qty < t.qty; })[0];
        var bundleNudgeShown = C.bogo.enabled && c.pendant > 0 && !c.engraved && r.bogoStatus !== "expired";
        if (next && next.qty - r.qty === 1 && !bundleNudgeShown && r.bundleType !== "bogo") {
          html.push('<p class="moment moment-multi">Add one more piece to save ' + next.percent + '%.</p>');
        }
      }
    }
    box.innerHTML = html.join("");
  }

  /* ---------- product pages: one relevant offer moment each ---------- */
  function renderProductExtras() {
    var slot = document.querySelector("[data-product-offers]");
    if (!slot) return;
    var key = slot.getAttribute("data-product-offers");
    // Bundle nudge lives on the pendant page only.
    if (C.bogo.enabled && key === "pendant") {
      slot.innerHTML = '<p class="moment moment-bundle-inline">Pair it with the <a href="product-engraved.html">Personalized Engraved Necklace</a> and the engraved piece is ' + C.bogo.percent + '% off.</p>';
    } else {
      slot.innerHTML = "";
    }
    var up = document.querySelector("[data-product-upsell]");
    if (up) {
      var other = key === "pendant" ? "engraved" : "pendant";
      var o = P.products[other];
      up.innerHTML = '<div class="pair"><p class="eyebrow">Pairs well with</p><a class="pair-row" href="product-' + other + '.html">' +
        '<span class="ph' + (other === "engraved" ? " ph-photo" : "") + '"><img src="' + (other === "pendant" ? "assets/solitaire.svg" : "assets/engraved-gold.jpg") + '" alt=""></span>' +
        '<span class="pair-name">' + esc(o.name) + '</span><span class="pair-price">' + money(o.price).replace(".00", "") + '</span></a></div>';
    }
  }

  function renderAll() { renderItems(); renderSummary(); }

  function init() {
    renderProductExtras();
    if (page === "cart.html") {
      var items = document.querySelectorAll(".cart-item");
      if (items.length) { itemsBox = items[0].parentNode; }
      // summary additions
      var slot = document.querySelector("[data-cart-offer]");
      if (slot) {
        var up = document.createElement("div"); up.className = "cart-upsells"; up.setAttribute("data-cart-upsells", "");
        slot.parentNode.insertBefore(up, slot.nextSibling);
      }
      maybeStartBogo(cart());
      renderAll();
      document.addEventListener("click", function (e) {
        var c = cart(), changed = false;
        var q = e.target.closest("[data-qty]");
        if (q) { var k = q.getAttribute("data-qty"); c[k] = Math.max(0, Math.min(9, c[k] + parseInt(q.getAttribute("data-d"), 10))); changed = true; }
        var rm = e.target.closest("[data-remove]");
        if (rm) { c[rm.getAttribute("data-remove")] = 0; changed = true; }
        var ad = e.target.closest("[data-add]");
        if (ad) { var a = ad.getAttribute("data-add"); c[a] = (c[a] || 0) + 1; changed = true; }
        if (e.target.closest("[data-gift-add]")) { c.gift = true; changed = true; }
        if (e.target.closest("[data-gift-remove]")) { c.gift = false; changed = true; }
        if (changed) { save(CART, c); maybeStartBogo(c); renderAll(); updateCartCount(); }
      });
    }
    updateCartCount();
    // Add to cart from product pages
    document.addEventListener("click", function (e) {
      var b = e.target.closest("[data-add-to-cart]");
      if (!b) return;
      var k = b.getAttribute("data-add-to-cart"), c = cart();
      c[k] = Math.min(9, (c[k] || 0) + 1);
      save(CART, c); updateCartCount();
      location.href = "cart.html";
    });
    setInterval(function () {
      var bt = document.querySelector("[data-bogo-timer]");
      if (bt) {
        var s = st();
        if (now() < s.bogoExpiresAt) bt.textContent = fmt(s.bogoExpiresAt - now()); else renderSummary();
      }
      // refresh order-offer timer / expiry
      var ct = document.querySelector("[data-cart-timer]");
      if (ct) {
        var oo = orderOffer();
        if (oo.best && oo.best.timed) ct.textContent = fmt(oo.best.exp - now()); else renderSummary();
      }
    }, 500);
  }
  function updateCartCount() {
    var c = cart(); var n = c.pendant + c.engraved;
    document.querySelectorAll(".cart-link span[aria-hidden]").forEach(function (el) { el.textContent = "(" + n + ")"; });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
