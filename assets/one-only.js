/* Lirunelle One Only pages: buy (one-only.html), thank-you (one-only-thanks.html)
   and registry (registry.html). Talks only to the checkout server's
   /one-only/* routes; the cart, its prices and its codes are not involved. */
(function () {
  var main = document.querySelector("[data-oo-page]");
  if (!main) return;
  var page = main.getAttribute("data-oo-page");
  var server = ((window.PRICING || {}).checkout || {}).serverUrl || "";
  var PRICES = { "gold-plated": 99, "silver-plated": 99, "rose-gold-plated": 99, "sterling-silver": 119 };
  function $(sel) { return main.querySelector(sel); }
  function field(f, name) { return f.querySelector("[name=" + name + "]"); }
  function label(n) { return "No. " + String(n).padStart(4, "0"); }
  function api(path, body) {
    var opts = body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {};
    return fetch(server + path, opts).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { j.httpStatus = r.status; return j; }); });
  }
  function nameOk(s) {
    s = String(s || "").replace(/\s+/g, " ").trim();
    var letters = s.replace(/[^A-Za-z]/g, "").length;
    return /^[A-Za-z][A-Za-z' -]*$/.test(s) && letters >= 1 && letters <= 12 && s.length <= 16;
  }

  if (page === "buy") {
    var form = $("[data-oo-form]"), preview = $(".oo-preview"), submit = $("[data-oo-submit]"), err = $("[data-oo-error]");
    var nameText = $("[data-oo-preview-name]"), numberText = $("[data-oo-preview-number]");
    var open = false;
    function metal() { var c = form.querySelector("input[name=metal]:checked"); return c ? c.value : "gold-plated"; }
    function refresh() {
      var m = metal();
      preview.setAttribute("data-metal", m);
      $("[data-oo-price]").textContent = "$" + PRICES[m];
      var n = field(form, "their_name").value.replace(/\s+/g, " ").trim();
      nameText.textContent = n || "Jordan";
    }
    form.addEventListener("input", refresh);
    form.addEventListener("change", refresh);
    main.querySelectorAll("[data-oo-side]").forEach(function (b) {
      b.addEventListener("click", function () {
        var back = b.getAttribute("data-oo-side") === "back";
        $(".oo-front").hidden = back; $(".oo-back").hidden = !back;
        main.querySelectorAll("[data-oo-side]").forEach(function (o) { var on = o === b; o.classList.toggle("is-on", on); o.setAttribute("aria-pressed", on ? "true" : "false"); });
      });
    });
    if (Date.now() < Date.parse("2027-01-27T05:00:00Z")) $("[data-oo-valentine]").hidden = false;
    refresh();
    if (server) api("/one-only/status").then(function (s) {
      if (!s.live) return;
      open = true;
      submit.disabled = false; submit.textContent = "Continue to payment";
      var next = $("[data-oo-next]");
      next.textContent = "The next number is " + label(s.next_number) + ".";
      next.hidden = false;
      numberText.textContent = label(s.next_number);
    }).catch(function () {});
    var MESSAGES = {
      already_used: "This email has already used its One Only. That’s the deal.",
      name: "Their name can be up to 12 letters: A to Z, spaces, an apostrophe or a hyphen.",
      buyer_name: "Your first name can use A to Z, spaces, an apostrophe or a hyphen.",
      email: "Please check your email address.",
      amount_mismatch: "The price changed. Please reload the page and try again.",
      not_open: "One Only isn’t open yet."
    };
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      if (!open) return;
      err.hidden = true;
      var their = field(form, "their_name").value, buyer = field(form, "buyer_first").value.trim();
      var fail = !nameOk(their) ? "name" : buyer && !/^[A-Za-z][A-Za-z' -]{0,23}$/.test(buyer) ? "buyer_name" : !/^\S+@\S+\.\S+$/.test(field(form, "email").value.trim()) ? "email" : "";
      if (fail) { err.textContent = MESSAGES[fail]; err.hidden = false; return; }
      submit.disabled = true; submit.textContent = "Opening secure payment…";
      var m = metal();
      api("/one-only/checkout", {
        email: field(form, "email").value.trim(), their_name: their.replace(/\s+/g, " ").trim(), buyer_first: buyer,
        metal: m, length: field(form, "length").value, registry_opt_in: field(form, "registry_opt_in").checked, expected_amount_cents: PRICES[m] * 100
      }).then(function (r) {
        if (r.url && /^https:\/\/checkout\.stripe\.com\//.test(r.url)) { window.location.href = r.url; return; }
        err.textContent = MESSAGES[r.error] || "Something went wrong. Please try again in a moment.";
        err.hidden = false; submit.disabled = false; submit.textContent = "Continue to payment";
      }).catch(function () {
        err.textContent = "Something went wrong. Please try again in a moment.";
        err.hidden = false; submit.disabled = false; submit.textContent = "Continue to payment";
      });
    });
  }

  if (page === "thanks") {
    var title = $("[data-oo-thanks-title]"), text = $("[data-oo-thanks-text]");
    var id = new URLSearchParams(window.location.search).get("session_id") || "";
    var tries = 0;
    function claim() {
      tries++;
      api("/one-only/claim", { session_id: id }).then(function (r) {
        if (r.status === "registered") {
          title.textContent = "You’re " + r.label + ".";
          text.textContent = "That number is engraved on the back of your heart, and it’s yours alone in the registry.";
        } else if (r.status === "duplicate") {
          title.textContent = "This one’s already used.";
          text.textContent = r.reason === "address"
            ? "We already have a One Only order to this shipping address, so we’ll refund this payment in full before anything is made."
            : "This email already has its One Only, so we’ll refund this payment in full before anything is made.";
        } else if ((r.status === "pending" || r.status === "unavailable") && tries < 6) {
          setTimeout(claim, 3000);
        } else {
          title.textContent = "Thank you. Your order is in.";
          text.textContent = "Your number will be on your order once your payment is confirmed. If you don’t see it within a day, please contact us.";
        }
      }).catch(function () { if (tries < 6) setTimeout(claim, 3000); });
    }
    if (server && /^cs_(live|test)_/.test(id)) claim();
    else { title.textContent = "Thank you."; text.textContent = "If you placed a One Only order, your Stripe receipt is on its way by email."; }
  }

  if (page === "registry") {
    var lookup = $("[data-oo-lookup]"), result = $("[data-oo-result]");
    if (server) api("/one-only/status").then(function (s) {
      $("[data-oo-count]").textContent = s.live ? s.registered + " registered so far." : "The registry opens with the first One Only.";
    }).catch(function () {});
    lookup.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var n = parseInt(field(lookup, "no").value, 10);
      if (!(n >= 1)) { result.textContent = "Enter a number, like 42."; return; }
      api("/one-only/registry?no=" + n).then(function (r) {
        if (!r.live) result.textContent = "The registry isn’t open yet.";
        else if (!r.registered) result.textContent = r.label + " hasn’t been claimed yet.";
        else result.textContent = r.label + " is registered, " + r.month + (r.names ? ": " + r.names + "." : ".");
      }).catch(function () { result.textContent = "We couldn’t reach the registry. Please try again."; });
    });
  }
})();
