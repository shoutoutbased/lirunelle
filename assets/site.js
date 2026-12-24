/* Draft store behaviour: theme application, countdown, menu, mock controls.
   No network calls, no payments. Checkout is disabled in this draft. */
(function () {
  var themes = window.STORE_THEMES || {};
  var params = new URLSearchParams(location.search);
  var requested = params.get("theme");
  var key = (requested && themes[requested]) ? requested : (window.ACTIVE_THEME || "valentines");
  var t = themes[key] || {};
  window.CURRENT_THEME_KEY = key;

  // 1. Colors
  var root = document.documentElement;
  var c = t.colors || {};
  var map = { bg: "--bg", surface: "--surface", ink: "--ink", muted: "--muted", accent: "--accent",
              accentDark: "--accent-dark", accentSoft: "--accent-soft", gold: "--gold", line: "--line",
              heroFrom: "--hero-from", heroTo: "--hero-to" };
  Object.keys(map).forEach(function (k) { if (c[k]) root.style.setProperty(map[k], c[k]); });
  root.setAttribute("data-theme", key);

  function applyDom() {
  // 2. Text slots: <... data-theme-text="heroTitle">
  document.querySelectorAll("[data-theme-text]").forEach(function (el) {
    var v = t[el.getAttribute("data-theme-text")];
    if (typeof v === "string" && v.length) el.textContent = v;
  });

  // 3. Motif
  var motifs = {
    heart: '<svg viewBox="0 0 200 200" aria-hidden="true"><path d="M100 176S18 124 18 70c0-28 20-48 46-48 16 0 29 8 36 21 7-13 20-21 36-21 26 0 46 20 46 48 0 54-82 106-82 106z" fill="none" stroke="currentColor" stroke-width="2.5"/></svg>',
    bloom: '<svg viewBox="0 0 200 200" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="100" cy="100" r="16"/><ellipse cx="100" cy="52" rx="20" ry="34"/><ellipse cx="100" cy="148" rx="20" ry="34"/><ellipse cx="52" cy="100" rx="34" ry="20"/><ellipse cx="148" cy="100" rx="34" ry="20"/></g></svg>',
    rings: '<svg viewBox="0 0 200 200" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="78" cy="104" r="52"/><circle cx="124" cy="104" r="52"/></g></svg>',
    star:  '<svg viewBox="0 0 200 200" aria-hidden="true"><path d="M100 16l22 60 64 2-50 40 18 62-54-36-54 36 18-62-50-40 64-2z" fill="none" stroke="currentColor" stroke-width="2.5"/></svg>'
  };
  document.querySelectorAll("[data-theme-motif]").forEach(function (el) {
    el.innerHTML = motifs[t.motif] || motifs.heart;
    el.style.color = c.accent || "";
  });

  // 4. Countdown (calendar countdown only; shipping cutoffs are placeholders)
  document.querySelectorAll("[data-countdown]").forEach(function (box) {
    if (!t.occasionDate) { box.hidden = true; return; }
    var target = new Date(t.occasionDate + "T00:00:00-05:00").getTime();
    function tick() {
      var diff = Math.max(0, target - Date.now());
      var d = Math.floor(diff / 86400000), h = Math.floor(diff / 3600000) % 24,
          m = Math.floor(diff / 60000) % 60, s = Math.floor(diff / 1000) % 60;
      var set = function (u, v) { var el = box.querySelector('[data-unit="' + u + '"]'); if (el) el.textContent = String(v).padStart(2, "0"); };
      set("d", d); set("h", h); set("m", m); set("s", s);
    }
    tick(); setInterval(tick, 1000);
  });

  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", applyDom); else applyDom();

  document.addEventListener("DOMContentLoaded", function () {
    // Mobile menu
    var btn = document.querySelector(".menu-btn"), menu = document.querySelector(".mobile-menu");
    if (btn && menu) btn.addEventListener("click", function () {
      var open = menu.classList.toggle("open");
      btn.setAttribute("aria-expanded", open ? "true" : "false");
    });

    // Option chips (mock selection only)
    document.querySelectorAll(".chips").forEach(function (group) {
      group.addEventListener("click", function (e) {
        var chip = e.target.closest(".chip"); if (!chip) return;
        group.querySelectorAll(".chip").forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
        chip.setAttribute("aria-pressed", "true");
      });
    });

    // Product photographs: one view at a time
    var gallery = document.querySelector("[data-gallery]");
    if (gallery) {
      var stage = gallery.querySelector("[data-gallery-stage]");
      var image = gallery.querySelector("[data-gallery-image]");
      var views = Array.prototype.slice.call(gallery.querySelectorAll("[data-gallery-view]"));
      var galleryCount = gallery.querySelector("[data-gallery-count]");
      var index = 0;
      var show = function (next) {
        if (!views.length || !image || !stage) return;
        index = (next + views.length) % views.length;
        var view = views[index];
        var ratio = view.getAttribute("data-ratio");
        image.src = view.getAttribute("data-src");
        image.alt = view.getAttribute("data-alt") || "";
        image.width = parseInt(view.getAttribute("data-width") || "0", 10) || image.width;
        image.height = parseInt(view.getAttribute("data-height") || "0", 10) || image.height;
        stage.classList.toggle("ph-photo-portrait", ratio === "portrait");
        stage.classList.toggle("ph-cutout", ratio === "cutout");
        if (galleryCount) galleryCount.textContent = (index + 1) + " / " + views.length;
      };
      var prevBtn = gallery.querySelector("[data-gallery-prev]");
      var nextBtn = gallery.querySelector("[data-gallery-next]");
      if (prevBtn) prevBtn.addEventListener("click", function () { show(index - 1); });
      if (nextBtn) nextBtn.addEventListener("click", function () { show(index + 1); });
      show(0);
    }

    // Step-by-step personalization
    var stepper = document.querySelector("[data-stepper]");
    if (stepper) {
      var steps = ["metal", "chainStyle", "chainLength", "font", "name", "giftMessage"];
      var labels = {
        metal: { "gold-plated": "Gold plated", "rose-gold-plated": "Rose gold plated", "silver-plated": "Silver plated", "sterling-silver": "925 sterling silver" },
        chainStyle: { cable: "Cable", box: "Box", figaro: "Figaro", paperclip: "Paperclip" },
        chainLength: { "14": "14 inches", "16": "16 inches", "18": "18 inches", "20": "20 inches", "22": "22 inches", "24": "24 inches" }
      };
      var titles = { metal: "Metal", chainStyle: "Chain style", chainLength: "Chain length", font: "Font", name: "Name", giftMessage: "Gift message" };
      var fontNames = { pinyon: "Pinyon Script", bodoni: "Bodoni", jost: "Jost" };
      var current = "metal";
      var finished = false;
      var valueOf = function (key) {
        var el = stepper.querySelector('[data-option="' + key + '"]');
        return el ? String(el.value || "").trim() : "";
      };
      var setValue = function (key, value) {
        var el = stepper.querySelector('[data-option="' + key + '"]');
        if (el) el.value = value;
      };
      var displayOf = function (key) {
        var value = valueOf(key);
        if (!value) return "";
        if (key === "font") return fontNames[value] || value;
        if (key === "chainLength") return value + " inches";
        if (labels[key]) return labels[key][value] || value;
        return value;
      };
      var render = function () {
        steps.forEach(function (key) {
          var panel = stepper.querySelector('[data-step="' + key + '"]');
          if (panel) panel.hidden = finished || key !== current;
        });
        var summary = stepper.querySelector("[data-choice-summary]");
        var rows = [];
        steps.forEach(function (key) {
          if (!finished && key === current) return;
          var shown = displayOf(key);
          if (key === "giftMessage") {
            if (!finished && steps.indexOf(current) < steps.indexOf("giftMessage")) return;
            if (!finished && current === "giftMessage") return;
          } else if (!shown) return;
          rows.push('<li><span>' + titles[key] + '</span><b>' + (shown || "None") + '</b><button type="button" data-change-step="' + key + '">Change</button></li>');
        });
        summary.innerHTML = rows.join("");
        summary.hidden = !rows.length;
        var buy = document.querySelector("[data-buy-row]");
        if (buy) buy.hidden = !finished;
        stepper.querySelectorAll("[data-choice]").forEach(function (btn) {
          var key = btn.getAttribute("data-choice");
          btn.setAttribute("aria-pressed", valueOf(key) === btn.getAttribute("data-value") ? "true" : "false");
        });
        syncPreview();
      };
      var syncPreview = function () {
        var viewer = document.querySelector("[data-necklace-viewer]");
        if (!viewer) return;
        var detail = {
          metal: valueOf("metal") || "gold-plated",
          chainStyle: valueOf("chainStyle") || "cable",
          chainLength: valueOf("chainLength") || "18",
          font: valueOf("font") || "pinyon",
          name: valueOf("name")
        };
        viewer.setAttribute("data-metal", detail.metal);
        viewer.setAttribute("data-chain", detail.chainStyle);
        viewer.setAttribute("data-length", detail.chainLength);
        viewer.setAttribute("data-font", detail.font);
        viewer.setAttribute("data-typed-name", detail.name);
        if (window.LirunelleNecklace) window.LirunelleNecklace.update(detail);
        else viewer.dispatchEvent(new Event("necklace:update"));
      };
      var goNext = function (key) {
        var idx = steps.indexOf(key);
        current = steps[Math.min(steps.length - 1, idx + 1)];
        render();
      };
      stepper.addEventListener("click", function (e) {
        var choice = e.target.closest("[data-choice]");
        if (choice) {
          setValue(choice.getAttribute("data-choice"), choice.getAttribute("data-value"));
          goNext(choice.getAttribute("data-choice"));
          return;
        }
        var change = e.target.closest("[data-change-step]");
        if (change) {
          finished = false;
          current = change.getAttribute("data-change-step");
          render();
          return;
        }
        var cont = e.target.closest("[data-step-continue]");
        if (cont) {
          var key = cont.getAttribute("data-step-continue");
          if (key === "name" && !valueOf("name")) {
            var nameInput = stepper.querySelector("[data-engrave-input]");
            if (nameInput) nameInput.focus();
            return;
          }
          if (key === "giftMessage") {
            finished = true;
            render();
            return;
          }
          goNext(key);
        }
      });
      var input = stepper.querySelector("[data-engrave-input]");
      if (input) {
        var count = stepper.querySelector("[data-char-count]");
        var max = parseInt(input.getAttribute("maxlength") || "0", 10);
        input.addEventListener("input", function () {
          if (max && input.value.length > max) input.value = input.value.slice(0, max);
          if (count && max) count.textContent = input.value.length + " / " + max + " characters";
          syncPreview();
        });
      }
      render();
    }

    // Draft-only theme preview switcher
    var sel = document.querySelector("[data-theme-preview]");
    if (sel) {
      Object.keys(themes).forEach(function (k) {
        var o = document.createElement("option"); o.value = k; o.textContent = themes[k].label; sel.appendChild(o);
      });
      sel.value = key;
      sel.addEventListener("change", function () {
        var p = new URLSearchParams(location.search); p.set("theme", sel.value);
        location.search = p.toString();
      });
    }

    // Draft forms never submit anywhere
    document.querySelectorAll("form[data-draft-form]").forEach(function (f) {
      f.addEventListener("submit", function (e) {
        e.preventDefault();
        var n = f.querySelector("[data-form-note]"); if (n) n.hidden = false;
      });
    });
  });
})();
