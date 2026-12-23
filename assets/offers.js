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
    if (!c) c = { pendant: 1, engraved: 1, gift: false };   // draft sample cart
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
    [["pendant", "Lab-Grown Diamond Pendant", "product-pendant.html", "assets/placeholder-pendant-square.svg", "Heart pendant · <span class=\"placeholder-text\">[Metal TBD]</span> · <span class=\"placeholder-text\">[Chain TBD]</span>"],
     ["engraved", "Personalized Engraved Necklace", "product-engraved.html", "assets/placeholder-engraved-square.svg", "Engraving: <span class=\"placeholder-text\">[customer's text]</span>"]].forEach(function (p) {
      var q = c[p[0]];
      if (!q) return;
      rows.push('<div class="cart-item"><div class="ph"><img src="' + p[3] + '" alt="Placeholder illustration"></div><div>' +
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
    rows.push('<a href="collection.html">← Continue shopping</a>');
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
    var rows = "";

    // Bundle offer line with its own countdown
    if (C.bogo.enabled) {
      var label = "Bundle: buy a pendant, get the engraved necklace " + C.bogo.percent + "% off " + prop;
      if (r.bogoStatus === "active") {
        rows += '<div class="summary-row offer-line"><span>' + label + '<br><span class="small muted">Ends in <span data-bogo-timer>' + fmt(s.bogoExpiresAt - now()) + '</span> · ' + C.bogo.minutes + '-minute window, does not restart</span></span><span>' + (r.bundleType === "bogo" ? "−" + money(r.bogoSave) : '<span class="small muted">not applied</span>') + '</span></div>';
      } else if (r.bogoStatus === "expired") {
        rows += '<div class="summary-row offer-line"><span>' + label + '<br><span class="small muted">Bundle offer ended</span></span><span class="muted">—</span></div>';
      } else if (r.bogoStatus === "active-not-qualifying") {
        rows += '<div class="summary-row offer-line"><span>' + label + '<br><span class="small muted">Add both pieces to use it · ends in <span data-bogo-timer>' + fmt(s.bogoExpiresAt - now()) + '</span></span></span><span class="muted">—</span></div>';
      }
    }
    // Multi-buy
    if (C.multiBuy.enabled) {
      rows += '<div class="summary-row offer-line"><span>Multi-buy: ' + esc(tierList()) + ' ' + prop + (r.tier ? '<br><span class="small muted">' + r.qty + ' items · ' + r.tier.percent + '% tier</span>' : '<br><span class="small muted">' + r.qty + ' item' + (r.qty === 1 ? "" : "s") + ' · add more to save</span>') + '</span><span>' + (r.bundleType === "multi" ? "−" + money(r.multiSave) : (r.tier ? '<span class="small muted">not applied</span>' : "—")) + '</span></div>';
      if (r.tier && r.bogoSave > 0 && r.multiSave > 0) rows += '<div class="summary-row"><span class="small muted">Bundle offer and multi-buy don\'t combine; the bigger saving is applied.</span><span></span></div>';
    }
    // Order-level offer
    var oo = r.order;
    if (!oo.list.length) {
      rows += '<div class="summary-row"><span>Welcome / email offer</span><span class="muted">None unlocked</span></div>';
    } else if (oo.stacked) {
      rows += oo.list.map(function (o) { return '<div class="summary-row"><span>' + esc(o.name) + '</span><span>' + o.percent + '%</span></div>'; }).join("");
    } else {
      var o = oo.best;
      rows += '<div class="summary-row"><span>' + esc(o.name) + ' · ' + o.percent + '% off' + (o.name === "Welcome offer" ? " " + prop : "") + (o.timed ? ' · ends in <span data-cart-timer>' + fmt(o.exp - now()) + '</span>' : '') + '</span><span>−' + money(r.orderSave) + '</span></div>';
      if (oo.list.length > 1) rows += '<div class="summary-row"><span class="small muted">Welcome, game and email offers don\'t combine; the best one (' + o.percent + '%) is applied.</span><span></span></div>';
    }
    slot.querySelector("[data-cart-offers]").innerHTML = rows;
    slot.querySelector("[data-cart-discount]").textContent = (r.bundleSave + r.orderSave) ? "−" + money(r.bundleSave + r.orderSave) : "—";
    slot.querySelector("[data-cart-total]").textContent = money(r.total);

    // rule text
    var rule = document.querySelector("[data-discount-rule]");
    if (rule) rule.innerHTML = "<b>How discounts combine:</b> welcome, game and email offers don\'t stack with each other (best one applies). Multi-buy and the bundle offer don\'t stack with each other (bigger saving applies). " +
      (C.bundleCombinesWithOrderOffer ? "One order-level offer can combine with one bundle saving." : "Only one discount applies per order.") + " <span class=\"proposed-tag\">proposed rule · pending approval</span>";

    renderUpsells(r);
  }

  function renderUpsells(r) {
    var box = document.querySelector("[data-cart-upsells]");
    if (!box) return;
    var c = r.c, html = [];
    // missing second product
    if (c.pendant > 0 && !c.engraved) {
      var bs = r.bogoStatus;
      html.push(upsellCard("engraved", "Add the Personalized Engraved Necklace", "assets/placeholder-engraved-square.svg",
        money(P.products.engraved.price).replace(".00", ""),
        (C.bogo.enabled && bs !== "expired") ? "Bundle offer: " + C.bogo.percent + "% off the engraved necklace when bought with a pendant." : "A matching personalized piece for the same gift."));
    }
    if (c.engraved > 0 && !c.pendant) {
      html.push(upsellCard("pendant", "Add the Lab-Grown Diamond Pendant", "assets/placeholder-pendant-square.svg",
        money(P.products.pendant.price).replace(".00", ""), "Pair it with your personalized piece."));
    }
    // multi-buy nudge
    if (C.multiBuy.enabled && r.qty > 0) {
      var next = C.multiBuy.tiers.filter(function (t) { return r.qty < t.qty; })[0];
      if (next) html.push('<div class="upsell-note">Add ' + (next.qty - r.qty) + ' more item' + (next.qty - r.qty === 1 ? "" : "s") + ' to save ' + next.percent + '% with multi-buy.</div>');
    }
    // gift packaging
    if (C.giftPackaging.enabled && !c.gift && (c.pendant || c.engraved)) {
      html.push('<div class="upsell-card"><div class="ph"><img src="assets/placeholder-giftbox.svg" alt="Placeholder gift box illustration"></div><div><b>Add gift packaging</b><p class="small muted" style="margin:.2rem 0">Optional · <span class="placeholder-text">' + esc(C.giftPackaging.priceLabel) + '</span> · <span class="placeholder-text">[Packaging details TBD]</span></p></div><button type="button" class="btn btn-outline" data-gift-add>Add</button></div>');
    }
    box.innerHTML = html.length ? '<p class="eyebrow" style="margin-bottom:.6rem">Optional add-ons</p>' + html.join("") : "";
  }
  function upsellCard(key, title, img, price, note) {
    return '<div class="upsell-card"><div class="ph"><img src="' + img + '" alt="Placeholder illustration"></div><div><b>' + esc(title) + '</b><p class="small muted" style="margin:.2rem 0">' + price + ' · ' + esc(note) + '</p></div><button type="button" class="btn btn-outline" data-add="' + key + '">Add</button></div>';
  }

  /* ---------- product pages & collection: inline offers + upsell ---------- */
  function renderProductExtras() {
    var slot = document.querySelector("[data-product-offers]");
    if (slot) {
      var key = slot.getAttribute("data-product-offers");
      var other = key === "pendant" ? "engraved" : "pendant";
      var tiers = C.multiBuy.enabled ? '<div class="offer-pill-row">' + C.multiBuy.tiers.map(function (t, i) {
        var last = i === C.multiBuy.tiers.length - 1;
        return '<span class="offer-pill">Buy ' + t.qty + (last ? "+" : "") + " · save " + t.percent + '%</span>'; }).join("") + ' ' + prop + '</div>' : "";
      var bundle = "";
      if (C.bogo.enabled) {
        bundle = key === "pendant"
          ? '<p class="small" style="margin:.4rem 0 0">Bundle: add the Personalized Engraved Necklace and get it <b>' + C.bogo.percent + '% off</b> ' + prop + '. <span class="muted">' + C.bogo.minutes + '-minute bundle window starts when both are in your cart.</span></p>'
          : '<p class="small" style="margin:.4rem 0 0">Bundle: buy a Lab-Grown Diamond Pendant and get this engraved necklace <b>' + C.bogo.percent + '% off</b> ' + prop + '.</p>';
      }
      slot.innerHTML = '<div class="inline-offers"><p class="eyebrow" style="margin-bottom:.4rem">Ways to save</p>' + tiers + bundle +
        '<p class="small muted" style="margin:.4rem 0 0">Multi-buy counts pendants and engraved necklaces together. Discount rules are shown in the cart.</p></div>';

      var up = document.querySelector("[data-product-upsell]");
      if (up) {
        var o = P.products[other];
        up.innerHTML = '<div class="upsell-card"><div class="ph"><img src="assets/placeholder-' + other + '-square.svg" alt="Placeholder illustration"></div><div><span class="small muted">Pairs well with · optional</span><br><b><a href="product-' + other + '.html" style="color:var(--ink)">' + esc(o.name) + '</a></b>' +
          '<p class="small muted" style="margin:.2rem 0">' + money(o.price).replace(".00", "") + (C.bogo.enabled ? ' · bundle: engraved necklace ' + C.bogo.percent + '% off with a pendant' : '') + '</p></div><a class="btn btn-outline" href="product-' + other + '.html">View</a></div>';
      }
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
        var note = document.createElement("p"); note.className = "small muted discount-rule"; note.setAttribute("data-discount-rule", "");
        slot.appendChild(note);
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
