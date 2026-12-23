/* Welcome reveal, Heart Tap mini game, email-signup offer, and the 15-minute timer.
   DRAFT. Nothing here applies a real discount; checkout is disabled.

   Design rules (Josh: "clean, sellable, but not annoying"):
   - ONE popup only: the welcome gift reveal, shown on a visitor's first visit
     (Josh, Dec 23). It is easy to dismiss and never shows again. Opening a gift
     requires an email before the offer is revealed. No other popups, no exit intent.
   - Heart Tap is an inline section on the home page.
   - Heart Tap is an inline section on the home page.
   - Email signup (10% off) is an inline block in the footer.

   Honesty rules:
   - The welcome reveal is not a game of chance. Every visitor unlocks the same
     best welcome offer, and the copy says so. No odds or randomness are claimed.
   - The 15-minute timer starts once, when the welcome offer is first unlocked,
     and is stored in localStorage. When it expires the offer ends for that
     browser and never restarts (reloading, revisiting, playing the game or
     signing up does not reset it).
   - Offers do not stack by default: only the single best offer applies. */
(function () {
  var C = window.PROMO_CONFIG;
  if (!C || !C.enabled) return;
  var KEY = C.storageKey || "lirunelle_promo_v1";
  var page = (location.pathname.split("/").pop() || "index.html");
  var E = C.emailSignup || { enabled: false };

  function load() { try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { return {}; } }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  var state = load();
  function now() { return Date.now(); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function fmt(ms) {
    var t = Math.max(0, Math.ceil(ms / 1000));
    return String(Math.floor(t / 60)).padStart(2, "0") + ":" + String(t % 60).padStart(2, "0");
  }
  function money(n) { return "$" + n.toFixed(2); }

  function welcomeStatus() {
    if (!state.welcomeUnlockedAt) return "none";
    return now() < state.welcomeExpiresAt ? "active" : "expired";
  }
  function gameOfferStatus() {
    if (!C.allowStacking || !state.gameOfferUnlockedAt) return "none";
    return now() < state.gameOfferExpiresAt ? "active" : "expired";
  }
  function emailUnlocked() { return !!(E.enabled && state.emailUnlockedAt); }

  // Unlock once. Never restarts an expired offer.
  function unlockWelcome(source) {
    if (state.welcomeUnlockedAt) return welcomeStatus();
    state.welcomeUnlockedAt = now();
    state.welcomeExpiresAt = state.welcomeUnlockedAt + C.offerMinutes * 60000;
    state.welcomeSource = source;
    save(state);
    return "active";
  }
  function unlockGameOffer() {
    if (!C.allowStacking) return unlockWelcome("game");
    if (!state.gameOfferUnlockedAt) {
      state.gameOfferUnlockedAt = now();
      state.gameOfferExpiresAt = state.gameOfferUnlockedAt + C.offerMinutes * 60000;
      save(state);
    }
    return gameOfferStatus();
  }

  /* Which offers are currently available, and which one applies. */
  function availableOffers() {
    var list = [];
    if (welcomeStatus() === "active") list.push({ id: "welcome", name: "Welcome offer", label: C.bestOfferLabel, percent: C.bestOfferPercent, code: C.bestOfferCode, timed: true, expiresAt: state.welcomeExpiresAt });
    if (gameOfferStatus() === "active") list.push({ id: "game", name: "Game offer", label: C.game.gameOfferLabel, percent: C.game.gameOfferPercent, code: C.game.gameOfferCode, timed: true, expiresAt: state.gameOfferExpiresAt });
    if (emailUnlocked()) list.push({ id: "email", name: "Email signup offer", label: E.label, percent: E.percent, code: E.code, timed: false });
    return list;
  }
  function appliedOffer() {
    var list = availableOffers();
    if (!list.length) return { list: list, applied: null, undecided: false };
    if (C.stackingMode === "stack") return { list: list, applied: list, stacked: true };
    if (list.length === 1) return { list: list, applied: list[0] };
    if (list.some(function (o) { return typeof o.percent !== "number"; })) return { list: list, applied: null, undecided: true };
    var best = list.slice().sort(function (a, b) { return b.percent - a.percent; })[0];
    return { list: list, applied: best };
  }

  var HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21S2.5 15 2.5 8.6C2.5 5.5 4.8 3.3 7.6 3.3c1.8 0 3.4 1 4.4 2.4 1-1.4 2.6-2.4 4.4-2.4 2.8 0 5.1 2.2 5.1 5.3C21.5 15 12 21 12 21z"/></svg>';

  /* ---------------- Slim offer strip (non-blocking, all pages) ---------------- */
  var strip;
  function renderStrip() {
    if (!strip) return;
    var ws = welcomeStatus();
    var html = "";
    if (ws === "active") {
      html = '<span class="offer-heart">' + HEART + '</span><span>Welcome offer: <b>' + esc(C.bestOfferLabel) + '</b> · code <b>' + esc(C.bestOfferCode) + '</b></span>' +
             '<span class="offer-timer">ends in <span data-offer-timer>' + fmt(state.welcomeExpiresAt - now()) + '</span></span>';
    } else if (emailUnlocked()) {
      html = '<span class="offer-heart">' + HEART + '</span><span>Email signup offer: <b>' + esc(E.label) + '</b> · code <b>' + esc(E.code) + '</b></span>';
    }
    if (html && C.stackingMode !== "stack" && ws === "active" && emailUnlocked()) html += '<span class="offer-note">Best single offer applies</span>';
    strip.innerHTML = html ? '<div class="wrap offer-inner">' + html + '</div>' : "";
    strip.hidden = !html;
  }

  /* ---------------- Welcome popup (first visit only) ----------------
     Josh (Dec 23): the welcome offer pops up on screen on the first visit.
     This is the ONLY popup. Opening a gift requires a valid email before the
     welcome offer is revealed/unlocked; the 15-minute window starts then.
     Submitting the email in the popup hides the footer email signup on every
     page and later visits. Closing/ignoring the popup keeps the footer signup
     available, and the popup never shows again. */
  var welcome, lastFocus = null, pickedGift = false;
  function giftBoxes() {
    var labels = C.pickerOptionLabels || [];
    return [0, 1, 2].map(function (i) {
      return '<button type="button" class="gift-pick" data-gift="' + i + '" aria-label="Open welcome gift ' + (i + 1) + '">' +
        '<span class="gift-lid"><span class="gift-bow">' + HEART + '</span></span>' +
        '<span class="gift-body"></span>' +
        (labels[i] ? '<span class="gift-label">' + esc(labels[i]) + '</span>' : '') + '</button>';
    }).join("");
  }
  function buildWelcome() {
    welcome = document.createElement("div");
    welcome.className = "welcome-modal"; welcome.id = "welcome-popup";
    welcome.setAttribute("role", "dialog");
    welcome.setAttribute("aria-modal", "true");
    welcome.setAttribute("aria-labelledby", "welcome-title");
    welcome.innerHTML = '<div class="welcome-backdrop" data-welcome-dismiss></div>' +
      '<div class="welcome-card" data-welcome-card>' +
      '<button type="button" class="welcome-close" data-welcome-dismiss aria-label="Close welcome offer">×</button>' +
      '<div data-welcome-choose>' +
        '<p class="eyebrow">A welcome gift for you</p>' +
        '<h2 id="welcome-title">Pick a gift to reveal your welcome offer</h2>' +
        '<p class="muted">Open any gift. Every visitor unlocks our best welcome offer: <b class="placeholder-text">' + esc(C.bestOfferLabel) + '</b>. Once revealed, it lasts ' + C.offerMinutes + ' minutes.</p>' +
        '<div class="gift-row">' + giftBoxes() + '</div>' +
        '<button type="button" class="promo-skip" data-welcome-dismiss>No thanks, continue browsing</button>' +
      '</div>' +
      '<div data-welcome-email hidden>' +
        '<div class="reveal-heart">' + HEART + '</div>' +
        '<p class="eyebrow">Almost there</p>' +
        '<h2 id="welcome-email-title">Enter your email to reveal your offer</h2>' +
        '<form class="welcome-email-form" data-welcome-email-form novalidate>' +
          '<label class="sr-only" for="welcome-email-input">Email address</label>' +
          '<input id="welcome-email-input" type="email" placeholder="Email address" autocomplete="email" required aria-describedby="welcome-consent">' +
          '<p class="small placeholder-text" data-welcome-email-error hidden>Please enter a valid email address.</p>' +
          '<button type="submit" class="btn btn-primary btn-block">Reveal my offer</button>' +
        '</form>' +
        '<p class="small muted" id="welcome-consent">By signing up, you agree to receive occasional emails from Lirunelle. Unsubscribe anytime.</p>' +
        '<p class="small muted">Draft form: your email is not sent or stored anywhere.</p>' +
        '<button type="button" class="promo-skip" data-welcome-dismiss>No thanks</button>' +
      '</div>' +
      '<div data-welcome-result hidden></div>' +
    '</div>';
    document.body.appendChild(welcome);
    welcome.addEventListener("click", function (e) {
      var g = e.target.closest("[data-gift]");
      if (g) { pickGift(g); return; }
      if (e.target.closest("[data-welcome-dismiss]")) { dismissWelcome(); }
    });
    welcome.addEventListener("submit", function (e) {
      if (!e.target.closest("[data-welcome-email-form]")) return;
      e.preventDefault();
      submitWelcomeEmail();
    });
    welcome.addEventListener("keydown", trapFocus);
  }
  function focusables() {
    return [].slice.call(welcome.querySelectorAll('button:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'))
      .filter(function (el) { return el.offsetParent !== null; });
  }
  function trapFocus(e) {
    if (e.key === "Escape") { e.preventDefault(); dismissWelcome(); return; }
    if (e.key !== "Tab") return;
    var f = focusables(); if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  function openWelcome() {
    lastFocus = document.activeElement;
    buildWelcome();
    document.body.classList.add("welcome-open");
    setTimeout(function () { var c = welcome.querySelector(".welcome-close"); if (c) c.focus(); }, 30);
  }
  function pickGift(btn) {
    if (pickedGift) return;
    pickedGift = true;
    welcome.querySelectorAll(".gift-pick").forEach(function (b) { b.disabled = true; if (b !== btn) b.classList.add("dim"); });
    btn.classList.add("opened");
    state.welcomeGiftPicked = true; save(state);
    setTimeout(function () {
      if (!welcome) return;
      welcome.querySelector("[data-welcome-choose]").hidden = true;
      var step = welcome.querySelector("[data-welcome-email]");
      step.hidden = false;
      welcome.setAttribute("aria-labelledby", "welcome-email-title");
      var inp = step.querySelector("input"); if (inp) inp.focus();
    }, 600);
  }
  function validEmail(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v); }
  function submitWelcomeEmail() {
    var inp = welcome.querySelector("#welcome-email-input");
    var err = welcome.querySelector("[data-welcome-email-error]");
    var v = (inp.value || "").trim();
    if (!validEmail(v)) { err.hidden = false; inp.setAttribute("aria-invalid", "true"); inp.focus(); return; }
    err.hidden = true;
    // DRAFT: the email address is not sent or stored anywhere; the field is cleared.
    inp.value = "";
    if (!state.emailUnlockedAt) state.emailUnlockedAt = now();
    state.emailViaPopup = true;          // hides the footer signup everywhere
    unlockWelcome("popup");              // 15-minute window starts now
    save(state);
    showWelcomeResult();
    renderAll();
  }
  function showWelcomeResult() {
    var box = welcome.querySelector("[data-welcome-result]");
    welcome.querySelector("[data-welcome-email]").hidden = true;
    welcome.querySelector("[data-welcome-choose]").hidden = true;
    var ws = welcomeStatus();
    if (ws === "active") {
      box.innerHTML = '<div class="welcome-result"><div class="reveal-heart">' + HEART + '</div><div>' +
        '<p class="eyebrow">Your welcome offer</p>' +
        '<h2>You unlocked <span class="placeholder-text">' + esc(C.bestOfferLabel) + '</span></h2>' +
        '<p class="muted">Every visitor who opens a welcome gift unlocks this same best welcome offer.</p>' +
        '<div class="offer-code">Code: <b>' + esc(C.bestOfferCode) + '</b> · ends in <b data-welcome-timer>' + fmt(state.welcomeExpiresAt - now()) + '</b></div>' +
        '<p class="small muted">This ' + C.offerMinutes + '-minute window starts now and does not restart after it ends. Draft: no discount is applied yet.</p>' +
        '<button type="button" class="btn btn-primary" data-welcome-dismiss>Continue browsing</button></div></div>';
    } else {
      box.innerHTML = '<div class="welcome-result"><div class="reveal-heart ended">' + HEART + '</div><div><h2>Your welcome offer has ended</h2>' +
        '<p class="muted">The ' + C.offerMinutes + '-minute welcome offer has expired. It does not restart.</p>' +
        '<button type="button" class="btn btn-primary" data-welcome-dismiss>Continue browsing</button></div></div>';
    }
    box.hidden = false;
    var b = box.querySelector("button"); if (b) b.focus();
  }
  function dismissWelcome() {
    state.welcomeSeen = true;
    if (!state.welcomeUnlockedAt) state.welcomeDismissed = true;
    save(state);
    if (welcome) { welcome.remove(); welcome = null; }
    document.body.classList.remove("welcome-open");
    if (lastFocus && lastFocus.focus) lastFocus.focus();
    renderEmail();
  }

  /* ---------------- Inline Heart Tap (home page section) ---------------- */
  var gameSlot, gameRunning = false, gameTimer = null, spawnTimer = null, score = 0, timeLeft = 0;
  function gameRewardIntro() {
    if (C.allowStacking) return 'Finish to unlock a game offer: <b class="placeholder-text">' + esc(C.game.gameOfferLabel) + '</b>.';
    var ws = welcomeStatus();
    if (ws === "none") return 'Finish to unlock your welcome offer: <b class="placeholder-text">' + esc(C.bestOfferLabel) + '</b>, the same best offer every visitor can reveal.';
    if (ws === "active") return 'Your welcome offer is already unlocked. Playing keeps it, but does not add a second discount or extend the timer.';
    return 'Just for fun: your ' + C.offerMinutes + '-minute welcome offer has already ended.';
  }
  function renderGameIntro() {
    gameSlot.innerHTML = '<div class="game-panel">' +
      '<div class="game-copy"><div class="reveal-heart">' + HEART + '</div><p class="eyebrow">Mini game · optional</p><h2>Heart Tap</h2>' +
      '<p class="muted">Tap as many hearts as you can in ' + C.game.seconds + ' seconds. ' + gameRewardIntro() + '</p>' +
      '<button type="button" class="btn btn-primary" data-game-start>Play Heart Tap</button></div>' +
      '<div class="game-stage preview" aria-hidden="true"><span class="float-heart" style="left:18%;--dur:4s">' + HEART + '</span><span class="float-heart" style="left:48%;--dur:5s;animation-delay:-2s">' + HEART + '</span><span class="float-heart" style="left:74%;--dur:4.5s;animation-delay:-1s">' + HEART + '</span></div>' +
      '</div>';
  }
  function playGame() {
    score = 0; timeLeft = C.game.seconds; gameRunning = true;
    gameSlot.innerHTML = '<div class="game-panel playing"><div class="game-play-wrap">' +
      '<div class="game-hud"><span>Score <b data-game-score>0</b></span><span>Time <b data-game-time>' + C.game.seconds + '</b>s</span><button type="button" class="promo-skip" data-game-skip>Skip game</button></div>' +
      '<div class="game-stage" data-game-stage aria-label="Heart Tap game area"></div></div></div>';
    spawnTimer = setInterval(spawnHeart, 520);
    for (var i = 0; i < 3; i++) setTimeout(spawnHeart, i * 160);
    gameTimer = setInterval(function () {
      timeLeft--;
      var el = gameSlot.querySelector("[data-game-time]"); if (el) el.textContent = String(Math.max(0, timeLeft));
      if (timeLeft <= 0) endGame(false);
    }, 1000);
  }
  function spawnHeart() {
    if (!gameRunning) return;
    var stage = gameSlot.querySelector("[data-game-stage]"); if (!stage) return;
    var h = document.createElement("button");
    h.type = "button"; h.className = "game-heart"; h.setAttribute("aria-label", "Tap heart");
    var size = 40 + Math.round(Math.random() * 26);
    h.style.width = size + "px"; h.style.height = size + "px";
    h.style.left = (4 + Math.random() * 84) + "%";
    h.style.setProperty("--dur", (2.6 + Math.random() * 1.6) + "s");
    h.style.setProperty("--drift", (Math.random() * 40 - 20) + "px");
    h.innerHTML = HEART;
    h.addEventListener("animationend", function () { h.remove(); });
    stage.appendChild(h);
  }
  function popHeart(h) {
    if (h.classList.contains("popped")) return;
    score++;
    var s = gameSlot.querySelector("[data-game-score]"); if (s) s.textContent = String(score);
    h.classList.add("popped");
    setTimeout(function () { h.remove(); }, 220);
  }
  function endGame(skipped) {
    gameRunning = false;
    clearInterval(gameTimer); clearInterval(spawnTimer);
    if (skipped) { renderGameIntro(); return; }
    state.gamePlayed = true; state.gameBestScore = Math.max(state.gameBestScore || 0, score); save(state);
    var body = "";
    if (C.allowStacking) {
      var gs = unlockGameOffer();
      body = gs === "active"
        ? '<h3>You unlocked <span class="placeholder-text">' + esc(C.game.gameOfferLabel) + '</span></h3><div class="offer-code">Code: <b>' + esc(C.game.gameOfferCode) + '</b></div>'
        : '<h3>Your game offer has ended</h3>';
    } else {
      var before = welcomeStatus();
      var ws = before === "none" ? unlockWelcome("game") : before;
      if (ws === "active") {
        body = '<p class="eyebrow">' + (before === "none" ? "Welcome offer unlocked" : "Your welcome offer is active") + '</p>' +
          '<h3><span class="placeholder-text">' + esc(C.bestOfferLabel) + '</span></h3>' +
          '<div class="offer-code">Code: <b>' + esc(C.bestOfferCode) + '</b> · ends in <b data-game-offer-timer>' + fmt(state.welcomeExpiresAt - now()) + '</b></div>' +
          '<p class="small muted">' + (before === "none" ? 'This is the same best welcome offer every visitor can reveal. ' : 'Playing does not add a second discount or extend the timer. ') +
          'The ' + C.offerMinutes + '-minute window does not restart after it ends. Draft: no discount is applied yet.</p>';
      } else {
        body = '<h3>Thanks for playing!</h3><p class="muted">Your welcome offer has ended. It does not restart.</p>';
      }
    }
    // If the welcome reveal panel is still on the page unopened, retire it so there is only one offer moment.
    if (welcome && !state.welcomeSeen) { state.welcomeSeen = true; save(state); }
    if (welcome && state.welcomeUnlockedAt) { welcome.remove(); welcome = null; state.welcomeSeen = true; save(state); }
    gameSlot.innerHTML = '<div class="game-panel result" data-game-result><div class="game-copy"><div class="reveal-heart">' + HEART + '</div>' +
      '<p class="game-score-line">You tapped <b>' + score + '</b> heart' + (score === 1 ? "" : "s") + '</p>' + body +
      '<div class="promo-actions"><a class="btn btn-primary" href="collection.html">Shop the collection</a><button type="button" class="btn btn-outline" data-game-again>Play again</button></div></div></div>';
    renderStrip(); renderCart(); renderEmail();
  }

  /* ---------------- Inline email signup (footer) ---------------- */
  var emailBox;
  function buildEmail() {
    if (!E.enabled) return;
    var footer = document.querySelector(".site-footer .wrap");
    if (!footer) return;
    emailBox = document.createElement("div");
    emailBox.className = "email-signup"; emailBox.id = "email-signup";
    footer.insertBefore(emailBox, footer.firstChild);
    emailBox.addEventListener("submit", function (e) {
      e.preventDefault();
      var input = emailBox.querySelector("input[type=email]");
      if (!input || !input.value || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.value)) {
        var err = emailBox.querySelector("[data-email-error]"); if (err) err.hidden = false; return;
      }
      // DRAFT: the email address is NOT sent or stored anywhere. Only a local flag is kept.
      input.value = "";
      if (!state.emailUnlockedAt) { state.emailUnlockedAt = now(); save(state); }
      renderAll();
    });
    renderEmail();
  }
  function renderEmail() {
    if (!emailBox) return;
    if (state.emailViaPopup) { emailBox.hidden = true; emailBox.innerHTML = ""; return; }
    emailBox.hidden = false;
    if (emailUnlocked()) {
      var info = appliedOffer();
      var extra = "";
      if (info.list.length > 1 && C.stackingMode !== "stack") {
        extra = info.undecided
          ? '<p class="small muted">You also have the welcome offer (<span class="placeholder-text">' + esc(C.bestOfferLabel) + '</span>). Only the best single offer will apply; offers are not combined.</p>'
          : '<p class="small muted">Only the best single offer applies: <b>' + esc(info.applied.label) + '</b>. Offers are not combined.</p>';
      }
      emailBox.innerHTML = '<div class="email-copy"><p class="eyebrow">Email updates</p><h3>You unlocked ' + esc(E.label) + '</h3>' +
        '<div class="offer-code">Code: <b>' + esc(E.code) + '</b></div>' + extra +
        '<p class="small muted">Draft: your email was not sent or saved anywhere.</p></div>';
    } else {
      emailBox.innerHTML = '<div class="email-copy"><p class="eyebrow">Email updates</p><h3>Sign up for email updates and unlock ' + esc(E.label) + '</h3>' +
        '<p class="muted small">Occasional new arrivals and seasonal edits. Unsubscribe anytime.</p></div>' +
        '<form class="email-form" novalidate><label class="sr-only" for="email-signup-input">Email address</label>' +
        '<input id="email-signup-input" type="email" placeholder="Email address" autocomplete="off">' +
        '<button class="btn btn-primary" type="submit">Sign up</button>' +
        '<p class="small placeholder-text email-error" data-email-error hidden>Please enter a valid email address.</p>' +
        '<p class="small muted email-draft-note">Draft form: emails are not sent or stored yet.</p></form>';
    }
  }

  /* ---------------- Cart summary ---------------- */
  function renderCart() {
    if (document.querySelector("[data-cart-offer]")) return; // handled by offers.js
    var slot = document.querySelector("[data-cart-offer]");
    if (!slot) return;
    var P = window.PRICING;
    var info = appliedOffer();
    var rows = "";
    var sub = P ? P.products.pendant.price + P.products.engraved.price : null;
    if (sub !== null) {
      slot.querySelector("[data-cart-subtotal]").textContent = money(sub);
    }
    var disc = 0, total = sub;
    if (!info.list.length) {
      rows = '<div class="summary-row"><span>Offer</span><span class="muted">None unlocked</span></div>';
    } else if (info.stacked) {
      rows = info.list.map(function (o) { return '<div class="summary-row"><span>' + esc(o.name) + '</span><span>' + esc(o.label) + '</span></div>'; }).join("");
    } else if (info.undecided) {
      rows = '<div class="summary-row"><span>Offers unlocked</span><span>' + info.list.map(function (o) { return esc(o.label); }).join(" + ") + '</span></div>' +
             '<div class="summary-row"><span class="small muted">Only the best single offer applies; offers are not combined.</span><span class="placeholder-text small">[Best offer TBD]</span></div>';
    } else {
      var o = info.applied;
      rows = '<div class="summary-row"><span>' + esc(o.name) + (o.timed ? ' · ends in <span data-cart-timer>' + fmt(o.expiresAt - now()) + '</span>' : '') + '</span><span>' + esc(o.label) + '</span></div>';
      if (info.list.length > 1) rows += '<div class="summary-row"><span class="small muted">Best single offer applied; offers are not combined.</span><span></span></div>';
      if (typeof o.percent === "number" && sub !== null) { disc = sub * o.percent / 100; }
    }
    slot.querySelector("[data-cart-offers]").innerHTML = rows;
    var dEl = slot.querySelector("[data-cart-discount]");
    if (dEl) dEl.textContent = disc ? "−" + money(disc) : "—";
    var tEl = slot.querySelector("[data-cart-total]");
    if (tEl && sub !== null) tEl.textContent = money(sub - disc);
  }

  /* ---------------- Proposed prices ---------------- */
  function renderPrices() {
    var P = window.PRICING; if (!P) return;
    document.querySelectorAll("[data-price]").forEach(function (el) {
      var p = P.products[el.getAttribute("data-price")]; if (!p) return;
      el.classList.remove("tbd");
      el.innerHTML = money(p.price).replace(".00", "") + ' <span class="price-status">' + esc(P.statusLabel) + '</span>';
    });
  }

  function renderAll() { renderStrip(); renderCart(); renderEmail(); }

  function tick() {
    state = load();
    var ws = welcomeStatus();
    var t = strip && strip.querySelector("[data-offer-timer]");
    if (t) { if (ws === "active") t.textContent = fmt(state.welcomeExpiresAt - now()); else renderStrip(); }
    var wt = welcome && welcome.querySelector("[data-welcome-timer]");
    if (wt) wt.textContent = ws === "active" ? fmt(state.welcomeExpiresAt - now()) : "00:00";
    var gt = gameSlot && gameSlot.querySelector("[data-game-offer-timer]");
    if (gt) gt.textContent = ws === "active" ? fmt(state.welcomeExpiresAt - now()) : "00:00";
    var ct = document.querySelector("[data-cart-timer]");
    if (ct) {
      var info = appliedOffer();
      if (info.applied && !info.stacked && info.applied.timed) ct.textContent = fmt(info.applied.expiresAt - now()); else renderCart();
    }
  }

  function init() {
    renderPrices();
    strip = document.createElement("div");
    strip.className = "offer-strip"; strip.setAttribute("role", "status");
    var ann = document.querySelector(".announce");
    if (ann) ann.insertAdjacentElement("afterend", strip); else document.body.insertBefore(strip, document.body.firstChild);

    var excluded = (C.excludedPages || []).indexOf(page) !== -1;
    if (!excluded && !state.welcomeSeen && !state.welcomeUnlockedAt && C.autoShowPicker !== false) {
      // Count as shown on this first landing so it never appears again on later pages or visits.
      state.welcomeSeen = true; save(state);
      setTimeout(openWelcome, 500);
    }

    gameSlot = document.querySelector("[data-game-slot]");
    if (gameSlot && C.game.enabled) {
      renderGameIntro();
      gameSlot.addEventListener("click", function (e) {
        if (e.target.closest("[data-game-start]")) { playGame(); return; }
        if (e.target.closest("[data-game-skip]")) { endGame(true); return; }
        if (e.target.closest("[data-game-again]")) { renderGameIntro(); return; }
        var h = e.target.closest(".game-heart"); if (h && gameRunning) popHeart(h);
      });
      gameSlot.addEventListener("pointerdown", function (e) {
        var h = e.target.closest(".game-heart"); if (h && gameRunning) { e.preventDefault(); popHeart(h); }
      });
    }

    buildEmail();
    renderAll();
    setInterval(tick, 500);

    // Keep multiple tabs in sync
    window.addEventListener("storage", function (e) { if (e.key === KEY) { state = load(); renderAll(); } });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();

  // Draft-only helper for previews (console): LirunellePromo.reset()
  window.LirunellePromo = {
    state: function () { return load(); },
    reset: function () { try { localStorage.removeItem(KEY); } catch (e) {} location.reload(); }
  };
})();
