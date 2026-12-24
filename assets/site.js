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
      var index = 0;
      var show = function (next) {
        if (!views.length || !image || !stage) return;
        index = (next + views.length) % views.length;
        var view = views[index];
        image.src = view.getAttribute("data-src");
        image.alt = view.getAttribute("data-alt") || "";
        image.width = parseInt(view.getAttribute("data-width") || "0", 10) || image.width;
        image.height = parseInt(view.getAttribute("data-height") || "0", 10) || image.height;
        var ratio = view.getAttribute("data-ratio");
        stage.classList.toggle("ph-photo-portrait", ratio === "portrait");
        stage.classList.toggle("ph-cutout", ratio === "cutout");
        views.forEach(function (btn, i) {
          btn.setAttribute("aria-selected", i === index ? "true" : "false");
        });
      };
      views.forEach(function (btn, i) {
        btn.addEventListener("click", function () { show(i); });
      });
      var prevBtn = gallery.querySelector("[data-gallery-prev]");
      var nextBtn = gallery.querySelector("[data-gallery-next]");
      if (prevBtn) prevBtn.addEventListener("click", function () { show(index - 1); });
      if (nextBtn) nextBtn.addEventListener("click", function () { show(index + 1); });
    }

    // Personalization preview (mock)
    var input = document.querySelector("[data-engrave-input]");
    if (input) {
      var prev = document.querySelector("[data-engrave-preview]");
      var count = document.querySelector("[data-char-count]");
      var max = parseInt(input.getAttribute("maxlength") || "0", 10);
      var update = function () {
        if (prev) prev.textContent = input.value.trim() || "Your engraving";
        if (count && max) count.textContent = input.value.length + " / " + max + " characters ";
      };
      input.addEventListener("input", update); update();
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
