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

    // Style picker covers
    /* Styled product examples based on Jeweliful catalog references and the
       current product models. Original covers are retained for the builder. */
    var styleCatalog = [
      { id: "name-necklace", name: "Name necklace", cover: "assets/covers/name-necklace.webp", photo: "assets/styled/name-necklace.jpg", shape: "names", type: "necklaces" },
      { id: "name-birthstone", name: "Name with birthstone", cover: "assets/covers/name-birthstone.webp", photo: "assets/styled/name-birthstone.jpg", shape: "names", type: "necklaces" },
      { id: "hebrew-name", name: "Hebrew name", cover: "assets/styled/hebrew-name.jpg", photo: "assets/styled/hebrew-name.jpg", shape: "names", type: "necklaces" },
      { id: "heart", name: "Heart", cover: "assets/covers/heart.webp", photo: "assets/styled/heart.jpg", shape: "hearts", type: "necklaces" },
      { id: "heart-pendant", name: "Heart pendant", cover: "assets/covers/heart-pendant.webp", photo: "assets/styled/heart-pendant.jpg", shape: "hearts", type: "necklaces" },
      { id: "heart-keychain", name: "Heart keychain", cover: "assets/covers/heart-keychain.webp", photo: "assets/styled/heart-keychain.jpg", shape: "hearts", type: "keychains" },
      { id: "two-initial-disc", name: "Intertwined initials disc necklace", cover: "assets/covers/two-initial-disc.webp", photo: "assets/styled/two-initial-disc.jpg", shape: "circles", type: "necklaces" },
      { id: "disc", name: "Disc", cover: "assets/covers/disc.webp", photo: "assets/styled/disc.jpg", shape: "circles", type: "necklaces" },
      { id: "coin-pendant", name: "Coin pendant", cover: "assets/covers/coin-pendant.webp", photo: "assets/styled/coin-pendant.jpg", shape: "circles", type: "necklaces" },
      { id: "coin-keychain", name: "Coin keychain", cover: "assets/covers/coin-keychain.webp", photo: "assets/styled/coin-keychain.jpg", shape: "circles", type: "keychains" },
      { id: "square", name: "Square", cover: "assets/covers/square.webp", photo: "assets/styled/square.jpg", shape: "squares", type: "necklaces" },
      { id: "rectangle-pendant", name: "Rectangle pendant", cover: "assets/covers/rectangle-pendant.webp", photo: "assets/styled/rectangle-pendant.jpg", shape: "squares", type: "necklaces" },
      { id: "rectangle-keychain", name: "Rectangle keychain", cover: "assets/covers/rectangle-keychain.webp", photo: "assets/styled/rectangle-keychain.jpg", shape: "squares", type: "keychains" },
      { id: "horizontal-bar", name: "Horizontal bar", cover: "assets/covers/horizontal-bar.webp", photo: "assets/styled/horizontal-bar.jpg", shape: "bars", type: "necklaces" },
      { id: "birthstone-bar", name: "Bar with birthstone", cover: "assets/covers/birthstone-bar.webp", photo: "assets/styled/birthstone-bar.jpg", shape: "bars", type: "necklaces" },
      { id: "vertical-bar", name: "Vertical bar", cover: "assets/covers/vertical-bar.webp", photo: "assets/styled/vertical-bar.jpg", shape: "bars", type: "necklaces" },
      { id: "vertical-bar-pendant", name: "Vertical bar pendant", cover: "assets/covers/vertical-bar-pendant.webp", photo: "assets/styled/vertical-bar-pendant.jpg", shape: "bars", type: "necklaces" },
      { id: "vertical-bar-keychain", name: "Vertical bar keychain", cover: "assets/covers/vertical-bar-keychain.webp", photo: "assets/styled/vertical-bar-keychain.jpg", shape: "bars", type: "keychains" }
    ];
    /* Ready-to-ship collection. */
    var mynsuOn = !!(window.PRICING && window.PRICING.mynsuOn && window.PRICING.mynsuOn());
    if (mynsuOn) Object.keys(window.PRICING.mynsu.pieces).forEach(function (id) {
      styleCatalog.push({ id: id, name: window.PRICING.mynsu.pieces[id].name, cover: "assets/covers/" + id + ".webp", photo: "assets/styled/" + id + ".jpg", shape: "moissanite", type: "necklaces", gem: true });
    });
    var query = new URLSearchParams(location.search);
    var sectionWanted = query.get("for");
    /* One grid, grouped by shape, with a simple filter: necklaces, keychains
       and each shape. */
    var FILTERS = [["", "All"], ["necklaces", "Necklaces"], ["keychains", "Keychains"], ["hearts", "Hearts"], ["circles", "Circles"], ["squares", "Squares"], ["bars", "Bars"]];
    if (mynsuOn) FILTERS.splice(3, 0, ["moissanite", "Moissanite"]);
    var showWanted = query.get("show") || "";
    if (!FILTERS.some(function (f) { return f[0] === showWanted; })) showWanted = "";
    // Moissanite has a single shared collection, not separate gender cards.
    // Normalize old combined URLs in place; retain campaign/query parameters.
    var gemOnly = mynsuOn && showWanted === "moissanite";
    if (gemOnly) {
      sectionWanted = null;
      if (query.has("for") && document.querySelector("[data-style-filter]")) {
        query.delete("for");
        try { history.replaceState(history.state, "", location.pathname + "?" + query.toString() + location.hash); } catch (_) {}
      }
    }
    var catalog = window.LirunelleCatalog;
    document.querySelectorAll("[data-collection-delivery]").forEach(function (note) {
      var M = (window.PRICING || {}).mynsu || {}, vd = M.valentine || {}, now = Date.now();
      var mixed = mynsuOn && sectionWanted !== "men" && (!showWanted || showWanted === "necklaces");
      var stoneNote = " Lab-created moissanite, not diamond; excluded from promotions.";
      note.textContent = gemOnly ? M.shipping + stoneNote :
        "Made-to-order personalized jewelry: see the estimated delivery date on each product." +
        (vd.end && now < Date.parse(vd.end) ? " For personalized jewelry only: " + (now < Date.parse(vd.until) ? vd.before : vd.after) : "") +
        (mixed ? " Ready-to-ship moissanite has separate delivery estimates." + stoneNote : "");
      note.hidden = false;
    });
    var priceText = function (style) {
      var P = window.PRICING;
      if (!P || !P.fromPrice) return "";
      var amount = P.fromPrice(style.id), sale = window.LirunelleSale;
      if (style.gem) return sale ? sale.priceLabel(amount, !!P.mynsu.pieces[style.id].carats, false, style.id) : (P.mynsu.pieces[style.id].carats ? "From $" : "$") + amount;
      return sale && P.stylePrices && P.stylePrices[style.id] ? sale.priceLabel(amount, true, false, style.id) : "From $" + amount;
    };
    document.querySelectorAll("[data-style-filter]").forEach(function (bar) {
      bar.innerHTML = FILTERS.map(function (f) {
        var q = new URLSearchParams();
        if (f[0] !== "moissanite" && (sectionWanted === "men" || sectionWanted === "women")) q.set("for", sectionWanted);
        if (f[0]) q.set("show", f[0]);
        var href = "collection.html" + (q.toString() ? "?" + q.toString() : "");
        return '<a href="' + href + '"' + (f[0] === showWanted ? ' aria-current="page"' : "") + ">" + f[1] + "</a>";
      }).join("") + '<a href="upload.html">Custom</a>';
    });
    document.querySelectorAll("[data-style-grid]").forEach(function (grid) {
      var section = grid.getAttribute("data-style-grid");
      var page = section === "men" ? "product-engraved-men.html" : "product-engraved.html";
      var demo = section === "men" ? "Marcus" : "Claire";
      grid.innerHTML = styleCatalog.filter(function (style) {
        if (style.gem && section === "men") return false;
        return !showWanted || style.type === showWanted || style.shape === showWanted;
      }).map(function (style) {
        var useMen = section === "men";
        /* cards use the 600px copy of each styled photo, for speed on phones */
        var chosenPhoto = style.id === "two-initial-disc" ? style.photo : useMen ? "assets/styled/men/" + style.id + ".jpg" : style.photo;
        var src = chosenPhoto ? chosenPhoto.replace("assets/styled/", "assets/styled/sm/") : style.cover;
        var cls = (chosenPhoto ? "style-card is-photo" : "style-card") + (style.gem ? " catalog-gem" : "");
        var canonical = ((window.PRICING || {}).styleNames || {})[style.id] || style.name;
        var displayName = catalog ? catalog.name(style.id, style.name) : style.name;
        var badge = catalog && catalog.featured(style.id) ? '<span class="pick-badge" aria-label="Featured editorial pick">Featured</span>' : "";
        var href = style.gem ? "index.html?piece=" + style.id + "#create" : page + "?style=" + style.id;
        var alt = canonical + (style.gem ? (style.id === "mynsu-romantic-token" ? ", 2 ct equivalent example" : ", lab-created moissanite") :
          (chosenPhoto ? (style.id === "two-initial-disc" ? ", supplier reference render with example initials" : ", shown with an example name") : ""));
        // The card is deliberately just the photo, branded title and live price.
        // Material, source specifications and delivery remain on the product review.
        return '<a class="' + cls + '" href="' + href + '" data-fulfillment-style="' + style.id + '" data-fulfillment-name="' + canonical + '">' +
          badge + '<span class="catalog-photo"><img src="' + src + '" width="800" height="800" loading="lazy" alt="' + alt + '">' +
          (style.id === "mynsu-romantic-token" ? '<span class="catalog-photo-note">2 ct shown</span>' : "") +
          '</span><div class="card-body"><h3>' + displayName + '</h3><p class="price">' + priceText(style) + "</p></div></a>";
      }).join("");
    });
    {
      /* One grid at a time: gendered personalized examples, or shared gems. */
      var sectionShown = sectionWanted === "men" ? "men" : "women";
      document.querySelectorAll("[data-style-section]").forEach(function (section) {
        section.hidden = section.getAttribute("data-style-section") !== sectionShown;
        if (gemOnly && !section.hidden) {
          var label = section.querySelector(".eyebrow");
          if (label) label.textContent = "Ready-to-ship moissanite";
        }
      });
      document.querySelectorAll("[data-section-link]").forEach(function (link) {
        if (link.getAttribute("data-section-link") === sectionWanted) link.setAttribute("aria-current", "page");
      });
    }

    // Picture upload: a drop area with a preview, in place of the plain file button
    var uploadInput = document.querySelector("[data-upload-input]");
    var dropzone = document.querySelector("[data-dropzone]");
    if (uploadInput && dropzone) {
      var emptyBox = dropzone.querySelector("[data-dropzone-empty]");
      var fileBox = dropzone.querySelector("[data-dropzone-file]");
      var preview = dropzone.querySelector("[data-upload-preview]");
      var nameEl = dropzone.querySelector("[data-upload-name]");
      var sizeEl = dropzone.querySelector("[data-upload-size]");
      var errorEl = document.querySelector("[data-upload-error]");
      var submitBtn = document.querySelector("[data-upload-submit]");
      var maxBytes = 10 * 1024 * 1024;
      var lastUrl = "";
      var showError = function (msg) {
        if (!errorEl) return;
        errorEl.textContent = msg || "";
        errorEl.hidden = !msg;
      };
      var prettySize = function (n) {
        return n >= 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB";
      };
      var clearFile = function () {
        if (lastUrl) URL.revokeObjectURL(lastUrl);
        lastUrl = "";
        uploadInput.value = "";
        if (preview) preview.removeAttribute("src");
        fileBox.hidden = true;
        emptyBox.hidden = false;
        dropzone.classList.remove("has-file");
        if (submitBtn) submitBtn.disabled = true;
      };
      var useFile = function (file) {
        showError("");
        if (!file) { clearFile(); return; }
        if (!/^image\//.test(file.type) && !/\.(png|jpe?g|webp|heic|svg)$/i.test(file.name)) {
          clearFile();
          showError("That file is not a picture. Choose a PNG, JPG, WEBP, HEIC or SVG file.");
          return;
        }
        if (file.size > maxBytes) {
          clearFile();
          showError("That picture is " + prettySize(file.size) + ". Choose one up to 10 MB.");
          return;
        }
        if (lastUrl) URL.revokeObjectURL(lastUrl);
        lastUrl = URL.createObjectURL(file);
        if (preview) preview.src = lastUrl;
        if (nameEl) nameEl.textContent = file.name;
        if (sizeEl) sizeEl.textContent = prettySize(file.size);
        emptyBox.hidden = true;
        fileBox.hidden = false;
        dropzone.classList.add("has-file");
        if (submitBtn) submitBtn.disabled = false;
        try { localStorage.setItem("lirunelle_upload_name", file.name); } catch (err) {}
      };
      uploadInput.addEventListener("change", function () {
        useFile(uploadInput.files && uploadInput.files[0]);
      });
      ["dragenter", "dragover"].forEach(function (ev) {
        dropzone.addEventListener(ev, function (e) { e.preventDefault(); dropzone.classList.add("is-over"); });
      });
      ["dragleave", "dragend", "drop"].forEach(function (ev) {
        dropzone.addEventListener(ev, function () { dropzone.classList.remove("is-over"); });
      });
      dropzone.addEventListener("drop", function (e) {
        e.preventDefault();
        var file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (!file) return;
        try {
          var dt = new DataTransfer();
          dt.items.add(file);
          uploadInput.files = dt.files;
        } catch (err) {}
        useFile(file);
      });
      var removeBtn = dropzone.querySelector("[data-upload-remove]");
      if (removeBtn) removeBtn.addEventListener("click", function () { clearFile(); showError(""); });
    }

    // Style chosen on the picker
    var isPriced = function (style) {
      var list = (window.PRICING && window.PRICING.pricedStyles) || ["horizontal-bar"];
      return list.indexOf(style) >= 0;
    };
    var styleNames = {
      "hebrew-name": "Hebrew name necklace",
      "name-necklace": "Name necklace",
      "name-birthstone": "Name necklace with birthstone",
      "horizontal-bar": "Horizontal bar",
      "birthstone-bar": "Horizontal bar with birthstone",
      "vertical-bar": "Vertical bar",
      "disc": "Disc",
      "two-initial-disc": "Intertwined initials disc necklace",
      "square": "Square",
      "heart": "Heart",
      "heart-pendant": "Heart pendant",
      "coin-pendant": "Coin pendant",
      "rectangle-pendant": "Rectangle pendant",
      "vertical-bar-pendant": "Vertical bar pendant",
      "heart-keychain": "Heart keychain",
      "coin-keychain": "Coin keychain",
      "rectangle-keychain": "Rectangle keychain",
      "vertical-bar-keychain": "Vertical bar keychain"
    };
    var requestedStyle = new URLSearchParams(location.search).get("style");
    if (requestedStyle && styleNames[requestedStyle]) {
      document.body.setAttribute("data-style", requestedStyle);
      var title = document.querySelector("[data-style-title]");
      var canonicalName = ((window.PRICING || {}).styleNames || {})[requestedStyle] || styleNames[requestedStyle], brandedName = catalog ? catalog.name(requestedStyle, canonicalName) : canonicalName;
      if (title) { title.textContent = brandedName; title.setAttribute("data-fulfillment-name", canonicalName); }
      /* Keep the descriptive canonical product name in shared links and search. */
      document.title = (brandedName !== canonicalName ? brandedName + " · " : "") + canonicalName + ", engraved to order · Lirunelle";
      var styleDescs = {
        "name-birthstone": "Your name cut from the metal with a ring at each end, and a 6 mm birthstone crystal set in the chain beside it. On a cable chain.",
        "name-necklace": "Your name cut from the metal in a flowing script, with a ring at each end. About 9 to 14 mm tall; the width follows the name, up to about 40 mm.",
        "hebrew-name": "Your name in Hebrew letters, cut from the metal and hung from one loop at the centre. About 10 mm tall; the width follows the name.",
        "horizontal-bar": "A horizontal bar, engraved with a name, hung from two small rings on a fine chain.",
        "birthstone-bar": "A horizontal bar about 38 by 6 mm, engraved with a name, with a small birthstone crystal near one end.",
        "vertical-bar": "A vertical bar about 35 by 6.5 mm, engraved with a name down its length.",
        "disc": "A round disc, 16 mm across, engraved with a name.",
        "two-initial-disc": "Two overlapping serif initials engraved on a round disc. Approx. 18 mm wide, 1 mm thick, with a cable chain. Launch price; standard promotions excluded. Any eligible couples package is shown in the cart.",
        "square": "A square, 15 by 15 mm, engraved with a name.",
        "heart": "A heart about 17 by 15 mm, engraved with a name and held by a small ring at each side.",
        "heart-pendant": "A heart pendant engraved with a name, hung from a single ring.",
        "coin-pendant": "A round coin pendant engraved with a name, hung from a single ring.",
        "rectangle-pendant": "A rectangle pendant engraved with a name, hung from a single ring.",
        "vertical-bar-pendant": "A vertical bar pendant engraved with a name, hung from a single ring.",
        "heart-keychain": "A heart keychain engraved with a name, on a key ring.",
        "coin-keychain": "A round coin keychain engraved with a name, on a key ring.",
        "rectangle-keychain": "A rectangle keychain engraved with a name, on a key ring.",
        "vertical-bar-keychain": "A vertical bar keychain engraved with a name, on a key ring."
      };
      var desc = document.querySelector("[data-style-desc]");
      if (desc && styleDescs[requestedStyle]) desc.textContent = styleDescs[requestedStyle];
      var viewer = document.querySelector("[data-necklace-viewer]");
      if (viewer) viewer.setAttribute("data-style", requestedStyle);
      var styleInput = document.querySelector('[data-option="style"]');
      if (styleInput) styleInput.value = requestedStyle;
      var photos = document.querySelector("[data-bar-photos]");
      if (photos) photos.hidden = requestedStyle !== "horizontal-bar";
      if (photos && requestedStyle === "two-initial-disc") {
        photos.hidden = false; photos.innerHTML = '<summary>Supplier reference render</summary><img data-initials-reference src="assets/styled/two-initial-disc.jpg" width="900" height="900" loading="lazy" alt="Supplier render of a gold disc with overlapping AJ initials"><p class="small muted">Catalog example only. Your own initials are shown in the 3D preview.</p>';
      }
      var priced = isPriced(requestedStyle);
      var price = document.querySelector("[data-bar-price]");
      var note = document.querySelector("[data-price-note]");
      if (price) price.hidden = !priced;
      if (note) note.hidden = priced;
    }

    // Step-by-step personalization
    var stepper = document.querySelector("[data-stepper]");
    if (stepper) {
      var piece = document.body.getAttribute("data-style") || "horizontal-bar";
      var steps = ["name", "font", "metal", "chainStyle", "chainLength", "giftMessage"];
      if (piece === "birthstone-bar") steps = ["name", "font", "metal", "birthMonth", "chainStyle", "chainLength", "giftMessage"];
      /* Jeweliful makes this one on a cable chain only */
      if (piece === "name-birthstone") {
        steps = ["name", "font", "metal", "birthMonth", "chainLength", "giftMessage"];
        var cs = document.querySelector('[data-option="chainStyle"]');
        if (cs) cs.value = "cable";
      }
      if (piece === "two-initial-disc") {
        steps = ["name", "metal", "chainLength", "giftMessage"];
        var fixedChain = stepper.querySelector('[data-option="chainStyle"]'), fixedFont = stepper.querySelector('[data-option="font"]');
        if (fixedChain) fixedChain.value = "cable"; if (fixedFont) fixedFont.value = "font-7";
        var initialsPanel = stepper.querySelector('[data-step="name"]');
        initialsPanel.querySelector(".choice-title").textContent = "Your initials";
        initialsPanel.querySelector(".name-field").innerHTML = '<label for="first-initial">First initial</label><input id="first-initial" maxlength="1" type="text" autocomplete="off" autocapitalize="characters" placeholder="A"><label for="second-initial">Second initial</label><input id="second-initial" maxlength="1" type="text" autocomplete="off" autocapitalize="characters" placeholder="J"><p class="char-count">One English letter in each field. Fixed overlapping serif lettering.</p>';
      }
      if (piece.indexOf("keychain") >= 0) steps = ["name", "font", "metal", "giftMessage"];
      if (piece === "name-necklace") {
        var nn = stepper.querySelector("[data-engrave-input]");
        if (nn) nn.setAttribute("maxlength", "11");
        var nameLabel = stepper.querySelector('label[for="engrave"]');
        if (nameLabel) nameLabel.textContent = "Your name, up to 11 characters";
        var nameCount = stepper.querySelector("[data-char-count]");
        if (nameCount && nn) nameCount.textContent = nn.value.length + " / 11 characters";
      }
      /* figaro and paperclip cost more at Jeweliful, so they show their extra */
      if (window.PRICING && window.PRICING.chainExtra) {
        stepper.querySelectorAll('[data-choice="chainStyle"]').forEach(function (b) {
          var x = window.PRICING.chainExtra[b.getAttribute("data-value")];
          if (x && !b.querySelector(".choice-extra")) { var sp = document.createElement("span"); sp.className = "choice-extra"; sp.textContent = " +$" + x; b.appendChild(sp); }
        });
      }
      /* keychains are made plated only, so no sterling choice */
      if (window.PRICING && window.PRICING.hasSterling && !window.PRICING.hasSterling(piece)) {
        stepper.querySelectorAll('[data-choice="metal"][data-value="sterling-silver"]').forEach(function (b) { b.remove(); });
      }
      /* Hebrew names use Jeweliful's Hebrew lettering, so there is no font step */
      if (piece === "hebrew-name") {
        steps = ["name", "metal", "chainStyle", "chainLength", "giftMessage"];
        var hf = document.querySelector('[data-option="font"]');
        if (hf) hf.value = "font-1";
        var hl = document.querySelector('label[for="engrave"]');
        if (hl) hl.textContent = "Type the name in English or Hebrew. Review the Hebrew spelling (up to 10 letters, spaces do not count).";
      }
      var hebrewPiece = piece === "hebrew-name";
      var labels = {
        metal: { "gold-plated": "Gold plated", "rose-gold-plated": "Rose gold plated", "silver-plated": "Silver plated", "sterling-silver": "925 sterling silver" },
        chainStyle: { cable: "Cable", box: "Box", figaro: "Figaro", paperclip: "Paperclip" },
        chainLength: { "14": "14 inches", "16": "16 inches", "18": "18 inches", "20": "20 inches", "22": "22 inches", "24": "24 inches" },
        birthMonth: { "1": "January", "2": "February", "3": "March", "4": "April", "5": "May", "6": "June", "7": "July", "8": "August", "9": "September", "10": "October", "11": "November", "12": "December" }
      };
      var titles = { metal: "Metal", birthMonth: "Birth month", chainStyle: "Chain style", chainLength: "Chain length", font: "Font", name: "Name", giftMessage: "Gift message" }; if (piece === "two-initial-disc") titles.name = "Initials";
      /* only the fonts Jeweliful offers for this exact piece */
      var fontNumbers = window.PRICING && window.PRICING.fontsFor ? window.PRICING.fontsFor(piece) : [];
      var fontBox = stepper.querySelector("[data-font-choices]");
      /* no confirmed fonts: names are paused, so say so before any steps */
      if (!fontNumbers.length && piece !== "hebrew-name") {
        var pausedNote = document.createElement("p");
        pausedNote.className = "choice-note";
        pausedNote.innerHTML = 'Names on this piece are paused while we confirm which fonts it can be engraved in. You can still <a href="upload.html">send a picture to engrave</a>.';
        stepper.hidden = true;
        stepper.parentNode.insertBefore(pausedNote, stepper);
      }
      var demoName = document.body.getAttribute("data-demo-name") || "Claire";
      if (fontBox && !fontBox.children.length) {
        fontNumbers.forEach(function (n) {
          var fontBtn = document.createElement("button");
          fontBtn.type = "button";
          fontBtn.className = "choice-option font-option";
          fontBtn.setAttribute("data-choice", "font");
          fontBtn.setAttribute("data-value", "font-" + n);
          fontBtn.setAttribute("aria-pressed", "false");
          fontBtn.innerHTML = '<small>Font ' + n + '</small><span class="font-preview" style="font-family:\'Jeweliful ' + n + '\', sans-serif">' + demoName + "</span>";
          fontBox.appendChild(fontBtn);
        });
      }
      var current = "name";
      var finished = false, resumeReview = false;
      // Choices stay on their question until the shopper explicitly continues.
      steps.forEach(function (key, idx) {
        var panel = stepper.querySelector('[data-step="' + key + '"]');
        if (!panel) return;
        var next = panel.querySelector("[data-step-continue]");
        if (!next) {
          next = document.createElement("button");
          next.type = "button"; next.className = "btn btn-primary";
          next.setAttribute("data-step-continue", key); panel.appendChild(next);
        }
        next.textContent = key === "giftMessage" ? "Review" : "Next";
        if (idx > 0) {
          var back = document.createElement("button");
          back.type = "button"; back.className = "btn";
          back.setAttribute("data-step-back", key); back.textContent = "Back";
          panel.insertBefore(back, next);
          panel.insertBefore(document.createTextNode(" "), next);
        }
      });
      var valueOf = function (key) {
        var el = stepper.querySelector('[data-option="' + key + '"]');
        return el ? (hebrewPiece && key === "name" ? String(el.value || "") : String(el.value || "").trim()) : "";
      };
      var setValue = function (key, value) {
        var el = stepper.querySelector('[data-option="' + key + '"]');
        if (el) el.value = value;
      };
      var validStep = function (key) {
        if (key === "giftMessage") return true;
        var value = valueOf(key);
        if (!value) return false;
        if (key === "name" && hebrewPiece) return !!(window.LirunelleHebrew && window.LirunelleHebrew.valid(value));
        if (key === "name") return piece !== "two-initial-disc" || (/^[A-Z]$/.test(valueOf("firstInitial")) && /^[A-Z]$/.test(valueOf("secondInitial")));
        var panel = stepper.querySelector('[data-step="' + key + '"]');
        return !!panel && Array.prototype.some.call(panel.querySelectorAll("[data-choice]"), function (btn) {
          return btn.getAttribute("data-value") === value && !btn.disabled;
        });
      };
      // Optional shortcut for the two standard cable name necklaces. Nothing is
      // selected until the shopper explicitly reviews this visible configuration.
      // Existing choices and gift text are never reset when returning to Name.
      var quickPanel, quickButton, quickOptions, quickPrice;
      var quickDefaults = { metal: "gold-plated", chainStyle: "cable", chainLength: "18", font: hebrewPiece ? "font-1" : "font-2" };
      function quickConfig() {
        if (piece !== "name-necklace" && !hebrewPiece || !isPriced(piece)) return null;
        var selected = {};
        for (var key in quickDefaults) {
          selected[key] = valueOf(key) || quickDefaults[key];
          if (key === "font" && hebrewPiece) {
            if (selected[key] !== "font-1") return null;
            continue;
          }
          var panel = stepper.querySelector('[data-step="' + key + '"]');
          if (!panel || !Array.prototype.some.call(panel.querySelectorAll("[data-choice]"), function (btn) {
            return btn.getAttribute("data-value") === selected[key] && !btn.disabled;
          })) return null;
        }
        // The shortcut is deliberately limited to cable chains. Don't replace an
        // already-chosen premium chain; the full path continues to support it.
        if (selected.chainStyle !== "cable") return null;
        return selected;
      }
      function renderQuick() {
        if (!quickPanel) return;
        var config = quickConfig(), pp = window.PRICING, sale = window.LirunelleSale;
        quickPanel.hidden = current !== "name" || finished || !config;
        if (!config) return;
        var metalText = config.metal === "sterling-silver" ? "925 sterling silver" : labels.metal[config.metal] + " brass";
        quickOptions.textContent = metalText + " · " + labels.chainLength[config.chainLength] + " cable · " + (hebrewPiece ? "Hebrew lettering" : "Font " + config.font.slice(5)) + " · " + (valueOf("giftMessage") ? "Gift message included" : "No gift message");
        var amount = pp && pp.priceFor(piece, config.metal, config.chainStyle);
        quickPrice.innerHTML = sale && Number.isFinite(amount) && amount > 0 ? sale.priceLabel(amount, false, false, piece, config.metal, config.chainStyle) : "Checking price…";
        quickButton.disabled = !validStep("name") || !pp || !pp.saleVerified || !Number.isFinite(amount) || amount <= 0;
      }
      if (quickConfig()) {
        var namePanel = stepper.querySelector('[data-step="name"]'), fullNext = namePanel.querySelector("[data-step-continue]");
        quickPanel = document.createElement("div");
        quickPanel.className = "quick-personalize";
        quickPanel.innerHTML = '<p class="quick-personalize-title">Quick personalize</p><p data-quick-options></p><p class="quick-personalize-price" data-quick-price aria-live="polite"></p><button class="btn btn-primary" type="button" data-quick-review disabled>Review my design</button><p class="quick-personalize-note">Check your exact name, preview and options before adding to cart.</p>';
        quickOptions = quickPanel.querySelector("[data-quick-options]");
        quickPrice = quickPanel.querySelector("[data-quick-price]");
        quickButton = quickPanel.querySelector("[data-quick-review]");
        namePanel.insertBefore(quickPanel, fullNext);
        fullNext.textContent = "Customize every detail";
        fullNext.classList.remove("btn-primary");
        fullNext.classList.add("quick-full-path");
        stepper.classList.add("has-quick-personalize");
        window.addEventListener("lirunelle:pricing-verified", renderQuick);
      }
      var updateNext = function () {
        var panel = stepper.querySelector('[data-step="' + current + '"]');
        var next = panel && panel.querySelector("[data-step-continue]");
        if (next) next.disabled = !validStep(current);
        renderQuick();
      };
      function escapeText(value) { return String(value).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;"); }
      var displayOf = function (key) {
        var value = valueOf(key);
        if (!value) return "";
        if (key === "name" && piece === "two-initial-disc") return valueOf("firstInitial") + " · " + valueOf("secondInitial");
        if (key === "font") return "Font " + String(value).replace("font-", "");
        if (key === "birthMonth") return labels.birthMonth[value] || value;
        if (key === "chainLength") return value + " inches";
        if (labels[key]) return labels[key][value] || value;
        return value;
      };
      var render = function () {
        steps.forEach(function (key, idx) {
          var panel = stepper.querySelector('[data-step="' + key + '"]');
          if (!panel) return;
          panel.hidden = finished || key !== current;
          var kicker = panel.querySelector(".choice-kicker");
          if (kicker) kicker.textContent = "Step " + (idx + 1) + " of " + steps.length;
        });
        if (quickPanel) {
          var nameNext = stepper.querySelector('[data-step-continue="name"]');
          if (nameNext) nameNext.textContent = resumeReview ? "Review changes" : "Customize every detail";
        }
        var done = finished ? steps.length : Math.max(0, steps.indexOf(current)) + 1;
        stepper.style.setProperty("--step-progress", Math.round(done / steps.length * 100) + "%");
        var summary = stepper.querySelector("[data-choice-summary]");
        var rows = [];
        steps.forEach(function (key) {
          if (!finished && key === current) return;
          var shown = displayOf(key);
          if (key === "giftMessage") {
            if (!finished && steps.indexOf(current) < steps.indexOf("giftMessage")) return;
            if (!finished && current === "giftMessage") return;
          } else if (!shown) return;
          rows.push('<li><span>' + titles[key] + '</span><b>' + escapeText(shown || "None") + '</b><button type="button" data-change-step="' + key + '">Change</button></li>');
        });
        summary.innerHTML = rows.join("");
        summary.hidden = !rows.length;
        var buy = document.querySelector("[data-buy-row]");
        var pricedPiece = isPriced(document.body.getAttribute("data-style") || "horizontal-bar");
        if (buy) buy.hidden = !finished || !pricedPiece;
        var delivery = document.querySelector("[data-delivery-estimate]");
        if (delivery) { delivery.hidden = !finished || !pricedPiece; if (!delivery.hidden && window.LirunelleDelivery) window.LirunelleDelivery.render(delivery); }
        var unpriced = document.querySelector("[data-unpriced-note]");
        if (unpriced) unpriced.hidden = !finished || pricedPiece;
        stepper.querySelectorAll("[data-choice]").forEach(function (btn) {
          var key = btn.getAttribute("data-choice");
          btn.setAttribute("aria-pressed", valueOf(key) === btn.getAttribute("data-value") ? "true" : "false");
        });
        updateNext();
        syncPreview();
      };
      var syncPreview = function () {
        /* this piece's own price, for the metal chosen so far */
        var pe = document.querySelector("[data-bar-price]"), PP = window.PRICING;
        if (pe && PP && PP.stylePrices && PP.stylePrices[piece]) {
          var chosen = valueOf("metal");
          var amount = PP.priceFor(piece, chosen || "gold-plated", valueOf("chainStyle"));
          var sale = window.LirunelleSale;
          if (sale) pe.innerHTML = sale.priceLabel(amount, !chosen, !!chosen, piece, chosen || "gold-plated", valueOf("chainStyle"));
          else pe.textContent = (chosen ? "$" : "From $") + amount;
        }
        var viewer = document.querySelector("[data-necklace-viewer]");
        if (!viewer) return;
        if (piece === "two-initial-disc") { var ref = document.querySelector("[data-initials-reference]"), metalRef = {"gold-plated":"gold","rose-gold-plated":"rose","silver-plated":"silver","sterling-silver":"sterling"}[valueOf("metal")] || "gold"; if (ref) { ref.src = "assets/styled/two-initial-disc-" + metalRef + ".jpg"; ref.alt = "Supplier render of the two-initial disc in " + metalRef + " with example AJ initials"; } }
        var detail = {
          metal: valueOf("metal") || "gold-plated",
          chainStyle: valueOf("chainStyle") || "cable",
          chainLength: valueOf("chainLength") || "18",
          font: valueOf("font") || "font-1",
          birthMonth: valueOf("birthMonth") || "",
          name: piece === "two-initial-disc" ? (valueOf("firstInitial") || "A") + (valueOf("secondInitial") || "J") : valueOf("name"),
          style: piece
        };
        viewer.setAttribute("data-metal", detail.metal);
        viewer.setAttribute("data-chain", detail.chainStyle);
        viewer.setAttribute("data-length", detail.chainLength);
        viewer.setAttribute("data-font", detail.font);
        if (detail.birthMonth) viewer.setAttribute("data-month", detail.birthMonth);
        viewer.setAttribute("data-typed-name", detail.name);
        var previewName = detail.name || demoName;
        stepper.querySelectorAll(".font-preview").forEach(function (el) { el.textContent = previewName; });
        if (window.LirunelleNecklace) window.LirunelleNecklace.update(detail);
        else viewer.dispatchEvent(new Event("necklace:update"));
      };
      var goNext = function (key) {
        var idx = steps.indexOf(key);
        if (key !== current || idx < 0 || !validStep(key)) return;
        if (resumeReview || idx >= steps.length - 1) {
          var missing = steps.find(function (step) { return !validStep(step); });
          resumeReview = false;
          if (missing) { current = missing; finished = false; }
          else finished = true;
        } else current = steps[idx + 1];
        render();
      };
      stepper.addEventListener("click", function (e) {
        var quick = e.target.closest("[data-quick-review]");
        if (quick) {
          var config = quickConfig();
          if (quick.disabled || finished || current !== "name" || !config || !validStep("name") || !window.PRICING.saleVerified) return;
          Object.keys(config).forEach(function (key) { setValue(key, config[key]); });
          // Re-use every existing step validation and review, including the exact
          // Hebrew name. The Add to cart handler and server remain unchanged.
          var missing = steps.find(function (key) { return !validStep(key); });
          if (missing) { current = missing; finished = false; }
          else { current = "name"; finished = true; resumeReview = false; }
          render();
          if (finished) {
            var summary = stepper.querySelector("[data-choice-summary]");
            summary.tabIndex = -1; summary.focus();
          }
          return;
        }
        var choice = e.target.closest("[data-choice]");
        if (choice) {
          var key = choice.getAttribute("data-choice");
          if (finished || key !== current || choice.disabled) return;
          setValue(key, choice.getAttribute("data-value"));
          render();
          return;
        }
        var change = e.target.closest("[data-change-step]");
        if (change) {
          var target = change.getAttribute("data-change-step");
          if (steps.indexOf(target) < 0) return;
          resumeReview = finished || resumeReview;
          finished = false;
          current = target;
          render();
          return;
        }
        var back = e.target.closest("[data-step-back]");
        if (back) {
          var previous = steps.indexOf(current) - 1;
          if (!finished && previous >= 0) { resumeReview = false; current = steps[previous]; render(); }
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
          if (!finished && !cont.disabled) goNext(key);
        }
      });
      if (piece === "two-initial-disc") {
        [["first-initial", "firstInitial"], ["second-initial", "secondInitial"]].forEach(function (field) {
          var node = stepper.querySelector("#" + field[0]);
          node.addEventListener("input", function () {
            node.value = /^[A-Za-z]$/.test(node.value) ? node.value.toUpperCase() : "";
            setValue(field[1], node.value); setValue("name", valueOf("firstInitial") + valueOf("secondInitial")); updateNext(); syncPreview();
          });
        });
      }
      var input = stepper.querySelector("[data-engrave-input]");
      function storeEngraveName(hebrew, typed) {
        var chosen = hebrewPiece ? (hebrew || "") : String(typed || "").trim();
        setValue("name", chosen);
      }
      if (input) {
        var count = stepper.querySelector("[data-char-count]");
        if (hebrewPiece) input.removeAttribute("maxlength");
        var max = parseInt(input.getAttribute("maxlength") || "0", 10);
        input.addEventListener("input", function () {
          if (max && input.value.length > max) input.value = input.value.slice(0, max);
          if (count && max) count.textContent = input.value.length + " / " + max + " characters";
          if (!hebrewPiece) setValue("name", input.value.trim());
          updateNext(); syncPreview();
        });
        /* the Hebrew spelling box only belongs on the Hebrew name necklace */
        if (hebrewPiece && window.LirunelleHebrew && window.LirunelleHebrew.attachTranslator) {
          if (count) count.textContent = "Review the exact Hebrew name below.";
          window.LirunelleHebrew.attachTranslator(input, {
            after: count || input,
            onChange: function (hebrew, typed) { storeEngraveName(hebrew, typed); updateNext(); syncPreview(); }
          });
        } else if (!hebrewPiece) {
          setValue("name", input.value.trim());
        }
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

    // Gift card: buy buttons and the redeem form
    var checkoutCfg = (window.PRICING && window.PRICING.checkout) || {};
    var giftLink = /^https:\/\/buy\.stripe\.com\/[A-Za-z0-9_]+$/.test(checkoutCfg.giftCardLink || "") ? checkoutCfg.giftCardLink : "";
    var giftSalesOpen = checkoutCfg.giftCardSalesPaused === false && !!giftLink;
    document.querySelectorAll("[data-gift-buy]").forEach(function (a) {
      if (giftSalesOpen) { a.href = giftLink; a.hidden = false; } else { a.removeAttribute("href"); a.hidden = true; }
    });
    document.querySelectorAll("[data-gift-soon]").forEach(function (p) { p.hidden = true; });
    document.querySelectorAll("[data-gift-price]").forEach(function (p) { p.hidden = !giftSalesOpen; if (giftSalesOpen) p.textContent = "$" + checkoutCfg.giftCardPrice; });
    var giftForm = document.querySelector("[data-gift-form]");
    if (giftForm) {
      var orderEmail = /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(checkoutCfg.orderEmail || "") ? checkoutCfg.orderEmail : "";
      var sendBtn = giftForm.querySelector("[data-gift-send]");
      var giftNote = giftForm.querySelector("[data-gift-note]");
      if (!orderEmail) {
        if (sendBtn) sendBtn.disabled = true;
        if (giftNote) giftNote.textContent = "Gift redemption opens soon.";
      }
      giftForm.addEventListener("submit", function (e) {
        e.preventDefault();
        if (!orderEmail) return;
        var f = new FormData(giftForm);
        var font = String(f.get("font") || "").replace(/[^0-9]/g, "");
        var n = parseInt(font, 10);
        /* gift styles are all made in the same 50 fonts */
        var giftFonts = window.PRICING && window.PRICING.fontsFor ? window.PRICING.fontsFor("disc") : [];
        if (giftFonts.indexOf(n) < 0) {
          if (giftNote) giftNote.textContent = "That font isn't made for these styles. Choose 1 to 4, 6 to 47, 55, or 57 to 59.";
          return;
        }
        var lines = [
          "Gift code: " + f.get("code"),
          "Style: " + f.get("style"),
          "Metal: " + f.get("metal"),
          "Chain: " + f.get("chain") + ", " + f.get("length"),
          "Font: Font " + n,
          "Name to engrave: " + f.get("engrave"),
          "",
          "Ship to:",
          f.get("fullname"),
          f.get("address"),
          "",
          "Email: " + f.get("email")
        ];
        location.href = "mailto:" + orderEmail + "?subject=" + encodeURIComponent("Gift card choice " + f.get("code")) + "&body=" + encodeURIComponent(lines.join("\n"));
        if (giftNote) giftNote.textContent = "Your email app should open with your choices. Press Send there to finish.";
      });
    }

    // Draft forms never submit anywhere
    document.querySelectorAll("form[data-draft-form]").forEach(function (f) {
      f.addEventListener("submit", function (e) {
        e.preventDefault();
        var n = f.querySelector("[data-form-note]"); if (n) n.hidden = false;
        /* Picture engraving: a website alone can't attach the file to an
           email, so this opens the shopper's email app addressed to us and
           asks them to attach the picture they chose. */
        if (f.hasAttribute("data-upload-form")) {
          var co = (window.PRICING && window.PRICING.checkout) || {};
          var to = /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(co.orderEmail || "") ? co.orderEmail : "";
          if (!to) return;
          var file = f.querySelector("[data-upload-input]"), note = f.querySelector("#upload-note");
          var body = ["Hi Lirunelle,", "", "I'd like this picture engraved on a pendant. I've attached it to this email.",
            file && file.files && file.files[0] ? "Picture: " + file.files[0].name : "",
            note && note.value ? "Note: " + note.value : "", "", "Thank you"].filter(function (l, i) { return l !== "" || i === 1 || i === 5; });
          location.href = "mailto:" + to + "?subject=" + encodeURIComponent("Picture engraving") + "&body=" + encodeURIComponent(body.join("\n"));
        }
      });
    });
  });
})();
