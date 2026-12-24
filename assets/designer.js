/* One-page designer: the name comes first and engraves live on the 3D piece,
   then a short walkthrough picks the style, metal, chain and font. Picking a
   style swaps the 3D piece in place. */
(function () {
  var root = document.querySelector("[data-designer]");
  if (!root) return;

  var P = window.PRICING || {};
  var priced = P.pricedStyles || ["horizontal-bar"];
  function priceOf(id, metal) { return P.priceFor ? P.priceFor(id, metal || "gold-plated") : 69; }
  function fromLabel(id) { return "From $" + priceOf(id, "gold-plated"); }
  /* Real Jeweliful catalog photos (Ray allowed catalog photo use on Dec 24). */
  var PHOTOS = { "horizontal-bar": 1, "vertical-bar": 1, "disc": 1, "heart": 1, "birthstone-bar": 1, "hebrew-name": 1 };
  /* What each metal is, as Jeweliful describes it. Plated pieces are not solid gold. */
  var METAL_NOTES = {
    "gold-plated": "Gold plating over brass, tarnish-resistant",
    "rose-gold-plated": "Rose gold plating over brass, tarnish-resistant",
    "silver-plated": "Silver plating over brass, tarnish-resistant",
    "sterling-silver": "Solid 925 sterling silver, our finest metal"
  };

  /* Sizes come from what Jeweliful told Joshua on Dec 24; pendant and
     keychain shapes are the ones Jeweliful's Engrave Lab offers. */
  var STYLES = [
    { id: "hebrew-name", name: "Hebrew name necklace", group: "Featured", hebrew: true, desc: "The name in Hebrew letters, cut from metal and hung from a centre loop." },
    { id: "name-necklace", name: "Name necklace", group: "Featured", desc: "The name itself, cut from metal in the font you choose, with a ring at each end." },
    { id: "name-birthstone", name: "Name necklace with birthstone", group: "Featured", birthstone: true, desc: "A cutout name in your font, with a small birthstone crystal at the end." },
    { id: "horizontal-bar", name: "Horizontal bar", group: "Bars and shapes", desc: "A 35 by 6 mm bar, engraved with a name, hung from two small rings." },
    { id: "birthstone-bar", name: "Horizontal bar with birthstone", group: "Bars and shapes", birthstone: true, desc: "A 38 by 6 mm bar, engraved with a name, with a small birthstone crystal near one end." },
    { id: "vertical-bar", name: "Vertical bar", group: "Bars and shapes", desc: "A 35 by 6.5 mm bar, engraved with a name down its length." },
    { id: "disc", name: "Disc", group: "Bars and shapes", desc: "A round disc, 16 mm across, engraved with a name." },
    { id: "square", name: "Square", group: "Bars and shapes", desc: "A 15 by 15 mm square, engraved with a name." },
    { id: "heart", name: "Heart", group: "Bars and shapes", desc: "A heart about 17 by 15 mm, engraved with a name and held by a small ring at each side." },
    { id: "heart-pendant", name: "Heart pendant", group: "Pendants", picture: true, desc: "A heart pendant engraved with a name or your picture, on a single ring." },
    { id: "coin-pendant", name: "Coin pendant", group: "Pendants", picture: true, desc: "A round coin pendant engraved with a name or your picture, on a single ring." },
    { id: "rectangle-pendant", name: "Rectangle pendant", group: "Pendants", picture: true, desc: "A rectangle pendant engraved with a name or your picture, on a single ring." },
    { id: "vertical-bar-pendant", name: "Vertical bar pendant", group: "Pendants", picture: true, desc: "A vertical bar pendant engraved with a name or your picture, on a single ring." },
    { id: "heart-keychain", name: "Heart keychain", group: "Keychains", picture: true, keychain: true, desc: "A heart keychain engraved with a name or your picture, on a key ring." },
    { id: "coin-keychain", name: "Coin keychain", group: "Keychains", picture: true, keychain: true, desc: "A round coin keychain engraved with a name or your picture, on a key ring." },
    { id: "rectangle-keychain", name: "Rectangle keychain", group: "Keychains", picture: true, keychain: true, desc: "A rectangle keychain engraved with a name or your picture, on a key ring." },
    { id: "vertical-bar-keychain", name: "Vertical bar keychain", group: "Keychains", picture: true, keychain: true, desc: "A vertical bar keychain engraved with a name or your picture, on a key ring." }
  ];
  var byId = {};
  STYLES.forEach(function (s) { byId[s.id] = s; });

  var ORDER = {
    her: ["Featured", "Bars and shapes", "Pendants", "Keychains"],
    him: ["Bars and shapes", "Pendants", "Keychains", "Featured"],
    anyone: ["Featured", "Bars and shapes", "Pendants", "Keychains"]
  };
  var FONT_NUMBERS = [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,55,56,57,58,59,60];
  var LABELS = {
    who: { her: "For her", him: "For him", anyone: "For anyone" },
    metal: { "gold-plated": "Gold plated", "rose-gold-plated": "Rose gold plated", "silver-plated": "Silver plated", "sterling-silver": "925 sterling silver" },
    chainStyle: { cable: "Cable", box: "Box", figaro: "Figaro", paperclip: "Paperclip" },
    birthMonth: { "1": "January", "2": "February", "3": "March", "4": "April", "5": "May", "6": "June", "7": "July", "8": "August", "9": "September", "10": "October", "11": "November", "12": "December" }
  };
  var TITLES = { who: "Who is it for?", style: "Style", birthMonth: "Birth month", metal: "Metal", chainStyle: "Chain style", chainLength: "Chain length", font: "Font", giftMessage: "Gift message" };

  var params = new URLSearchParams(location.search);
  var state = {
    who: params.get("for") === "him" || params.get("for") === "men" ? "him" : (params.get("for") === "her" || params.get("for") === "women" ? "her" : ""),
    style: byId[params.get("style")] ? params.get("style") : "name-necklace",
    mode: "name",
    styleChosen: !!byId[params.get("style")],
    metal: "", birthMonth: "", chainStyle: "", chainLength: "", font: "", giftMessage: ""
  };
  var current = state.who ? "style" : "who";
  var finished = false;

  var viewer = document.querySelector("[data-necklace-viewer]");
  var nameInput = root.querySelector("[data-engrave-input]");
  var stepsBox = root.querySelector("[data-steps]");
  var summary = root.querySelector("[data-choice-summary]");

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function setHidden(key, value) {
    var input = root.querySelector('input[type="hidden"][data-option="' + key + '"]');
    if (input) input.value = value || "";
  }
  function style() { return byId[state.style]; }
  function isPriced(id) { return priced.indexOf(id) >= 0; }

  function stepsNow() {
    var s = style(), list = ["who", "style"];
    if (s.birthstone) list.push("birthMonth");
    list.push("metal");
    if (!s.keychain) list.push("chainStyle", "chainLength");
    if (!s.hebrew && state.mode === "name") list.push("font");
    list.push("giftMessage");
    return list;
  }

  function display(key) {
    var v = state[key];
    if (key === "style") return state.styleChosen ? style().name : "";
    if (!v) return "";
    if (key === "font") return "Font " + v.replace("font-", "");
    if (key === "chainLength") return v + " inches";
    if (LABELS[key]) return LABELS[key][v] || v;
    return v;
  }

  function choiceButton(key, value, label, extra) {
    var b = el("button", "choice-option");
    b.type = "button";
    b.setAttribute("data-pick", key);
    b.setAttribute("data-value", value);
    b.setAttribute("aria-pressed", state[key] === value ? "true" : "false");
    if (extra) b.appendChild(extra);
    b.appendChild(document.createTextNode(label));
    return b;
  }

  function buildStep(key) {
    var box = el("div", "choice-step");
    var list = stepsNow();
    box.appendChild(el("p", "choice-kicker", (list.indexOf(key) + 1) + " of " + list.length));
    box.appendChild(el("h2", "choice-title", TITLES[key]));
    var table;
    if (key === "who") {
      table = el("div", "choice-table choice-table-3");
      ["her", "him", "anyone"].forEach(function (v) { table.appendChild(choiceButton("who", v, LABELS.who[v])); });
    } else if (key === "style") {
      table = el("div", "style-picker");
      var groups = ORDER[state.who || "anyone"];
      groups.forEach(function (g) {
        var items = STYLES.filter(function (s) { return s.group === g && (state.mode === "name" || s.picture); });
        if (!items.length) return;
        table.appendChild(el("p", "style-group", g));
        var row = el("div", "choice-table choice-table-2");
        items.forEach(function (s) {
          var b = choiceButton("style", s.id, "");
          b.classList.add("style-choice");
          b.appendChild(el("span", "style-name", s.name));
          b.appendChild(el("span", "style-price", isPriced(s.id) ? fromLabel(s.id) : "Price not listed"));
          if (s.group === "Featured" && s.id === "hebrew-name") b.appendChild(el("span", "style-badge", "Featured"));
          row.appendChild(b);
        });
        table.appendChild(row);
      });
    } else if (key === "birthMonth") {
      table = el("div", "choice-table choice-table-3");
      Object.keys(LABELS.birthMonth).forEach(function (v) { table.appendChild(choiceButton(key, v, LABELS.birthMonth[v])); });
    } else if (key === "metal") {
      table = el("div", "choice-table choice-table-2");
      var sw = { "gold-plated": "swatch-gold", "rose-gold-plated": "swatch-rose", "silver-plated": "swatch-silver", "sterling-silver": "swatch-sterling" };
      Object.keys(LABELS.metal).forEach(function (v) {
        var dot = el("span", "swatch " + sw[v]);
        dot.setAttribute("aria-hidden", "true");
        var mb = choiceButton(key, v, "", dot);
        mb.classList.add("metal-choice");
        var top = el("span", "metal-name", LABELS.metal[v]);
        top.appendChild(el("span", "metal-price", "$" + priceOf(state.style, v)));
        mb.appendChild(top);
        mb.appendChild(el("span", "metal-note", METAL_NOTES[v]));
        if (v === "sterling-silver") mb.appendChild(el("span", "style-badge", "Finest"));
        table.appendChild(mb);
      });
    } else if (key === "chainStyle") {
      table = el("div", "choice-table choice-table-2");
      Object.keys(LABELS.chainStyle).forEach(function (v) { table.appendChild(choiceButton(key, v, LABELS.chainStyle[v])); });
    } else if (key === "chainLength") {
      table = el("div", "choice-table choice-table-3");
      ["14", "16", "18", "20", "22", "24"].forEach(function (v) { table.appendChild(choiceButton(key, v, v + " inches")); });
    } else if (key === "font") {
      table = el("div", "font-grid");
      var shown = (nameInput && nameInput.value.trim()) || "Your name";
      FONT_NUMBERS.forEach(function (n) {
        var b = choiceButton("font", "font-" + n, "");
        b.classList.add("font-option");
        b.appendChild(el("small", null, "Font " + n));
        var prev = el("span", "font-preview", shown);
        prev.style.fontFamily = "'Jeweliful " + n + "', serif";
        b.appendChild(prev);
        table.appendChild(b);
      });
    } else if (key === "giftMessage") {
      table = el("div", "field field-boxed");
      var lab = el("label", null, "Optional, printed on a gift card");
      lab.setAttribute("for", "gift-message");
      var ta = el("textarea");
      ta.id = "gift-message";
      ta.rows = 3;
      ta.placeholder = "Leave blank for no gift message";
      ta.value = state.giftMessage;
      ta.addEventListener("input", function () { state.giftMessage = ta.value; setHidden("giftMessage", ta.value.trim()); });
      table.appendChild(lab);
      table.appendChild(ta);
      var cont = el("button", "btn btn-primary", "Review my piece");
      cont.type = "button";
      cont.setAttribute("data-finish", "");
      box.appendChild(table);
      box.appendChild(cont);
      return box;
    }
    box.appendChild(table);
    return box;
  }

  function nameProblem() {
    if (state.mode !== "name") return state.picture ? "" : "Add a picture to engrave.";
    var v = nameInput ? nameInput.value.trim() : "";
    if (!v) return "Type the name to engrave.";
    if (style().hebrew && !/^[\u0590-\u05FF\s'"-]+$/.test(v)) return "Type the name in Hebrew letters for this style.";
    return "";
  }

  function render() {
    var list = stepsNow();
    if (list.indexOf(current) < 0) current = list[list.length - 1];
    stepsBox.textContent = "";
    if (!finished) stepsBox.appendChild(buildStep(current));

    summary.textContent = "";
    list.forEach(function (key) {
      if (!finished && key === current) return;
      var shown = display(key);
      if (key === "giftMessage") { if (!finished) return; shown = state.giftMessage ? state.giftMessage : "None"; }
      if (!shown) return;
      var li = el("li");
      li.appendChild(el("span", null, TITLES[key]));
      li.appendChild(el("b", null, shown));
      var ch = el("button", null, "Change");
      ch.type = "button";
      ch.setAttribute("data-change", key);
      li.appendChild(ch);
      summary.appendChild(li);
    });
    summary.hidden = !summary.children.length;

    var s = style();
    root.querySelector("[data-style-title]").textContent = s.name;
    root.querySelector("[data-style-desc]").textContent = s.desc;
    var priceEl = root.querySelector("[data-style-price]");
    priceEl.textContent = !isPriced(s.id) ? "Price not listed yet" : (state.metal ? "$" + priceOf(s.id, state.metal) : fromLabel(s.id));
    var matEl = root.querySelector("[data-style-material]");
    if (matEl) matEl.textContent = state.metal ? METAL_NOTES[state.metal] + "." : "Gold, rose gold or silver plated from $" + priceOf(s.id, "gold-plated") + ", or solid 925 sterling silver for $" + priceOf(s.id, "sterling-silver") + ".";
    priceEl.classList.toggle("price-note", !isPriced(s.id));

    var problem = nameProblem();
    var hint = root.querySelector("[data-name-hint]");
    if (hint) hint.textContent = s.hebrew ? "Type the name in Hebrew letters, up to 10." : "Up to 10 characters. It engraves on the piece as you type.";
    var buy = root.querySelector("[data-buy-row]");
    var buyNote = root.querySelector("[data-buy-note]");
    buy.hidden = !finished;
    var addBtn = buy.querySelector("[data-add-to-cart]");
    addBtn.disabled = !!problem || !isPriced(s.id);
    buyNote.textContent = !finished ? "" : (!isPriced(s.id) ? "This style doesn't have a price yet." : problem);
    buyNote.hidden = !buyNote.textContent;

    var fig = document.querySelector("[data-product-photo]");
    if (fig) {
      var hasPhoto = !!PHOTOS[s.id] && state.mode === "name";
      fig.hidden = !hasPhoto;
      var lab = document.querySelector("[data-stage-label]");
      if (lab) lab.hidden = !hasPhoto;
      if (hasPhoto) {
        var im = fig.querySelector("img");
        var src = "assets/catalog/" + s.id + ".jpg";
        if (im.getAttribute("src") !== src) { im.src = src; im.alt = s.name + ", a real piece with an example name"; }
      }
    }
    var photos = document.querySelector("[data-bar-photos]");
    if (photos) photos.hidden = true;
    var modeBtns = root.querySelectorAll("[data-mode]");
    modeBtns.forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-mode") === state.mode ? "true" : "false"); });
    root.querySelector("[data-name-box]").hidden = state.mode !== "name";
    root.querySelector("[data-design-box]").hidden = state.mode !== "picture";

    setHidden("style", state.style);
    setHidden("metal", state.metal || "gold-plated");
    setHidden("birthMonth", state.birthMonth);
    setHidden("chainStyle", s.keychain ? "cable" : (state.chainStyle || "cable"));
    setHidden("chainLength", s.keychain ? "18" : (state.chainLength || "18"));
    setHidden("font", s.hebrew ? "font-1" : (state.font || "font-1"));
    setHidden("design", state.mode === "picture" ? "picture" : "");
    syncPreview();
  }

  function syncPreview() {
    if (!viewer) return;
    var detail = {
      style: state.style,
      metal: state.metal || "gold-plated",
      chainStyle: state.chainStyle || "cable",
      chainLength: state.chainLength || "18",
      font: state.font || "font-1",
      birthMonth: state.birthMonth || "",
      name: nameInput ? nameInput.value.trim() : ""
    };
    if (window.LirunelleNecklace) window.LirunelleNecklace.update(detail);
    else {
      viewer.setAttribute("data-style", detail.style);
      viewer.setAttribute("data-typed-name", detail.name);
    }
  }

  function next(key) {
    var list = stepsNow();
    var i = list.indexOf(key);
    if (i >= list.length - 1) { finished = true; }
    else { current = list[i + 1]; }
    render();
  }

  root.addEventListener("click", function (e) {
    var pick = e.target.closest("[data-pick]");
    if (pick) {
      var key = pick.getAttribute("data-pick");
      state[key] = pick.getAttribute("data-value");
      if (key === "style") state.styleChosen = true;
      next(key);
      return;
    }
    var change = e.target.closest("[data-change]");
    if (change) { finished = false; current = change.getAttribute("data-change"); render(); return; }
    if (e.target.closest("[data-finish]")) { finished = true; render(); return; }
    var mode = e.target.closest("[data-mode]");
    if (mode) {
      state.mode = mode.getAttribute("data-mode");
      if (state.mode === "picture" && !style().picture) { state.style = "rectangle-pendant"; finished = false; current = "style"; }
      if (window.LirunelleNecklace) {
        var v = document.querySelector("[data-necklace-viewer]");
        if (v) v.setAttribute("data-picture", state.mode === "picture" && state.picture ? "1" : "0");
      }
      render();
    }
  });

  if (nameInput) {
    var count = root.querySelector("[data-char-count]");
    nameInput.addEventListener("input", function () {
      if (nameInput.value.length > 10) nameInput.value = nameInput.value.slice(0, 10);
      if (count) count.textContent = nameInput.value.length + " / 10";
      root.querySelectorAll(".font-preview").forEach(function (p) { p.textContent = nameInput.value.trim() || "Your name"; });
      render();
    });
  }

  /* Picture engraving: the picture becomes a black and white engraving
     preview on the piece. Each picture is checked by hand before it's made. */
  var fileInput = root.querySelector("[data-design-input]");
  if (fileInput) {
    var designPreview = root.querySelector("[data-design-preview]");
    var designNote = root.querySelector("[data-design-note]");
    var useImage = function (file) {
      if (!file || !/^image\//.test(file.type) || file.size > 10 * 1024 * 1024) {
        if (designNote) designNote.textContent = "Choose a picture file up to 10 MB.";
        return;
      }
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var mask = window.LirunelleNecklace ? window.LirunelleNecklace.setDesign(img) : null;
        URL.revokeObjectURL(url);
        state.picture = true;
        if (designPreview && mask) {
          designPreview.textContent = "";
          mask.className = "design-mask";
          designPreview.appendChild(mask);
          designPreview.hidden = false;
        }
        if (designNote) designNote.textContent = "This is a preview. We check every picture by hand before your piece is made, and we'll email you if it needs changes.";
        try { localStorage.setItem("lirunelle_upload_name", file.name); } catch (err) {}
        render();
      };
      img.src = url;
    };
    fileInput.addEventListener("change", function () { useImage(fileInput.files && fileInput.files[0]); });
  }

  render();
})();
