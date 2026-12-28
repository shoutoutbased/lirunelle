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

  function defaultOptions() {
    return { name: "", font: "font-1", metal: "gold-plated", chainStyle: "cable", chainLength: "18", giftMessage: "", style: "horizontal-bar", birthMonth: "", design: "", carat: "" };
  }
  /* MYNSU moissanite pieces: one metal, one adjustable chain, no name */
  function mynsuPiece(style) { return P.isMynsu && P.isMynsu(style) ? P.mynsu.pieces[style] : null; }
  /* fixed-design charms: no name or font; a birth month or a lettering style */
  function charmPiece(style) { return P.isCharm && P.isCharm(style) ? P.charms[style] : null; }
  function cleanOptions(raw) {
    var d = defaultOptions(), o = raw || {};
    var charm = charmPiece(o.style);
    if (charm) return {
      name: "", font: "",
      metal: { "gold-plated": 1, "rose-gold-plated": 1, "silver-plated": 1, "sterling-silver": 1 }[o.metal] ? o.metal : d.metal,
      chainStyle: { cable: 1, box: 1, figaro: 1, paperclip: 1 }[o.chainStyle] ? o.chainStyle : d.chainStyle,
      chainLength: { "14": 1, "16": 1, "18": 1, "20": 1, "22": 1, "24": 1 }[String(o.chainLength)] ? String(o.chainLength) : d.chainLength,
      giftMessage: String(o.giftMessage || "").trim(), style: o.style,
      birthMonth: charm.month && /^(1[0-2]|[1-9])$/.test(String(o.birthMonth || "")) ? String(o.birthMonth) : "",
      variant: charm.variants && /^[1-5]$/.test(String(o.variant || "")) ? String(o.variant) : "",
      design: "", carat: ""
    };
    if (o.style === "two-initial-disc") {
      var first = /^[A-Za-z]$/.test(o.firstInitial || "") ? o.firstInitial.toUpperCase() : "", second = /^[A-Za-z]$/.test(o.secondInitial || "") ? o.secondInitial.toUpperCase() : "";
      return { name: first + second, firstInitial: first, secondInitial: second, font: "font-7", metal: o.metal, chainStyle: "cable", chainLength: String(o.chainLength || ""), giftMessage: String(o.giftMessage || "").trim(), style: o.style, birthMonth: "", design: "", carat: "" };
    }
    /* Teelaunch heart: two initials, steel in three finishes, its own chain */
    if (o.style === "initial-heart") {
      var f1 = /^[A-Za-z]$/.test(o.firstInitial || "") ? o.firstInitial.toUpperCase() : "", f2 = /^[A-Za-z]$/.test(o.secondInitial || "") ? o.secondInitial.toUpperCase() : "";
      return { name: f1 + f2, firstInitial: f1, secondInitial: f2, font: "", metal: o.metal === "sterling-silver" ? "gold-plated" : o.metal, chainStyle: "adjustable", chainLength: "17", giftMessage: "", style: o.style, birthMonth: "", design: "", carat: "" };
    }
    var gem = mynsuPiece(o.style);
    if (gem) return {
      name: "", font: "", metal: gem.metal, chainStyle: "cable", chainLength: "16",
      giftMessage: "", style: o.style, birthMonth: "", design: "",
      carat: gem.carats ? (gem.carats[String(o.carat)] ? String(o.carat) : "2") : ""
    };
    var name = String(o.name || "").trim().slice(0, o.style === "name-necklace" ? 11 : 10);
    var design = o.design === "picture" ? "picture" : "";
    var font = /^font-(?:[1-9]|[1-3][0-9]|4[0-7]|5[5-9]|60)$/.test(o.font) ? o.font : d.font;
    var metals = { "gold-plated": 1, "rose-gold-plated": 1, "silver-plated": 1, "sterling-silver": 1 };
    var styles = { cable: 1, box: 1, figaro: 1, paperclip: 1 };
    var lengths = { "14": 1, "16": 1, "18": 1, "20": 1, "22": 1, "24": 1 };
    return {
      name: name,
      font: font,
      metal: metals[o.metal] ? o.metal : d.metal,
      chainStyle: styles[o.chainStyle] ? o.chainStyle : d.chainStyle,
      chainLength: lengths[String(o.chainLength)] ? String(o.chainLength) : d.chainLength,
      giftMessage: String(o.giftMessage || "").trim(),
      style: o.style || d.style,
      birthMonth: o.birthMonth || "",
      design: design,
      carat: ""
    };
  }
  function optionKey(o) {
    o = cleanOptions(o);
    return [o.name, o.firstInitial, o.secondInitial, o.font, o.metal, o.chainStyle, o.chainLength, o.giftMessage, o.style, o.birthMonth, o.design, o.carat, o.variant].join("\u0001");
  }
  function readProductOptions() {
    var box = document.querySelector("[data-product-options]");
    if (!box) return defaultOptions();
    var val = function (key) {
      var el = box.querySelector('[data-option="' + key + '"]');
      return el ? el.value : "";
    };
    var style = val("style") || "horizontal-bar";
    return {
      firstInitial: val("firstInitial"), secondInitial: val("secondInitial"),
      name: String(val("name") || "").trim().slice(0, style === "name-necklace" ? 11 : 10),
      font: val("font"),
      metal: val("metal"),
      chainStyle: val("chainStyle"),
      chainLength: val("chainLength"),
      giftMessage: String(val("giftMessage") || "").trim(),
      style: style,
      birthMonth: val("birthMonth"),
      design: val("design"),
      carat: val("carat"),
      variant: val("variant")
    };
  }
  function optionLabels(o) {
    o = cleanOptions(o);
    var gem = mynsuPiece(o.style);
    if (gem) {
      var gr = [];
      if (o.carat) gr.push("Stone: " + o.carat + " ct equivalent moissanite (2 ct reference photo)");
      gr.push("Metal: " + gem.metalLabel);
      gr.push("Ready-to-ship · fixed design");
      if (o.style === "mynsu-romantic-token") gr.push("Adjustable chain, 16–17.7 inches");
      gr.push("Estimated US delivery: 7–11 business days · ships separately, unbranded packaging");
      if (o.giftMessage) gr.push("Gift message: " + o.giftMessage);
      return gr;
    }
    var metal = { "gold-plated": "Gold plated", "rose-gold-plated": "Rose gold plated", "silver-plated": "Silver plated", "sterling-silver": "925 sterling silver" };
    var style = { cable: "Cable", box: "Box", figaro: "Figaro", paperclip: "Paperclip" };
    if (o.style === "initial-heart") {
      var hr = ["First initial: " + o.firstInitial + " · Second initial: " + o.secondInitial, "Initials with a heart between", "Finish: " + ({ "gold-plated": "Gold", "rose-gold-plated": "Rose gold", "silver-plated": "Silver" }[o.metal] || o.metal) + " on stainless steel", "Chain: 17 inches plus a 3 inch extension"];
      if (o.giftMessage) hr.push("Gift message: " + o.giftMessage);
      return hr;
    }
    var charm = charmPiece(o.style);
    if (charm) {
      var cr = ["Fixed design, nothing engraved"];
      if (o.variant) cr.push("Lettering: style " + o.variant);
      if (o.birthMonth) cr.push("Birth month: " + o.birthMonth);
      cr.push("Metal: " + (metal[o.metal] || o.metal));
      cr.push("Chain: " + (style[o.chainStyle] || o.chainStyle) + ", " + o.chainLength + " inches");
      if (o.giftMessage) cr.push("Gift message: " + o.giftMessage);
      return cr;
    }
    var rows = [
      o.style === "two-initial-disc" ? "First initial: " + o.firstInitial + " · Second initial: " + o.secondInitial : o.design === "picture" ? "Engraving: your picture (we'll check it before it's made)" : "Name: " + (o.name || "—"),
      "Metal: " + (metal[o.metal] || o.metal)
    ];
    if (o.style === "two-initial-disc") rows.splice(1, 0, "Fixed overlapping serif initials");
    else if (o.style !== "hebrew-name" && o.design !== "picture") rows.splice(1, 0, "Font: Font " + String(o.font || "font-1").replace("font-", ""));
    if (String(o.style).indexOf("keychain") < 0) rows.push("Chain: " + (style[o.chainStyle] || o.chainStyle) + ", " + o.chainLength + " inches");
    if (o.birthMonth) rows.push("Birth month: " + o.birthMonth);
    if (o.giftMessage) rows.push("Gift message: " + o.giftMessage);
    return rows;
  }
  /* ---------- Stripe checkout ---------- */
  var CO = (P && P.checkout) || {};
  var LINK_RE = /^https:\/\/buy\.stripe\.com\/[A-Za-z0-9_]+$/;
  /* One Stripe payment link per price tier (plated, plated with stone,
     sterling, sterling with stone). */
  function linkFor(o) {
    if (mynsuPiece(o.style)) return "";
    var tier = P.tierFor ? P.tierFor(o.style || "horizontal-bar", o.metal) : "plated";
    var l = (CO.links || {})[tier] || "";
    return LINK_RE.test(l) ? l : "";
  }
  function linePrice(o) { return P.priceFor ? P.priceFor(o.style || "horizontal-bar", o.metal, o.chainStyle, o.carat) : P.products.engraved.price; }
  /* Multi-buy counts engraved pieces only; GIFT25 covers all jewelry. */
  function dealLine(l) { return cleanOptions(l.options).style !== "two-initial-disc" && !mynsuPiece(cleanOptions(l.options).style); }
  var stripeLink = Object.keys(CO.links || {}).some(function (k) { return LINK_RE.test(CO.links[k] || ""); }) ? "set" : "";
  /* Stripe keeps a reference of up to 200 letters, digits, dashes and
     underscores with the payment, so the order's choices travel with it. */
  /* A Hebrew name can't go in Stripe's reference as it is, so each letter is
     written as its place in the Hebrew alphabet block (2 hex digits after "HE"),
     spaces as "20". The order's own metadata keeps the Hebrew name itself. */
  function refName(name) {
    var s = String(name || "");
    if (!/[\u05D0-\u05EA]/.test(s)) return s.replace(/[^A-Za-z0-9]/g, "");
    return "HE" + s.split("").map(function (ch) {
      if (ch === " ") return "20";
      var c = ch.charCodeAt(0) - 0x0500;
      return c >= 0xD0 && c <= 0xEA ? c.toString(16).toUpperCase() : "";
    }).join("");
  }
  function orderRef(o) {
    o = cleanOptions(o);
    var clean = function (s) { return String(s || "").replace(/[^A-Za-z0-9]/g, ""); };
    var parts = [
      clean(o.style), clean(o.metal.replace("-plated", "")), clean(o.chainStyle),
      clean(o.chainLength), "F" + clean(String(o.font).replace("font-", "")), refName(o.name)
    ];
    if (o.birthMonth) parts.push("M" + clean(o.birthMonth));
    if (o.carat) parts.push("C" + clean(o.carat));
    if (o.design === "picture") parts.push("PICTURE");
    return parts.join("_").slice(0, 200);
  }
  function payUrl(o, code) {
    var l = linkFor(o);
    if (!l) return "";
    return l + "?client_reference_id=" + encodeURIComponent(orderRef(o)) + (code ? "&prefilled_promo_code=" + encodeURIComponent(code) : "");
  }

  /* ---------- one discount per payment ----------
     Each cart line pays through its own Stripe link, so discounts are worked
     out per line: the multi-buy code for 2 or 3+ of the same piece, or the
     code the shopper typed, whichever saves more. Never both. */
  var CODES = CO.promoCodes || {};
  var PROMO_KEY = "lirunelle_manual_promo_v6";
  var enteredCode = ""; try { enteredCode = (localStorage.getItem(PROMO_KEY) || "").toUpperCase(); } catch(e) {}
  function typedCode() { return enteredCode; }
  function setTypedCode(v) { enteredCode = v; try { if (v) localStorage.setItem(PROMO_KEY, v); else localStorage.removeItem(PROMO_KEY); } catch (e) {} }
  function saving(code, amount) {
    var c = CODES[code];
    return c && amount >= c.min ? Math.round(amount * c.percent) / 100 : 0;
  }
  function lineDeal(line) {
    if (!dealLine(line)) return { code: "", save: 0, kind: "" };
    var amount = line.qty * linePrice(line.options);
    var auto = null;
    (CO.multiBuy || []).forEach(function (t) { if (!auto && line.qty >= t.qty && saving(t.code, amount) > 0) auto = t.code; });
    var typed = P.saleCodeAt();
    var autoSave = auto ? saving(auto, amount) : 0;
    if (typed && CODES[typed]) {
      var typedSave = line.qty * (Math.round(linePrice(line.options) * 100) - Math.round(P.discountUnit(linePrice(line.options), P.discountPercent(line.options.style, typed, line.options.metal, line.options.chainStyle)) * 100)) / 100;
      if (typedSave >= autoSave && typedSave > 0) return { code: typed, save: typedSave, kind: "typed", beat: auto };
      if (auto) return { code: auto, save: autoSave, kind: "multi", beat: typed };
      return { code: typed, save: 0, kind: "short" };
    }
    if (typed) return auto ? { code: auto, save: autoSave, kind: "multi", unknown: typed } : { code: typed, save: 0, kind: "unknown" };
    return auto ? { code: auto, save: autoSave, kind: "multi" } : { code: "", save: 0, kind: "" };
  }
  function qtyNote(line) {
    var d = lineDeal(line), c = CODES[d.code];
    var t = "On the payment page, set Qty to " + line.qty;
    if (d.save > 0 && c && c.min > 0) return t + ", then tap Apply next to " + esc(d.code) + ".";
    if (d.save > 0) return t + ". " + esc(d.code) + " is already filled in.";
    return t + ".";
  }
  var serverDown = false;
  var SERVER = /^https:\/\/[a-z0-9.-]+(\/[A-Za-z0-9._\/-]*)?$/i.test(CO.serverUrl || "") ? CO.serverUrl.replace(/\/$/, "") : "";
  function useServer() { return !!SERVER && !serverDown; }
  /* Compare exact per-unit discounts, using the same rounding as the Worker. */
  function cartDeal(c, typed) {
    if (typed === undefined) typed = typedCode();
    typed = String(typed || "").trim().toUpperCase();
    var count = c.lines.filter(dealLine).reduce(function(n,l){return n+l.qty;},0);
    var total = c.lines.reduce(function(n,l){return n+l.qty*Math.round(linePrice(l.options)*100);},0);
    function save(code) {
      if (!CODES[code]) return 0;
      return c.lines.reduce(function(n,l){
        if (!dealLine(l)) return n;
        var price = linePrice(l.options);
        return n + l.qty * (Math.round(price * 100) - Math.round(P.discountUnit(price, P.discountPercent(l.options.style, code, l.options.metal, l.options.chainStyle)) * 100));
      },0);
    }
    var auto = count >= 3 ? "MULTI20" : count >= 2 ? "MULTI15" : "";
    var manual = typed === "GIFT25" ? typed : "", saleCode = P.saleCodeAt(), top = {code:"",save:0,kind:"",amountCents:total};
    [[saleCode,"automatic"],[manual,"typed"],[auto,"multi"]].forEach(function(pair){
      var cents=save(pair[0]); if (cents>total-top.amountCents) top={code:pair[0],save:cents/100,kind:pair[1],amountCents:total-cents};
    });
    // Do not submit unknown/expired shopper codes. Show a useful message and keep the valid best price.
    top.manual = manual; top.manualStatus = !typed ? "" : !manual ? "invalid" : !save(manual) ? "ineligible" : top.kind === "typed" ? "applied" : "better";
    return top;
  }
  function goServer(btn) {
    var c = cart();
    if (!c.lines.length) return;
    if (!P.saleVerified) { var pendingNote = document.querySelector("[data-checkout-note]"); if (pendingNote) pendingNote.textContent = "Pricing is not verified. Refresh and try again. No payment taken."; return; }
    var deal = cartDeal(c), code = deal.manual || (deal.kind === "automatic" ? deal.code : "");
    if (deal.error) { renderPromoNote([deal]); return; }
    var lines = [];
    c.lines.forEach(function (l) { var o = cleanOptions(l.options); lines.push({ qty: l.qty, style: o.style || "horizontal-bar", metal: o.metal, chainStyle: o.chainStyle, chainLength: o.chainLength, font: o.font, name: o.name, firstInitial: o.firstInitial, secondInitial: o.secondInitial, birthMonth: o.birthMonth, giftMessage: o.giftMessage, design: o.design, carat: o.carat, variant: o.variant }); });
    btn.setAttribute("aria-busy", "true"); btn.textContent = "Opening secure checkout…";
    fetch(SERVER + "/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lines: lines, code: code, pricing_version: CO.pricingVersion, catalog_capability: P.mynsuOn() ? P.mynsu.capability : null, expected_amount_cents: deal.amountCents, attribution: window.LirunelleTracking ? window.LirunelleTracking.attribution() : null }) })
      .then(function (r) { return r.json().then(function (d) { if (!r.ok || !d.url || d.url.indexOf("https://checkout.stripe.com/") !== 0) throw new Error(d.error || "checkout"); return d; }); })
      .then(function (d) {
        // Never redirect if the server quote/version differs from what was displayed.
        var latest = cartDeal(cart());
        if (d.pricing_version !== CO.pricingVersion || d.amount_cents !== deal.amountCents || d.code !== deal.code || latest.error || latest.amountCents !== deal.amountCents || latest.code !== deal.code) throw new Error("amount_mismatch");
        var sub = c.lines.reduce(function (n, l) { return n + l.qty * linePrice(l.options); }, 0);
        var pieces = c.lines.reduce(function (n, l) { return n + l.qty; }, 0);
        /* Lets the thank-you page ask the server whether Stripe has the order
           as paid. Only Stripe's checkout ID and the server's proof are kept. */
        if (/^cs_(?:live|test)_[A-Za-z0-9_-]{10,200}$/.test(d.session_id || "") && /^[a-f0-9]{64}$/.test(d.receipt_proof || "")) {
          try { sessionStorage.setItem("lirunelle_pending_receipt_v1", JSON.stringify({ id: d.session_id, proof: d.receipt_proof, at: Date.now(), items: pieces })); } catch (e) {}
        }
        if (window.LirunelleTracking) window.LirunelleTracking.track("checkout_start", { value: sub - deal.save, items: pieces });
        location.href = d.url;
      })
      .catch(function (err) {
        btn.removeAttribute("aria-busy"); btn.textContent = "Checkout";
        if (err && ["pricing_version","amount_mismatch","promo_ended","promo_invalid"].indexOf(err.message) >= 0) {
          var priceNote = document.querySelector("[data-checkout-note]");
          if (priceNote) priceNote.textContent = err.message === "promo_ended" ? "This promotion has ended. Refresh and review your new total before paying. No payment taken." : err.message === "promo_invalid" ? "This promotion is unavailable. Refresh and check your total. No payment taken." : "We couldn't confirm your price. Refresh the page and review your new total before payment. No payment taken.";
          return;
        }
        /* a piece in a font Jeweliful doesn't make it in */
        if (err && err.message === "initials") { var inf = document.querySelector("[data-checkout-note]"); if (inf) inf.textContent = "Please choose two individual initials, a cable chain and an available length for the intertwined initials necklace. No payment taken."; return; }
        if (err && err.message === "unavailable") { var un=document.querySelector("[data-checkout-note]"); if(un) un.textContent="A selected design is unavailable. Refresh and review your cart. No payment taken."; return; }
        if (err && err.message === "chain_unavailable") { var chf=document.querySelector("[data-checkout-note]"); if(chf) chf.textContent="A selected chain is unavailable for this style. Remove that piece and design it again. No payment taken."; return; }
        if (err && err.message === "font") {
          var nf = document.querySelector("[data-checkout-note]");
          if (nf) nf.textContent = "One piece in your cart has a font that style isn't made in. Please remove it and design it again.";
          return;
        }
        /* Payment links only exist for the old tier prices. With none set,
           stay on the checkout server and ask the shopper to try again. */
        if (CO.pricingVersion || !cart().lines.every(function (l) { return !!linkFor(l.options); })) {
          var n0 = document.querySelector("[data-checkout-note]");
          if (n0) n0.textContent = "Checkout didn't open. Please try again in a moment.";
          return;
        }
        /* Fall back to the payment links, one piece at a time. */
        serverDown = true;
        renderAll();
        var single = cart().lines.length === 1 ? linePayUrl(cart().lines[0]) : "";
        if (single) { location.href = single; return; }
        var note = document.querySelector("[data-checkout-note]");
        if (note) note.textContent = "Our one-step checkout is busy, so each piece checks out on its own for now. Use the Checkout button under each piece.";
      });
  }
  function linePayUrl(line) { return payUrl(line.options, lineDeal(line).code); }

  function cart() {
    var c = load(CART, null);
    if (!c) c = { engraved: 0, gift: false, lines: [] };
    var hadPendant = (c.pendant | 0) > 0;
    c.pendant = 0;
    c.gift = !!c.gift;
    if (!Array.isArray(c.lines)) {
      var legacy = Math.max(0, c.engraved | 0);
      c.lines = legacy ? [{ qty: legacy, options: defaultOptions() }] : [];
    }
    c.lines = c.lines.map(function (line) {
      return { qty: Math.max(0, Math.min(9, line.qty | 0)), options: cleanOptions(line.options) };
    }).filter(function (line) { return line.qty > 0; });
    // Never silently turn a paused supplier piece into an engraved item or send it to checkout.
    var paused = P.mynsuOn && !P.mynsuOn() ? c.lines.filter(function (line) { return !!mynsuPiece(line.options.style); }) : [];
    if (paused.length) {
      c.pausedLines = (Array.isArray(c.pausedLines) ? c.pausedLines : []).concat(paused);
      c.lines = c.lines.filter(function (line) { return !mynsuPiece(line.options.style); });
    }
    var total = c.lines.reduce(function (n, line) { return n + line.qty; }, 0);
    if (total > 9) {
      var keep = 9;
      c.lines.forEach(function (line) {
        line.qty = Math.min(line.qty, keep);
        keep -= line.qty;
      });
      c.lines = c.lines.filter(function (line) { return line.qty > 0; });
      total = 9;
    }
    c.engraved = total;
    if (hadPendant || paused.length) save(CART, c);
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

  /* ---------- bundle timer (disabled: the pendant is no longer sold) ---------- */
  function bogoStatus(c) {
    if (!C.bogo || !C.bogo.enabled) return "none";
    var s = st();
    var qualifies = c[C.bogo.buyProduct] > 0 && c[C.bogo.getProduct] > 0;
    if (!s.bogoStartedAt) return qualifies ? "eligible-not-started" : "none";
    if (now() >= s.bogoExpiresAt) return "expired";
    return qualifies ? "active" : "active-not-qualifying";
  }
  function maybeStartBogo(c) {
    var s = st();
    if (!C.bogo || !C.bogo.enabled || s.bogoStartedAt) return;
    if (c[C.bogo.buyProduct] > 0 && c[C.bogo.getProduct] > 0 && page === "cart.html") {
      s.bogoStartedAt = now();
      s.bogoExpiresAt = s.bogoStartedAt + C.bogo.minutes * 60000;
      save(KEY, s);
    }
  }

  /* ---------- pricing math ---------- */
  function compute() {
    var c = cart();
    var sub = c.lines.reduce(function (n, line) { return n + line.qty * linePrice(line.options); }, 0);
    var qty = c.engraved;

    // multi-buy
    var tier = null;
    if (C.multiBuy.enabled) C.multiBuy.tiers.forEach(function (t) { if (qty >= t.qty && (!tier || t.percent > tier.percent)) tier = t; });
    var multiSave = tier ? sub * tier.percent / 100 : 0;

    // bundle
    var bs = bogoStatus(c);
    var bogoUnits = (C.bogo && C.bogo.enabled) ? Math.min(c[C.bogo.buyProduct] || 0, c[C.bogo.getProduct] || 0) : 0;
    var bogoSave = (bs === "active" && P.products[C.bogo.getProduct]) ? bogoUnits * P.products[C.bogo.getProduct].price * C.bogo.percent / 100 : 0;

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
    c.lines.forEach(function (line, index) {
      var lineStyle = line.options.style || "horizontal-bar";
      var lineName = (P.styleNames && P.styleNames[lineStyle]) || P.products.engraved.name;
      var opts = optionLabels(line.options).map(function (row) { return "<li>" + esc(row) + "</li>"; }).join("");
      rows.push('<div class="cart-item"><div class="ph ph-photo"><img src="' + "assets/styled/sm/" + esc(lineStyle) + ".jpg" + '" alt="" onerror="if(!this.dataset.f){this.dataset.f=1;this.src=\'assets/covers/' + esc(lineStyle) + '.webp\'}else{this.style.visibility=\'hidden\'}"></div><div>' +
        '<h3 style="margin:0"><a href="' + (mynsuPiece(lineStyle) ? "index.html?piece=" + esc(lineStyle) + "#create" : "product-engraved.html?style=" + esc(lineStyle)) + '" style="color:var(--ink)">' + esc(lineName) + '</a></h3>' +
        '<ul class="cart-options">' + opts + '</ul>' +
        '<p class="price" style="margin:.35rem 0 0">' + money(linePrice(line.options)).replace(".00", "") + ' <span class="price-status">' + esc(P.statusLabel) + '</span></p>' +
        '<div class="cart-line-actions"><div class="qty"><button type="button" data-line="' + index + '" data-d="-1" aria-label="Decrease quantity">−</button><span>' + line.qty + '</span><button type="button" data-line="' + index + '" data-d="1" aria-label="Increase quantity">+</button></div>' +
        '<button type="button" class="promo-skip" data-remove-line="' + index + '">Remove</button></div>' +
        (!useServer() && linePayUrl(line) && c.lines.length > 1 ? '<a class="btn btn-primary cart-pay" href="' + esc(linePayUrl(line)) + '">Checkout this piece</a>' : '') +
        (!useServer() && linePayUrl(line) && line.qty > 1 ? '<p class="small muted" style="margin:.4rem 0 0">' + qtyNote(line) + '</p>' : '') +
        '</div></div>');
    });
    if (c.gift && C.giftPackaging.enabled) {
      rows.push('<div class="cart-item"><div class="ph"><img src="assets/placeholder-giftbox.svg" alt="Placeholder gift box illustration"></div><div>' +
        '<h3 style="margin:0">Gift packaging <span class="small muted">(optional add-on)</span></h3>' +
        '<p class="price placeholder-text" style="margin:.2rem 0">' + esc(C.giftPackaging.priceLabel) + '</p>' +
        '<button type="button" class="promo-skip" data-gift-remove>Remove</button></div></div>');
    }
    if (Array.isArray(c.pausedLines) && c.pausedLines.length) rows.push('<p class="small muted">An unavailable item was removed from checkout. Your other saved selections are unchanged.</p>');
    if (c.engraved) rows.push('<p class="small muted">Your selections are saved in this browser. You can return to your cart when you’re ready.</p>');
    if (!c.engraved) rows.push('<p class="muted">Your cart is empty. <a href="collection.html">Browse the styles</a></p>');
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
    var delivery = document.querySelector("[data-cart-delivery], [data-delivery-estimate]");
    if (delivery) { var gems = r.c.lines.some(function(l){return !!mynsuPiece(l.options.style);}); delivery.hidden = !r.c.lines.length; if (gems) delivery.textContent = r.c.lines.every(function(l){return !!mynsuPiece(l.options.style);}) ? P.mynsu.shipping : "Your personalized and ready-to-ship items may arrive separately. See each item’s delivery estimate."; else if (!delivery.hidden && window.LirunelleDelivery) window.LirunelleDelivery.render(delivery); }
    slot.querySelector("[data-cart-subtotal]").textContent = money(r.sub);
    var hint = document.querySelector(".promo-hint");
    if (hint) {
      var includesInitials = r.c.lines.some(function (l) { return l.options.style === "two-initial-disc"; });
      var includesGems = r.c.lines.some(function(l){return !!mynsuPiece(l.options.style);});
      var onlyGems = includesGems && r.c.lines.every(function(l){return !!mynsuPiece(l.options.style);});
      var onlyInitials = includesInitials && r.c.lines.every(function (l) { return l.options.style === "two-initial-disc"; });
      hint.textContent = !P.saleVerified ? "Checking the current checkout offer." : onlyGems ? "Ready-to-ship collection is excluded from promotions." : onlyInitials ? "Launch price, excluded from other offers." : P.introActive() ? "Sale savings are included in your total. Only one offer applies." : "Buy 2 eligible personalized pieces for 15% off those pieces, or 3+ for 20% off. One offer per order.";
      if (P.saleVerified && includesGems && !onlyGems) hint.textContent += " Ready-to-ship moissanite is excluded from offers.";
      if (P.saleVerified && includesInitials && !onlyInitials) hint.textContent += " Intertwined initials launch price is excluded from other offers.";
    }
    if (!P.saleVerified) {
      slot.querySelector("[data-cart-total]").textContent = "Checking price…";
      var dr = slot.querySelector("[data-discount-row]"); if (dr) dr.hidden = true;
      slot.querySelector("[data-cart-offers]").innerHTML = "";
      var main = document.querySelector("[data-checkout-main]"), note = document.querySelector("[data-checkout-note]");
      if (main) main.hidden = true;
      if (note) { note.textContent = P.saleHealthFailed ? "Could not verify pricing. " : "Checking the price with our checkout server…";
        if (P.saleHealthFailed && window.LirunelleSale && window.LirunelleSale.retry) { var retry=document.createElement("button"); retry.type="button"; retry.className="btn"; retry.textContent="Retry pricing"; retry.addEventListener("click",function(){window.LirunelleSale.retry();}); note.appendChild(retry); }
      }
      if (P.saleHealthFailed) slot.querySelector("[data-cart-total]").textContent = "Price unavailable";
      return;
    }

    // Quiet summary: at most one short offer line, naming only what is applied.
    var names = [];
    if (r.bundleType === "bogo" && r.bundleSave > 0) names.push("Bundle");
    if (r.bundleType === "multi" && r.bundleSave > 0) names.push("Multi-buy");
    if (r.orderSave > 0 && r.order.best) names.push(r.order.best.name.replace(" offer", ""));
    var deals = useServer() ? [cartDeal(r.c)] : r.c.lines.map(lineDeal);
    var dealSave = deals.reduce(function (n, d) { return n + d.save; }, 0);
    names = [];
    deals.forEach(function (d) { if (d.save > 0) { var label = d.kind === "automatic" ? "Automatic sale" : d.code; if (names.indexOf(label) < 0) names.push(label); } });
    var saved = dealSave;
    r.total = r.sub - dealSave;
    renderPromoNote(deals);
    slot.querySelector("[data-cart-offers]").innerHTML = "";
    var dRow = slot.querySelector("[data-discount-row]");
    var dEl = slot.querySelector("[data-cart-discount]");
    if (saved > 0) { dEl.textContent = "\u2212" + money(saved); if (dRow) { dRow.hidden = false; var lab = dRow.querySelector("span"); if (lab) lab.textContent = names.length ? "Discount \u00b7 " + names.join(" + ") : "Discount"; } }
    else { dEl.textContent = "\u2014"; if (dRow) dRow.hidden = true; }
    slot.querySelector("[data-cart-total]").textContent = money(r.total);
    renderCheckout(r);

    renderUpsells(r);
  }

  function renderPromoNote(deals) {
    var msg = document.querySelector("[data-promo-msg]");
    if (!msg) return;
    var typed = typedCode(), text = "";
    var manual = deals[0] && deals[0].manualStatus;
    var beat = deals.filter(function (d) { return d.beat === typed && d.kind === "multi"; })[0];
    var used = deals.filter(function (d) { return d.kind === "typed"; })[0];
    if (deals.some(function(d){return d.kind === "automatic";})) text = P.saleText(P.saleCodeAt()) + " applied automatically. No code needed.";
    else if (deals.some(function(d){return d.error === "promo_ended";})) text = "This promotion has ended. Clear the code to check out.";
    else if (deals.some(function(d){return d.error === "promo_invalid";})) text = "That code is not available. Clear it to check out.";
    else if (!typed) text = "";
    else if (beat) text = beat.code + " saves more than " + typed + ", so we used it. Only one discount applies.";
    else if (used) text = typed + " applied. Only one discount applies, so multi-buy savings don't add to it.";
    else if (deals.some(function (d) { return d.kind === "short"; })) text = typed + " needs a bigger order, so it doesn't apply yet.";
    else if (deals.some(function (d) { return d.kind === "unknown" || d.unknown; })) text = "That code is not available."
    if (manual === "invalid") text += (text ? " " : "") + "That promo code is not available.";
    if (manual === "ineligible") text += (text ? " " : "") + "That promo code does not apply to items in this cart.";
    if (manual === "better") text += (text ? " " : "") + "A better offer is applied. Your entered code is saved; only one offer can apply.";
    if (cart().lines.some(function (l) { return l.options.style === "two-initial-disc"; })) text += (text ? " " : "") + "Intertwined initials launch price is excluded from other offers.";
    msg.textContent = text;
  }
  function mountPromoBox() {
    var row = document.querySelector("[data-discount-row]");
    if (!row || !row.parentNode || document.querySelector("[data-promo-form]")) return;
    var f = document.createElement("form"); f.className = "promo-box"; f.setAttribute("data-promo-form", ""); f.noValidate = true;
    f.innerHTML = '<label class="small" for="promo-code">Promo code</label><div class="promo-box-row"><input id="promo-code" name="code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="40"><button class="btn" type="submit">Apply</button></div><p class="small muted" data-promo-msg aria-live="polite"></p>';
    row.parentNode.insertBefore(f,row); var input=f.querySelector("input"); input.value=typedCode();
    f.addEventListener("submit",function(e){e.preventDefault(); var code=input.value.trim().toUpperCase(); setTypedCode(code); input.value=code; renderAll();});
  }
  function mountPromoHint() {
    var total = document.querySelector("[data-cart-total]");
    if (!total || !total.parentNode || document.querySelector(".promo-hint")) return;
    // Verified server offers and explicitly-entered promo codes use the same quote.
    var hint = document.createElement("p");
    hint.className = "small muted promo-hint";
    hint.textContent = "Checking the current checkout offer.";
    total.parentNode.parentNode.insertBefore(hint, total.parentNode.nextSibling);
  }

  function renderCheckout(r) {
    var main = document.querySelector("[data-checkout-main]");
    var off = document.querySelector("[data-checkout-off]");
    var note = document.querySelector("[data-checkout-note]");
    if (!main || !off || !note) return;
    var lines = r.c.lines;
    var live = lines.length > 0 && lines.every(function (l) { return !!payUrl(l.options); });
    if (useServer() && lines.length) {
      main.hidden = false; off.hidden = true; main.href = "#checkout";
      if (!main.getAttribute("data-server")) {
        main.setAttribute("data-server", "1");
        main.addEventListener("click", function (e) { if (!useServer()) return; e.preventDefault(); goServer(main); });
      }
      note.textContent = "You'll pay securely on Stripe, all pieces together, with your engraving details already filled in.";
      return;
    }
    main.hidden = !live || lines.length !== 1;
    off.hidden = live;
    if (live && lines.length === 1) main.href = linePayUrl(lines[0]);
    if (!lines.length) note.textContent = "Your cart is empty.";
    else if (!stripeLink || !live) note.textContent = "Online ordering is not open yet.";
    else if (lines.length === 1) note.textContent = "You'll pay securely on Stripe and type the engraving name once more there, so it's engraved exactly as you want.";
    else note.textContent = "Each piece checks out on its own for now. Use the Checkout button under each piece.";
  }

  function renderUpsells(r) {
    var box = document.querySelector("[data-cart-upsells]");
    if (!box) return;
    var html = [];
    // Multi-buy: only when a tier applies, or the cart is exactly one item short of the next tier.
    if (C.multiBuy.enabled && r.qty > 0) {
      if (r.bundleType === "multi" && r.bundleSave > 0) {
        // already shown as the applied discount; nothing more to say
      } else {
        var next = C.multiBuy.tiers.filter(function (t) { return r.qty < t.qty; })[0];
        if (next && next.qty - r.qty === 1 && r.bundleType !== "bogo") {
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
    slot.innerHTML = "";
    var up = document.querySelector("[data-product-upsell]");
    if (up) up.innerHTML = "";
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
      mountPromoBox();
      mountPromoHint();
      renderAll();
      window.addEventListener("lirunelle:pricing-verified", renderAll);
      document.addEventListener("click", function (e) {
        var c = cart(), changed = false;
        var q = e.target.closest("[data-line]");
        if (q) {
          var idx = parseInt(q.getAttribute("data-line"), 10);
          var line = c.lines[idx];
          if (line) {
            var next = line.qty + parseInt(q.getAttribute("data-d"), 10);
            var others = c.engraved - line.qty;
            line.qty = Math.max(0, Math.min(9 - others, next));
            changed = true;
          }
        }
        var rm = e.target.closest("[data-remove-line]");
        if (rm) {
          var ri = parseInt(rm.getAttribute("data-remove-line"), 10);
          if (c.lines[ri]) { c.lines.splice(ri, 1); changed = true; }
        }
        var ad = e.target.closest("[data-add]");
        if (ad) {
          var a = ad.getAttribute("data-add");
          if (a === "engraved" && c.engraved < 9) {
            c.lines.push({ qty: 1, options: defaultOptions() });
            changed = true;
          }
        }
        if (e.target.closest("[data-gift-add]")) { c.gift = true; changed = true; }
        if (e.target.closest("[data-gift-remove]")) { c.gift = false; changed = true; }
        if (changed) {
          c.lines = c.lines.filter(function (line) { return line.qty > 0; });
          c.engraved = c.lines.reduce(function (n, line) { return n + line.qty; }, 0);
          save(CART, c); maybeStartBogo(c); renderAll(); updateCartCount();
        }
      });
    }
    updateCartCount();
    // Add to cart from product pages
    document.addEventListener("click", function (e) {
      var b = e.target.closest("[data-add-to-cart]");
      if (!b) return;
      var k = b.getAttribute("data-add-to-cart"), c = cart();
      if (k !== "engraved") return;
      if (c.engraved >= 9) { location.href = "cart.html"; return; }
      var opts = readProductOptions();
      var gemPiece = mynsuPiece(opts.style);
      if (gemPiece && !(P.mynsuOn && P.mynsuOn())) return;
      if (opts.style === "initial-heart") { opts.chainStyle = "adjustable"; opts.chainLength = "17"; opts.font = ""; if (!/^[A-Z]$/.test(opts.firstInitial) || !/^[A-Z]$/.test(opts.secondInitial) || !opts.metal || opts.metal === "sterling-silver") return; }
      else if (opts.style === "two-initial-disc" && (!/^[A-Z]$/.test(opts.firstInitial) || !/^[A-Z]$/.test(opts.secondInitial) || opts.font !== "font-7" || opts.chainStyle !== "cable")) return;
      var charmOpts = charmPiece(opts.style);
      if (charmOpts && (!opts.metal || !opts.chainStyle || !opts.chainLength || (charmOpts.month && !opts.birthMonth) || (charmOpts.variants && !/^[1-5]$/.test(opts.variant || "")))) return;
      if (!gemPiece && !charmOpts && opts.style !== "initial-heart" && (!opts.metal || !opts.chainStyle || !opts.chainLength || !opts.font)) return;
      if (!gemPiece && !charmOpts && !opts.name && opts.design !== "picture") return;
      if ((P.pricedStyles || ["horizontal-bar"]).indexOf(opts.style || "horizontal-bar") < 0) return;
      opts = cleanOptions(opts);
      var key = optionKey(opts);
      var match = null;
      c.lines.forEach(function (line) { if (!match && optionKey(line.options) === key) match = line; });
      if (match) match.qty += 1;
      else c.lines.push({ qty: 1, options: opts });
      c.engraved = c.lines.reduce(function (n, line) { return n + line.qty; }, 0);
      save(CART, c); updateCartCount();
      if (window.LirunelleTracking) window.LirunelleTracking.track("add_to_cart", { style: opts.style, metal: opts.metal, value: linePrice(opts) });
      location.href = "cart.html";
    });
    var introState = P.saleCodeAt();
    setInterval(function () {
      if (introState !== P.saleCodeAt()) { introState = P.saleCodeAt(); if (page === "cart.html") renderAll(); }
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
    var c = cart(); var n = c.engraved;
    document.querySelectorAll(".cart-link span[aria-hidden]").forEach(function (el) { el.textContent = "(" + n + ")"; });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
