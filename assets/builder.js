/* The home page necklace builder: one question leads to the next, and the
   3D necklace changes with every answer. Nothing is chosen for the shopper;
   until a question is answered the necklace simply shows an example. */
import { createStage, ensureFont, showFallback, FONT_NUMBERS, LENGTH_FALL } from "./necklace-3d.js?v=11-charms";

var maker = document.querySelector("[data-maker]");
if (maker) start();

function start() {
  var stageBox = maker.querySelector("[data-maker-stage]"), panel = maker.querySelector("[data-maker-panel]");
  var invite = maker.querySelector("[data-maker-invite]"), look = maker.querySelector("[data-maker-look]");
  var pricing = window.PRICING || {}, priced = pricing.pricedStyles || [];
  var DEMO = "Claire";

  /* ---------- the questions ---------- */

  var SHAPES = {
    name: { label: "Name", noun: "name necklace", cover: "name-shape", ask: "Which name necklace?", kinds: [
      { value: "name-necklace", label: "English, cut out", note: "Your name cut from metal, a ring at each end" },
      { value: "name-birthstone", label: "English, with a birthstone", note: "A birthstone set in the chain beside the name" },
      { value: "hebrew-name", label: "Hebrew, centre loop", note: "Your name cut from metal in Hebrew letters" }] },
    bar: { label: "Bar", noun: "bar", cover: "horizontal-bar", ask: "How should your bar hang?", kinds: [
      { value: "horizontal-bar", label: "Across", note: "Held at both ends" },
      { value: "vertical-bar", label: "Straight down", note: "Hung from one ring" },
      { value: "birthstone-bar", label: "Across, with a birthstone", note: "A small crystal beside the name" }] },
    circle: { label: "Circle", noun: "circle", cover: "disc", ask: "What size of circle?", kinds: [
      { value: "disc", label: "Small disc", note: "16 mm across" },
      { value: "two-initial-disc", label: "Two-initial disc", note: "Two overlapping serif initials · from $43 launch price" },
      { value: "coin-pendant", label: "Larger coin", note: "A bigger surface for the name" }] },
    square: { label: "Square", noun: "square", cover: "square", ask: "Even sides, or a little wider?", kinds: [
      { value: "square", label: "Square", note: "15 by 15 mm" },
      { value: "rectangle-pendant", label: "Rectangle", note: "Wider, with room for a longer name" }] },
    heart: { label: "Heart", noun: "heart", cover: "heart", ask: "How should your heart hang?", kinds: [
      { value: "heart", label: "From both sides", note: "Sits still against the skin" },
      { value: "heart-pendant", label: "From one ring", note: "Swings freely" }] },
    /* Jeweliful's fixed designs: no custom engraving is offered */
    charm: { label: "Charms", noun: "necklace", cover: "charm", ask: "Which charm?", kinds: [
      { value: "moon-birthstone", label: "Moon with birthstone", note: "A crescent moon set with a birth-month stone" },
      { value: "soulmate", label: "Soulmate", note: "The word cut from metal, in 5 letterings" },
      { value: "hope", label: "Hope", note: "The word cut from metal, in 5 letterings" },
      { value: "leo-constellation", label: "Leo constellation", note: "The Leo stars engraved on a 15 mm square" }] }
  };
  /* charms: a birth month (moon) or one of Jeweliful's 5 letterings (words) */
  function charmsReady() { return !!(pricing.charmsOn && pricing.charmsOn()); }
  function pausedCharm(a) { return !charmsReady() && !!(a && (a.shape === "charm" || isCharm(a.style))); }
  function isCharm(style) { return !!(pricing.isCharm && pricing.isCharm(style)); }
  function charmOf(style) { return isCharm(style) ? pricing.charms[style] : null; }
  /* our closest fonts to Jeweliful's lettering styles 1 to 5, for the 3D only */
  var WORD_FONTS = [27, 8, 23, 24, 7];
  /* MYNSU moissanite pieces: shown only while previewing, until they have
     real partner prices (see PRICING.mynsu). */
  var MYNSU = (pricing.mynsuOn && pricing.mynsuOn()) ? (pricing.mynsu || { pieces: {} }) : null;
  if (MYNSU) SHAPES.moissanite = { label: "Moissanite", noun: "necklace", cover: "moissanite", ask: "Which moissanite necklace?", kinds: [
    { value: "mynsu-truelove", label: "Truelove", note: "A heart-cut stone in six prongs" },
    { value: "mynsu-inseparabile", label: "Inseparabile", note: "A heart-cut stone over an open sparkling heart" },
    { value: "mynsu-endear", label: "Endear", note: "An open heart lined with stones" },
    { value: "mynsu-heaven", label: "Heaven", note: "A round stone in a winged heart, gold tone" },
    { value: "mynsu-lullaby", label: "Lullaby", note: "A crescent moon holding a little heart" },
    { value: "mynsu-romantic-token", label: "Romantic Token", note: "One round stone, 1, 2 or 3 ct equivalent" }] };
  function isMynsu(style) { return !!(MYNSU && pricing.isMynsu && pricing.isMynsu(style)); }
  function pausedGem(a) { return !MYNSU && !!(a && (a.shape === "moissanite" || (pricing.isMynsu && pricing.isMynsu(a.style)))); }
  var CARATS = [["1", "1 ct equivalent", "Approx. 6.5 mm stone"], ["2", "2 ct equivalent", "Approx. 8 mm stone"], ["3", "3 ct equivalent", "Approx. 9 mm stone"]];
  var NOUN = { "rectangle-pendant": "rectangle", "coin-pendant": "coin", "disc": "disc", "hebrew-name": "name necklace", "name-necklace": "name necklace", "name-birthstone": "name necklace" };
  var HEBREW_DEMO = "\u05e9\u05d9\u05e8\u05d4";
  var METALS = [["gold-plated", "Gold plated", "gold"], ["rose-gold-plated", "Rose gold plated", "rose"], ["silver-plated", "Silver plated", "silver"], ["sterling-silver", "925 sterling silver", "sterling"]];
  var CHAINS = [["cable", "Cable", "Classic oval links"], ["box", "Box", "Neat square links"], ["figaro", "Figaro", "Three short, one long"], ["paperclip", "Paperclip", "Long, open links"]];
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var MONTH_HEX = ["#a3102f", "#8a4fd0", "#86d3ec", "#f4f7fa", "#0f9a55", "#e2d0f2", "#d3122e", "#93c83c", "#1c4fcb", "#ee86b2", "#f5a51c", "#27a9dc"];

  var answers = {}, step = "", busy = false, allFonts = false, stage = null, resume = "";

  function noun() { return NOUN[answers.style] || (SHAPES[answers.shape] || SHAPES.bar).noun; }
  /* What is asked depends on what came before. The style comes first
     (shape, then the kind), then the name, so the name step already knows
     the piece: its letter limit and, for Hebrew, the Hebrew spelling. */
  function path() {
    var charm = charmOf(answers.style);
    if (charm) return ["shape", "style"].concat(charm.month ? ["birthMonth"] : [], charm.variants ? ["variant"] : [], ["metal", "chainStyle", "chainLength", "giftMessage", "review"]);
    /* a moissanite piece is made one way: only its stone size (where MYNSU
       offers a choice) and the gift note are asked */
    if (isMynsu(answers.style)) return ["shape", "style"].concat(MYNSU.pieces[answers.style].carats ? ["carat"] : []).concat(["giftMessage", "review"]);
    var list = ["shape", "style", "name"];
    if (answers.style === "two-initial-disc") return list.concat(["metal", "chainLength", "giftMessage", "review"]);
    if (answers.style === "birthstone-bar" || answers.style === "name-birthstone") list.push("birthMonth");
    /* comes on a cable chain only */
    if (answers.style === "name-birthstone") return list.concat(["metal", "font", "chainLength", "giftMessage", "review"]);
    if (answers.style === "hebrew-name") return list.concat(["metal", "chainStyle", "chainLength", "giftMessage", "review"]);
    return list.concat(["metal", "font", "chainStyle", "chainLength", "giftMessage", "review"]);
  }
  /* a font only stays chosen if Jeweliful makes this piece in it */
  function keepAllowedFont() {
    if (answers.style === "hebrew-name" || isCharm(answers.style) || !pricing.fontsFor) return;
    var ok = pricing.fontsFor(answers.style), n = parseInt((answers.font || "").slice(5), 10);
    if (ok.indexOf(n) >= 0) return;
    if (ok.length) answers.font = "font-" + ok[0]; else delete answers.font;
  }
  function nameLimit() { return answers.style === "name-necklace" || !answers.style ? 11 : 10; }
  function hebrewNameReady() {
    return !!(window.LirunelleHebrew && window.LirunelleHebrew.letters(answers.name));
  }
  function isPriced(style) { return priced.indexOf(style) >= 0; }
  var PICK_STEPS = ["shape", "style", "carat", "birthMonth", "variant", "metal", "font", "chainStyle", "chainLength"];
  function styleSelectable(value) {
    var shape = SHAPES[answers.shape];
    return !!((!isCharm(value) || charmsReady()) && shape && shape.kinds.some(function (k) { return k.value === value; }));
  }
  function validAnswer(key) {
    var v = answers[key];
    if (key === "shape") return !!SHAPES[v] && (v !== "charm" || charmsReady());
    if (key === "style") return styleSelectable(v) && isPriced(v) && (isMynsu(v) || isCharm(v) || v === "hebrew-name" || !pricing.fontsFor || pricing.fontsFor(v).length > 0);
    if (key === "carat") return isMynsu(answers.style) && !!(MYNSU.pieces[answers.style].carats || {})[v];
    if (key === "name" && answers.style === "two-initial-disc") return /^[A-Z]$/.test(answers.firstInitial || "") && /^[A-Z]$/.test(answers.secondInitial || "");
    if (key === "name") return !!(answers.name && answers.name.length <= nameLimit() && (answers.style !== "hebrew-name" || hebrewNameReady()));
    if (key === "birthMonth") return /^(1[0-2]|[1-9])$/.test(String(v || ""));
    if (key === "variant") return /^[1-5]$/.test(String(v || ""));
    if (key === "metal") return METALS.some(function (m) { return m[0] === v; }) && (v !== "sterling-silver" || !pricing.hasSterling || pricing.hasSterling(answers.style));
    if (key === "font") return /^font-\d+$/.test(v || "") && (!pricing.fontsFor || pricing.fontsFor(answers.style).indexOf(parseInt(v.slice(5),10)) >= 0);
    if (key === "chainStyle") return CHAINS.some(function(c) { return c[0] === v; }) && (answers.style !== "name-birthstone" || v === "cable");
    if (key === "chainLength") return Object.prototype.hasOwnProperty.call(LENGTH_FALL, String(v));
    if (key === "giftMessage") return typeof v === "string";
    return false;
  }
  function updateProgress() {
    var steps = path(), i = steps.indexOf(step), total = steps.length - 1;
    var count = panel.querySelector(".maker-count"), bar = panel.querySelector(".maker-bar span");
    if (count) count.textContent = (i + 1) + " of " + total;
    if (bar) bar.style.width = Math.round((i + (step === "review" ? 0 : 0.5)) / total * 100) + "%";
  }
  function updateNext() {
    var next = panel.querySelector("[data-maker-next]"), note = panel.querySelector("[data-maker-next-note]");
    if (!next) return;
    next.disabled = !validAnswer(step);
    if (note) {
      var blocked = step === "style" && !!answers.style && !validAnswer("style");
      note.hidden = !blocked;
      note.textContent = blocked ? "Name engraving isn't available for this design right now. Choose another style or use Send a picture." : "";
    }
    updateProgress();
  }
  function kindOf(style) {
    var found = null;
    Object.keys(SHAPES).forEach(function (s) { SHAPES[s].kinds.forEach(function (k) { if (k.value === style) found = k; }); });
    return found;
  }
  function labelOf(list, value) { var hit = list.filter(function (r) { return r[0] === value; })[0]; return hit ? hit[1] : ""; }
  function shown(key) {
    var v = answers[key];
    if (key === "shape") return v ? SHAPES[v].label : "";
    if (key === "style") return v ? kindOf(v).label : "";
    if (key === "birthMonth") return v ? MONTHS[v - 1] : "";
    if (key === "variant") return v ? "Lettering style " + v : "";
    if (key === "carat") return v ? labelOf(CARATS, v) : "";
    if (key === "metal") return isMynsu(answers.style) ? MYNSU.pieces[answers.style].metalLabel : labelOf(METALS, v);
    if (key === "chainStyle") return v ? labelOf(CHAINS, v) + " chain" : "";
    if (key === "chainLength") return v ? v + " inches" : "";
    if (key === "name" && answers.style === "two-initial-disc") return [answers.firstInitial, answers.secondInitial].filter(Boolean).join(" · ");
    if (key === "font") return v ? "Font " + v.replace("font-", "") : "";
    if (key === "giftMessage") return v === undefined ? "" : (v ? "Gift note" : "No gift note");
    return v || "";
  }
  var TITLE = { variant: "Lettering", carat: "Stone", shape: "Shape", style: "Design", birthMonth: "Birthstone", metal: "Metal", name: "Name", font: "Lettering", chainStyle: "Chain", chainLength: "Length", giftMessage: "Gift note" };

  function question(key) {
    var n = noun();
    return {
      shape: "What shape feels right?",
      style: answers.shape ? SHAPES[answers.shape].ask : "",
      birthMonth: "Whose birth month is it?",
      variant: "Which lettering for " + ((charmOf(answers.style) || {}).word || "your word") + "?",
      carat: "How big should the stone be?",
      metal: "Which metal for your " + n + "?",
      name: answers.style === "two-initial-disc" ? "Which two initials?" : answers.style ? "What name goes on your " + n + "?" : "What name goes on your necklace?",
      font: "How should " + (answers.name || "it") + " be written?",
      chainStyle: "Which chain should hold your " + n + "?",
      chainLength: "Where should your " + n + " sit?",
      giftMessage: "Is it a gift?",
      review: isCharm(answers.style) ? "Your " + kindOf(answers.style).label + " necklace." : answers.style === "two-initial-disc" ? "Your intertwined initials." : isMynsu(answers.style) ? "Your " + kindOf(answers.style).label + " necklace." : (answers.name ? "Made for " + answers.name + "." : "Your necklace.")
    }[key];
  }

  /* ---------- the necklace ---------- */

  function lookNow() {
    /* The homepage parade may be on the Hebrew piece. Once the shopper is
       building, keep the example in English until they choose the Hebrew style. */
    var building = !!step;
    var style = answers.style || (answers.shape ? SHAPES[answers.shape].kinds[0].value : (building ? "name-necklace" : SHOW[at].style));
    var from = answers.shape || building ? {} : SHOW[at];
    if (isMynsu(style)) return { style: style, carat: answers.carat || "2", metal: MYNSU.pieces[style].metal, name: "", font: "font-1", chainStyle: "cable", chainLength: "16", birthMonth: "7" };
    var charmLook = charmOf(style);
    if (charmLook) return { style: style, birthMonth: answers.birthMonth || "7", metal: answers.metal || "gold-plated", name: charmLook.word || "", font: "font-" + (charmLook.word ? WORD_FONTS[(parseInt(answers.variant, 10) || 3) - 1] : 1), chainStyle: answers.chainStyle || "cable", chainLength: answers.chainLength || "18" };
    return {
      style: style, birthMonth: answers.birthMonth || "7", metal: answers.metal || from.metal || "gold-plated",
      name: style === "two-initial-disc" ? (answers.firstInitial || "A") + (answers.secondInitial || "J") : (style === "hebrew-name" ? (answers.hebrewName || answers.name) : answers.name) || (style === "hebrew-name" ? HEBREW_DEMO : DEMO), font: style === "two-initial-disc" ? "font-7" : style === "hebrew-name" ? "font-1" : (answers.font || from.font || "font-1"),
      chainStyle: style === "two-initial-disc" ? "cable" : answers.chainStyle || from.chainStyle || "cable", chainLength: answers.chainLength || "18"
    };
  }
  function drawLook(flourish) {
    var l = lookNow();
    if (stage) stage.set(l, flourish);
    else showFallback(stageBox, l.style);
  }
  var SHOW = [
    { style: "heart", metal: "gold-plated", chainStyle: "cable", font: "font-1", say: "Heart, gold plated" },
    { style: "horizontal-bar", metal: "rose-gold-plated", chainStyle: "cable", font: "font-2", say: "Bar, rose gold plated" },
    { style: "disc", metal: "silver-plated", chainStyle: "figaro", font: "font-1", say: "Disc, silver plated" },
    { style: "square", metal: "gold-plated", chainStyle: "paperclip", font: "font-3", say: "Square, gold plated" },
    { style: "vertical-bar", metal: "sterling-silver", chainStyle: "box", font: "font-1", say: "Vertical bar, sterling silver" },
    { style: "heart", metal: "rose-gold-plated", chainStyle: "figaro", font: "font-2", say: "Heart, rose gold plated" },
    { style: "disc", metal: "gold-plated", chainStyle: "cable", font: "font-3", say: "Disc, gold plated" },
    { style: "hebrew-name", metal: "gold-plated", chainStyle: "cable", font: "font-1", say: "Hebrew name, gold plated" }
  ];
  var at = 0;
  function showLook(i) { var s = SHOW[i]; return { style: s.style, metal: s.metal, chainStyle: s.chainStyle, font: s.font, name: s.style === "hebrew-name" ? HEBREW_DEMO : DEMO, chainLength: "18", birthMonth: "7" }; }
  function parade() {
    look.textContent = SHOW[at].say;
    if (!stage) return;
    stage.mode("show");
    stage.zoom(0.92);
    stage.prepare(showLook((at + 1) % SHOW.length));
    var next = function () {
      at = (at + 1) % SHOW.length;
      stage.set(showLook(at), false);
      look.textContent = SHOW[at].say;
      setTimeout(function () { if (!step) stage.prepare(showLook((at + 1) % SHOW.length)); }, 900);
    };
    stage.onLap(next);
  }

  /* ---------- drawing a question ---------- */

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function option(value, label, note, lead, extra) {
    var b = el("button", "pick" + (extra ? " " + extra : ""));
    b.type = "button";
    b.setAttribute("data-pick", value);
    b.setAttribute("aria-pressed", String(answers[step] === value));
    if (lead) b.appendChild(lead);
    var words = el("span", "pick-words");
    words.appendChild(el("span", "pick-label", label));
    if (note) words.appendChild(el("span", "pick-note", note));
    b.appendChild(words);
    return b;
  }
  function picture(src) { var i = el("img", "pick-art"); i.src = src; i.alt = ""; i.width = 400; i.height = 400; return i; }
  function dot(color, cls) { var d = el("span", "pick-dot" + (cls ? " " + cls : "")); if (color) d.style.background = color; return d; }
  function neckline(inches) {
    var y = 26 + (inches - 14) * 3.6, w = el("span", "pick-neck");
    w.innerHTML = '<svg viewBox="0 0 64 72" aria-hidden="true"><path class="skin" d="M23 0v13c0 6-5 8-19 12v47M41 0v13c0 6 5 8 19 12v47"/><path class="drape" d="M22 11C' + (20 - (inches - 14) * 0.4) + " " + (y - 6) + " 29 " + y + " 32 " + y + "S" + (44 + (inches - 14) * 0.4) + " " + (y - 6) + ' 42 11"/><circle cx="32" cy="' + (y + 1.5) + '" r="2.6"/></svg>';
    return w;
  }

  function body(key) {
    var box = el("div", "picks picks-" + key);
    if (key === "shape") Object.keys(SHAPES).filter(function(s) { return s !== "charm" || charmsReady(); }).forEach(function (s) { box.appendChild(option(s, SHAPES[s].label, "", picture("assets/covers/" + SHAPES[s].cover + ".webp"), "pick-tall")); });
    if (key === "style") SHAPES[answers.shape].kinds.forEach(function (k) {
      var b = option(k.value, k.label, k.note, picture("assets/covers/" + k.value + ".webp"));
      if (isMynsu(k.value)) {
        var note = el("span", "pick-note");
        note.innerHTML = window.LirunelleSale ? window.LirunelleSale.priceLabel(pricing.fromPrice(k.value), !!MYNSU.pieces[k.value].carats, false, k.value) : (MYNSU.pieces[k.value].carats ? "From $" : "$") + pricing.fromPrice(k.value);
        b.querySelector(".pick-words").appendChild(note);
      }
      else if (!isPriced(k.value)) b.querySelector(".pick-words").appendChild(el("span", "pick-soon", "Price coming soon"));
      else if (!isCharm(k.value) && k.value !== "hebrew-name" && pricing.fontsFor && !pricing.fontsFor(k.value).length) b.querySelector(".pick-words").appendChild(el("span", "pick-soon", "Names paused for now"));
      box.appendChild(b);
    });
    if (key === "carat") CARATS.forEach(function (c) {
      var b = option(c[0], c[1], c[2], dot("", "metal-sterling"));
      var p = el("span", "pick-note");
      p.innerHTML = window.LirunelleSale ? window.LirunelleSale.priceLabel(pricing.priceFor(answers.style, "", "", c[0]), false, false, answers.style) : "$" + pricing.priceFor(answers.style, "", "", c[0]);
      b.querySelector(".pick-words").appendChild(p); box.appendChild(b);
    });
    if (key === "birthMonth") MONTHS.forEach(function (m, i) { box.appendChild(option(String(i + 1), m, "", dot(MONTH_HEX[i]))); });
    if (key === "variant") [1, 2, 3, 4, 5].forEach(function (n) {
      /* Jeweliful's own picture of each lettering, so the choice is the real cut */
      var art = picture("assets/catalog/" + answers.style + "-style-" + n + ".webp"); art.className = "pick-art pick-art-wide";
      box.appendChild(option(String(n), "Style " + n, "", art, "pick-tall"));
    });
    if (key === "metal") METALS.forEach(function (m) {
      /* keychains are made plated only */
      if (m[0] === "sterling-silver" && pricing.hasSterling && !pricing.hasSterling(answers.style)) return;
      box.appendChild(option(m[0], m[1], "", dot("", "metal-" + m[2])));
    });
    if (key === "chainStyle") CHAINS.forEach(function (c) {
      var extra = isCharm(answers.style) && pricing.priceFor ? pricing.priceFor(answers.style, answers.metal, c[0]) - pricing.priceFor(answers.style, answers.metal, "cable") : (pricing.chainExtra || {})[c[0]];
      box.appendChild(option(c[0], c[1], c[2] + (extra ? ", +$" + extra : ""), picture("assets/covers/chain-" + c[0] + ".webp")));
    });
    if (key === "chainLength") Object.keys(LENGTH_FALL).forEach(function (l) { box.appendChild(option(l, l + " inches", LENGTH_FALL[l], neckline(+l))); });
    if (key === "font") {
      /* only the fonts Jeweliful offers for this exact piece */
      var allowed = pricing.fontsFor ? pricing.fontsFor(answers.style) : [];
      var chosen = parseInt((answers.font || "").slice(5), 10);
      var list = allFonts || allowed.length <= 8 || allowed.slice(0, 8).indexOf(chosen) < 0 && allowed.indexOf(chosen) >= 0 ? allowed : allowed.slice(0, 8);
      if (!allowed.length) box.appendChild(el("p", "maker-note", "Names on this piece are paused while we confirm which fonts it can be engraved in. You can still send a picture to engrave."));
      list.forEach(function (n) {
        var b = option("font-" + n, answers.name, "", null, "pick-font");
        b.setAttribute("aria-label", "Font " + n);
        b.querySelector(".pick-label").style.fontFamily = '"Jeweliful ' + n + '", serif';
        box.appendChild(b);
      });
      if (list.length < allowed.length) {
        var more = el("button", "maker-more", "See all " + allowed.length + " letterings");
        more.type = "button"; more.setAttribute("data-more", "");
        box.appendChild(more);
      }
    }
    if (key === "name" && answers.style === "two-initial-disc") {
      var form = el("form", "maker-form"), next = el("button", "btn btn-primary", "Next"); next.type = "submit";
      [["firstInitial","First initial","A"], ["secondInitial","Second initial","J"]].forEach(function (field) {
        var label = el("label", "", field[1]), input = el("input"); label.htmlFor = "maker-" + field[0]; input.id = label.htmlFor; input.type = "text"; input.maxLength = 1; input.autocomplete = "off"; input.autocapitalize = "characters"; input.placeholder = field[2]; input.value = answers[field[0]] || "";
        input.addEventListener("input", function () { input.value = /^[A-Za-z]$/.test(input.value) ? input.value.toUpperCase() : ""; answers[field[0]] = input.value; next.disabled = !validAnswer("name"); remember(true); drawLook(false); });
        form.appendChild(label); form.appendChild(input);
      });
      next.disabled = !validAnswer("name"); form.appendChild(el("p", "maker-note", "One English letter in each field. Fixed overlapping serif lettering. Launch price; excluded from other offers.")); form.appendChild(next);
      form.addEventListener("submit", function (e) { e.preventDefault(); if (validAnswer("name")) { answers.name = answers.firstInitial + answers.secondInitial; forward(); } }); return form;
    }
    if (key === "name") {
      var f = el("form", "maker-form"), id = "maker-name";
      var lab = el("label", "", "Up to 10 characters"); lab.htmlFor = id;
      var typed = answers.englishName || (answers.style === "hebrew-name" ? "" : (answers.name || ""));
      var input = el("input"); input.id = id; input.type = "text"; input.dir = "auto"; input.maxLength = nameLimit(); input.autocomplete = "off"; input.placeholder = "Type a name"; input.value = typed;
      if (nameLimit() === 11) lab.textContent = "Up to 11 characters";
      var go = el("button", "btn btn-primary", "Next"); go.type = "submit";
      function nameReady() { return validAnswer("name"); }
      go.disabled = !nameReady();
      var wait = 0;
      function rememberTyped() {
        answers.englishName = input.value.trim();
        if (answers.style !== "hebrew-name") answers.name = answers.englishName;
        go.disabled = !nameReady();
      }
      input.addEventListener("input", function () {
        rememberTyped();
        clearTimeout(wait);
        wait = setTimeout(function () { remember(true); drawLook(false); }, 110);
      });
      f.addEventListener("submit", function (e) {
        e.preventDefault();
        rememberTyped();
        if (answers.style === "hebrew-name") {
          if (!hebrewNameReady()) return;
          answers.name = answers.hebrewName;
        }
        if (nameReady()) forward();
      });
      f.appendChild(lab); f.appendChild(input);
      /* Hebrew spelling and the letter pad appear only after the Hebrew style is chosen */
      if (answers.style === "hebrew-name" && window.LirunelleHebrew && window.LirunelleHebrew.attachTranslator) {
        var translator = window.LirunelleHebrew.attachTranslator(input, {
          after: input,
          hebrewValue: answers.hebrewName || "",
          onChange: function (hebrew) {
            answers.hebrewName = hebrew;
            answers.name = hebrew;
            go.disabled = !nameReady();
            clearTimeout(wait);
            wait = setTimeout(function () { remember(true); drawLook(false); }, 110);
          }
        });
        answers.hebrewName = translator.value();
        lab.textContent = "Type the name in English or Hebrew. The Hebrew spelling is what gets cut.";
        answers.name = answers.hebrewName;
      }
      f.appendChild(go);
      go.disabled = !nameReady();
      /* Current offers, shown early. Matches the cart: the multi-buy saving is
         applied there by itself, and only one discount applies at a time. */
      var multiCopy = "Buy 2 eligible personalized pieces and save 15%, or 3+ and save 20%, applied in cart. One offer per order.";
      var offer = el("p", "maker-offer", pricing.saleVerified ? (pricing.introActive() ? pricing.saleText(pricing.saleCodeAt()) + ", automatically applied in your cart. No code needed. One offer per order." : multiCopy) : "");
      offer.setAttribute("data-intro-offer", "");
      offer.setAttribute("data-after-intro", multiCopy);
      f.appendChild(offer);
      return f;
    }
    if (key === "giftMessage") {
      var g = el("form", "maker-form");
      var gl = el("label", "", "Add a note and we'll print it on a gift card"); gl.htmlFor = "maker-gift";
      var area = el("textarea"); area.id = "maker-gift"; area.rows = 3; area.value = answers.giftMessage || ""; area.placeholder = "Your note";
      var row = el("div", "maker-row");
      var add = el("button", "btn btn-primary", "Next with note"); add.type = "submit"; add.disabled = !area.value.trim();
      var skip = el("button", "btn", "No note, thanks"); skip.type = "button";
      area.addEventListener("input", function () { add.disabled = !area.value.trim(); });
      g.addEventListener("submit", function (e) { e.preventDefault(); if (area.value.trim()) { answers.giftMessage = area.value.trim(); forward(); } });
      skip.addEventListener("click", function () { answers.giftMessage = ""; forward(); });
      row.appendChild(add); row.appendChild(skip);
      g.appendChild(gl); g.appendChild(area); g.appendChild(row);
      return g;
    }
    if (key === "review") return review();
    return box;
  }

  function review() {
    var box = el("div", "maker-review"), list = el("dl");
    path().forEach(function (k) {
      if (k === "review") return;
      var row = el("div");
      row.appendChild(el("dt", "", TITLE[k]));
      row.appendChild(el("dd", "", k === "giftMessage" ? (answers.giftMessage || "None") : shown(k)));
      var b = el("button", "", "Change"); b.type = "button"; b.setAttribute("data-go", k); b.setAttribute("aria-label", "Change " + TITLE[k].toLowerCase());
      row.appendChild(b);
      list.appendChild(row);
    });
    if (isPriced(answers.style) && (!isCharm(answers.style) || charmsReady())) {
      var gem = isMynsu(answers.style);
      ["style", "birthMonth", "variant", "metal", "name", "firstInitial", "secondInitial", "font", "chainStyle", "chainLength", "giftMessage", "carat"].forEach(function (k) {
        var input = maker.querySelector('[data-option="' + k + '"]');
        if (!input) return;
        if (isCharm(answers.style)) { var ch = charmOf(answers.style); input.value = k === "birthMonth" ? (ch.month ? answers.birthMonth || "" : "") : k === "variant" ? (ch.variants ? answers.variant || "" : "") : ["style", "metal", "chainStyle", "chainLength", "giftMessage"].indexOf(k) >= 0 ? (answers[k] || "") : ""; return; }
        if (gem) { input.value = k === "style" || k === "giftMessage" ? (answers[k] || "") : k === "carat" ? (MYNSU.pieces[answers.style].carats ? answers.carat || "2" : "") : k === "metal" ? MYNSU.pieces[answers.style].metal : k === "chainStyle" ? "cable" : k === "chainLength" ? "16" : ""; return; }
        if (answers.style === "two-initial-disc") { input.value = k === "name" ? answers.firstInitial + answers.secondInitial : k === "font" ? "font-7" : k === "chainStyle" ? "cable" : k === "birthMonth" || k === "carat" ? "" : (answers[k] || ""); return; }
        input.value = k === "firstInitial" || k === "secondInitial" ? "" : k === "birthMonth" && answers.style !== "birthstone-bar" && answers.style !== "name-birthstone" ? "" : k === "carat" ? "" : (answers[k] || "");
      });
      var buy = el("div", "maker-buy");
      var amount = pricing.priceFor ? pricing.priceFor(answers.style, answers.metal, answers.chainStyle, answers.carat) : pricing.products.engraved.price;
      var price = el("p", "maker-price", "$" + amount);
      /* Display the same authoritative introductory price, if active. */
      if (window.LirunelleSale) price.innerHTML = window.LirunelleSale.priceLabel(amount, false, true, answers.style);
      buy.appendChild(price);
      buy.appendChild(el("p", "maker-ship", "Free US shipping"));
      if (gem) {
        buy.appendChild(el("p", "maker-ship", MYNSU.shipping));
        buy.appendChild(el("p", "maker-ship", "Ready-to-ship lab-created moissanite (not diamond); GRA certificate for the main stone, not accent stones."));
        buy.appendChild(el("p", "maker-ship", "Adjustable chain, 16 to 17.7 inches. No name, font or chain customization."));
        if (answers.style === "mynsu-romantic-token") {
          buy.appendChild(el("p", "maker-ship", "Collection photo shows the 2 ct equivalent reference; actual stone size varies by your selection. The 3D preview is illustrative."));
        }
      } else {
        if (isCharm(answers.style)) buy.appendChild(el("p", "maker-ship", answers.variant ? "Fixed design, no custom engraving. The 3D letters are close to lettering style " + answers.variant + "; the style picture shows the exact cut." : "Fixed design, no custom engraving."));
        var delivery = el("div", "delivery-estimate", "Estimated US delivery: made to order, tracked shipping.");
        delivery.setAttribute("data-delivery-estimate", "");
        if (window.LirunelleDelivery) window.LirunelleDelivery.render(delivery);
        buy.appendChild(delivery);
      }
      var vd = (pricing.mynsu || {}).valentine || {}, now = Date.now();
      if (gem && vd.end && now < Date.parse(vd.end)) {
        buy.appendChild(el("p", "maker-ship", now < Date.parse(vd.until) ? vd.before : vd.after));
      }
      var add = el("button", "btn btn-primary", "Add to cart"); add.type = "button"; add.setAttribute("data-add-to-cart", "engraved");
      buy.appendChild(add);
      box.appendChild(buy);
    } else {
      var other = SHAPES[answers.shape].kinds.filter(function (k) { return isPriced(k.value); })[0];
      box.appendChild(el("p", "maker-soon", "This design doesn't have a price yet, so it can't be ordered today."));
      var row2 = el("div", "maker-row");
      if (other) {
        var swap = el("button", "btn btn-primary", "Switch to “" + other.label + "”"); swap.type = "button"; swap.setAttribute("data-swap", other.value);
        row2.appendChild(swap);
      }
      var ask = el("a", "btn", "Ask us about it"); ask.href = "contact.html";
      row2.appendChild(ask);
      box.appendChild(row2);
    }
    box.appendChild(list);
    return box;
  }

  function draw(focus) {
    var steps = path(), i = steps.indexOf(step), total = steps.length - 1;
    panel.textContent = "";
    var top = el("div", "maker-top");
    var back = el("button", "maker-back", "Back"); back.type = "button"; back.setAttribute("data-back", "");
    top.appendChild(back);
    if (step !== "review") {
      top.appendChild(el("p", "maker-count", (i + 1) + " of " + total));
    }
    panel.appendChild(top);
    var bar = el("div", "maker-bar"), fill = el("span"); fill.style.width = Math.round((i + (step === "review" ? 0 : 0.5)) / total * 100) + "%";
    bar.setAttribute("aria-hidden", "true"); bar.appendChild(fill); panel.appendChild(bar);
    var h = el("h2", "maker-question", question(step)); h.tabIndex = -1;
    panel.appendChild(h);
    panel.appendChild(body(step));
    if (PICK_STEPS.indexOf(step) >= 0) {
      var actions = el("div", "maker-next-row");
      var note = el("p", "maker-note"); note.setAttribute("data-maker-next-note", ""); note.setAttribute("role", "status"); note.hidden = true;
      var nextButton = el("button", "btn btn-primary maker-next", "Next"); nextButton.type = "button"; nextButton.setAttribute("data-maker-next", "");
      actions.appendChild(note); actions.appendChild(nextButton); panel.appendChild(actions);
      updateNext();
    }
    if (step !== "review") {
      var done = el("div", "maker-done");
      steps.slice(0, i).forEach(function (k) {
        if (!shown(k)) return;
        var b = el("button", "", shown(k)); b.type = "button"; b.setAttribute("data-go", k); b.setAttribute("aria-label", "Change " + TITLE[k].toLowerCase() + ": " + shown(k));
        done.appendChild(b);
      });
      if (done.children.length) panel.appendChild(done);
    }
    if (stage) stage.zoom(step === "chainLength" ? 1.55 : step === "chainStyle" ? 1.2 : 1);
    if (focus) {
      h.focus({ preventScroll: true });
      if (step === "name" && window.matchMedia("(hover: hover)").matches) panel.querySelector("input").focus({ preventScroll: true });
      var gap = maker.getBoundingClientRect().top - headerHeight();
      if (Math.abs(gap) > 4) window.scrollTo({ top: window.scrollY + gap, behavior: stage && !stage.reducedMotion ? "smooth" : "auto" });
    }
  }
  function headerHeight() { var h = document.querySelector(".site-header"); return h ? h.offsetHeight : 0; }
  function syncHeaderHeight() { maker.style.setProperty("--maker-header-height", headerHeight() + "px"); }
  window.addEventListener("resize", syncHeaderHeight);
  var header = document.querySelector(".site-header");
  if (header && window.ResizeObserver) new ResizeObserver(syncHeaderHeight).observe(header);

  /* ---------- moving between questions ---------- */

  /* The browser's own Back button goes back one question. */
  function remember(replace) {
    var data = { maker: step, answers: Object.assign({}, answers) };
    try { history[replace ? "replaceState" : "pushState"](data, ""); } catch (e) {}
  }
  function open(key, how) {
    step = key || "";
    if (step === "review") { var incomplete = path().slice(0,-1).find(function(k) { return !validAnswer(k); }); if (incomplete) step = incomplete; }
    if (!step) resume = "";
    if (how !== "history") remember(how === "replace");
    maker.classList.toggle("is-building", !!step); syncHeaderHeight();
    panel.hidden = !step;
    invite.hidden = !!step;
    if (!step) { answers = {}; at = 0; drawLook(true); parade(); return; }
    if (stage) stage.mode("pose");
    drawLook(false);
    draw(true);
  }
  /* Only an explicit Next/submission advances. Previously selected valid
     options remain visible for browsing. When editing a review step, return
     to the review only after confirming any newly required options. */
  function forward() {
    if (!validAnswer(step)) return;
    var steps = path(), i = steps.indexOf(step), next = steps[i + 1] || "review";
    if (resume && steps.indexOf(resume) > i) {
      var target = steps.indexOf(resume), missing = steps.slice(i + 1, target).find(function(k) { return !validAnswer(k); });
      next = missing || resume;
    }
    if (step === "style" && answers.style === "hebrew-name") next = "name";
    resume = "";
    open(next);
  }

  maker.addEventListener("click", function (e) {
    if (e.target.closest("[data-maker-start]")) { open("shape"); return; }
    if (!step && e.target.closest("[data-maker-stage]") && !(stage && stage.wasDragged())) { open("shape"); return; }
    if (busy) return;
    var nextBtn = e.target.closest("[data-maker-next]");
    if (nextBtn) { if (!nextBtn.disabled && validAnswer(step)) forward(); return; }
    var pick = e.target.closest("[data-pick]");
    if (pick) {
      var value = pick.getAttribute("data-pick"), key = step;
      if (PICK_STEPS.indexOf(key) < 0 || (!charmsReady() && ((key === "shape" && value === "charm") || (key === "style" && isCharm(value))))) return;
      /* a new shape asks its own follow-up again; everything else is kept */
      if (key === "shape" && answers.shape !== value) { if (isMynsu(answers.style)) { delete answers.metal; delete answers.chainLength; delete answers.carat; } delete answers.style; delete answers.birthMonth; }
      if (key === "style" && value !== "birthstone-bar" && value !== "name-birthstone" && !(charmOf(value) || {}).month) delete answers.birthMonth;
      if (key === "style" && answers.style !== value) delete answers.variant;
      if (key === "style" && (value === "name-birthstone" || value === "two-initial-disc")) answers.chainStyle = "cable";
      if (key === "style" && value === "two-initial-disc") answers.font = "font-7";
      if (key === "style" && isMynsu(value)) { answers.metal = MYNSU.pieces[value].metal; answers.chainStyle = "cable"; answers.chainLength = "16"; if (!MYNSU.pieces[value].carats) delete answers.carat; }
      if (key === "style" && !isMynsu(value) && isMynsu(answers.style)) { delete answers.metal; delete answers.chainLength; delete answers.carat; }
      if (key === "style" && value === "hebrew-name") answers.font = "font-1";
      if (key === "style" && value === "name-necklace" && ["font-2", "font-11"].indexOf(answers.font) < 0) answers.font = "font-2";
      answers[key] = value;
      if (key === "style") keepAllowedFont();
      if (key === "style" && value !== "name-necklace" && value !== "two-initial-disc") { if (answers.name) answers.name = answers.name.slice(0,10); if (answers.englishName) answers.englishName = answers.englishName.slice(0,10); }
      if (key === "style" && answers.metal === "sterling-silver" && pricing.hasSterling && !pricing.hasSterling(value)) delete answers.metal;
      if (key === "style" && value === "hebrew-name") {
        if (!answers.hebrewName && window.LirunelleHebrew) answers.hebrewName = window.LirunelleHebrew.transliterate(answers.englishName || answers.name);
        if (answers.hebrewName) answers.name = answers.hebrewName;
      } else if (key === "style" && answers.englishName && value !== "two-initial-disc") {
        answers.name = answers.englishName;
      }
      panel.querySelectorAll("[data-pick]").forEach(function (b) { b.setAttribute("aria-pressed", String(b === pick)); });
      // Reserve a full rotation for actual shape changes. Material, font,
      // chain and length choices update immediately.
      drawLook(key === "shape" || key === "style");
      /* Keep the selected answer and 3D preview on this question. */
      remember(true); updateNext();
      return;
    }
    var go = e.target.closest("[data-go]");
    if (go) { resume = step; open(go.getAttribute("data-go")); return; }
    var swap = e.target.closest("[data-swap]");
    if (swap) {
      answers.style = swap.getAttribute("data-swap"); delete answers.birthMonth; keepAllowedFont();
      if (answers.style === "hebrew-name") {
        answers.font = "font-1";
        if (!answers.hebrewName && window.LirunelleHebrew) answers.hebrewName = window.LirunelleHebrew.transliterate(answers.englishName || answers.name);
        if (answers.hebrewName) answers.name = answers.hebrewName;
        drawLook(true); resume = "review"; open("name"); return;
      } else if (answers.englishName && answers.style !== "two-initial-disc") answers.name = answers.englishName;
      drawLook(true); open("review", "replace"); return;
    }
    if (e.target.closest("[data-more]")) { allFonts = true; var seen = panel.querySelectorAll("[data-pick]").length; draw(false); panel.querySelectorAll("[data-pick]")[seen].focus({ preventScroll: true }); return; }
    if (e.target.closest("[data-back]")) {
      if (resume) { var backTo = resume; resume = ""; open(backTo); return; }
      var steps = path(), i = steps.indexOf(step);
      if (i > 0) open(steps[i - 1]); else open("");
    }
  });
  window.addEventListener("popstate", function (e) {
    var s = e.state || {};
    if (busy) return;
    if (pausedGem(s.answers) || pausedCharm(s.answers)) { answers = {}; drawLook(false); open("shape", "replace"); return; }
    if (!s.maker) { if (step) open("", "history"); return; }
    if (!answers.name) answers = Object.assign({}, s.answers);
    var to = path().indexOf(s.maker) >= 0 ? s.maker : "name";
    if (!validAnswer("shape")) to = "shape";
    else if (to !== "shape" && !validAnswer("style")) to = "style";
    else if (["shape", "style", "name"].indexOf(to) < 0 && !isMynsu(answers.style) && !isCharm(answers.style) && !validAnswer("name")) to = "name";
    drawLook(false);
    open(to, "history");
  });

  /* ---------- begin ---------- */

  var saved = history.state && history.state.maker ? history.state : null;
  if (saved && (pausedGem(saved.answers) || pausedCharm(saved.answers))) saved = null;
  if (saved) answers = Object.assign({}, saved.answers);
  var startInBuilder = !saved && location.hash === "#create";
  /* from the styles page: a moissanite piece arrives already chosen */
  var wantPiece = new URLSearchParams(location.search).get("piece");
  var requestedCharm = isCharm(wantPiece) ? wantPiece : "";
  var unavailablePiece = pausedGem({ style: wantPiece }) || pausedCharm({ style: wantPiece });
  if (unavailablePiece) { saved = null; answers = {}; startInBuilder = true; }
  if (startInBuilder && isCharm(wantPiece) && charmsReady()) {
    answers = { shape: "charm", style: wantPiece };
    wantPiece = charmOf(wantPiece).month ? "birthMonth" : charmOf(wantPiece).variants ? "variant" : "metal";
  } else if (startInBuilder && isMynsu(wantPiece)) {
    answers = { shape: "moissanite", style: wantPiece, metal: MYNSU.pieces[wantPiece].metal, chainStyle: "cable", chainLength: "16" };
    if (!MYNSU.pieces[wantPiece].carats) wantPiece = "giftMessage"; else wantPiece = "carat";
  } else wantPiece = unavailablePiece ? "shape" : "";
  if (startInBuilder) step = wantPiece || "shape";
  ensureFont(lookNow().font).then(function () {
    stage = createStage(stageBox, { state: lookNow(), mode: saved || startInBuilder ? "pose" : "show" });
    if (!stage) showFallback(stageBox, lookNow().style);
    if (saved) open(saved.maker, "history");
    else if (startInBuilder) open(wantPiece || "shape", "replace");
    else parade();
    if (unavailablePiece) { var notice = el("p", "maker-offer", "That design is currently unavailable. Choose one of our personalized styles."); notice.setAttribute("role", "status"); panel.prepend(notice); }
    maker.classList.add("is-ready"); syncHeaderHeight();
    function refreshCharmChoices() {
      if (charmsReady() && requestedCharm && step === "shape" && !answers.shape) {
        answers = {shape: "charm", style: requestedCharm};
        drawLook(false); open(charmOf(requestedCharm).month ? "birthMonth" : charmOf(requestedCharm).variants ? "variant" : "metal", "replace");
        requestedCharm = "";
      } else if (step === "shape" && !busy) draw(false);
    }
    window.addEventListener("lirunelle:pricing-verified", refreshCharmChoices);
    if (pricing.saleVerified) refreshCharmChoices();
  });
}
