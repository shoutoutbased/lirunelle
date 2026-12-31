/* Hebrew name input and on-screen transliteration.
   Jeweliful cuts the Hebrew piece in Hebrew letters, up to 10 letters
   (spaces not counted). Shoppers can type an English name and see a
   suggested Hebrew spelling, then edit it. The letter pad stays available. */
(function () {
  var LETTERS = "אבגדהוזחטיכךלמםנןסעפףצץקרשת".split("");
  var MAX = 10;

  var CSS = ".hebrew-pad{display:grid;grid-template-columns:repeat(9,minmax(0,1fr));gap:6px;margin:10px 0 4px;max-width:30rem}" +
    ".hebrew-key{font:600 1.15rem/1 'Frank Ruhl Libre','David',serif;padding:9px 0;border:1px solid rgba(0,0,0,.18);border-radius:8px;background:rgba(255,255,255,.7);color:inherit;cursor:pointer;min-height:40px}" +
    ".hebrew-key:hover,.hebrew-key:focus-visible{border-color:currentColor}" +
    ".hebrew-key-wide{grid-column:span 2;font-size:.95rem}" +
    ".hebrew-note{margin:8px 0 0}" +
    "input[data-hebrew=on]{font-size:1.25rem;letter-spacing:.02em}" +
    ".hebrew-translate{display:grid;gap:.45rem;margin:.7rem 0 .2rem}" +
    ".hebrew-translate label{color:inherit}" +
    ".hebrew-translate input{width:100%;border:0;border-radius:18px;background:#fff;box-shadow:inset 0 0 0 1px rgba(28,25,23,.18);padding:1rem 1.2rem;font:inherit;font-size:1.25rem;letter-spacing:.02em;color:inherit}" +
    ".hebrew-translate input:focus{outline:2px solid currentColor;outline-offset:0}" +
    ".hebrew-translate-help{margin:0;font-size:.88rem;line-height:1.4;color:inherit;opacity:.78}" +
    ".hebrew-spelling-help{display:inline-block;margin:.45rem 0 0;font-weight:600;text-decoration:underline;text-underline-offset:.16em;color:inherit;padding:.4rem 0}.hebrew-spelling-help:focus-visible{outline:2px solid currentColor;outline-offset:3px}";
  function addStyle() {
    if (document.getElementById("hebrew-input-css")) return;
    var st = document.createElement("style"); st.id = "hebrew-input-css"; st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }
  function letters(text) { return String(text || "").replace(/[^\u05D0-\u05EA]/g, "").length; }
  /* The supplier supports up to ten Hebrew letters; its published rule
     excludes spaces from the count. Geresh and other marks are unconfirmed.
     Do not silently normalize, strip, or truncate a customer's spelling. */
  function valid(text) {
    return typeof text === "string" && /^[\u05D0-\u05EA]+(?: [\u05D0-\u05EA]+)*(?![\s\S])/.test(text) && letters(text) <= MAX;
  }
  function guidance(text) {
    if (!text) return "Enter up to 10 Hebrew letters. Single spaces between words do not count.";
    if (/[\u05F3\u05F4'\u2019]/.test(text)) return "Punctuation like geresh is not confirmed for this piece. Contact us to check your spelling; it has not been changed.";
    if (!/^[\u05D0-\u05EA]+(?: [\u05D0-\u05EA]+)*(?![\s\S])/.test(text)) return "Use Hebrew letters and single spaces between words only. Check your exact spelling; it has not been changed.";
    if (letters(text) > MAX) return "This spelling has " + letters(text) + " Hebrew letters; the limit is 10. Edit it yourself or contact us.";
    return letters(text) + " / 10 Hebrew letters. Check the exact spelling before continuing.";
  }
  function only(text) { return String(text == null ? "" : text); }

  /* Common English given names with a widely used Hebrew spelling.
     Anything else is transliterated from the letters, then left editable. */
  var KNOWN = {
    aaron: "אהרן", abigail: "אביגייל", adam: "אדם", alex: "אלכס", alexander: "אלכסנדר",
    alice: "אליס", amanda: "אמנדה", amy: "איימי", andrew: "אנדרו", anna: "אנה",
    anne: "אן", annie: "אני", anthony: "אנתוני", ashley: "אשלי", ava: "אווה",
    benjamin: "בנימין", ben: "בן", brian: "בריאן", chloe: "קלואי", chris: "כריס",
    christian: "כריסטיאן", christina: "כריסטינה", christopher: "כריסטופר", claire: "קלייר",
    daniel: "דניאל", david: "דוד", deborah: "דבורה", diana: "דיאנה", dylan: "דילן",
    elena: "אלנה", elijah: "אליהו", elizabeth: "אליזבת", ella: "אלה", emily: "אמילי",
    emma: "אמה", eric: "אריק", esther: "אסתר", ethan: "איתן", eva: "אווה",
    eve: "חוה", gabriel: "גבריאל", george: "ג׳ורג׳", grace: "גרייס", hannah: "חנה",
    harry: "הארי", helen: "הלן", henry: "הנרי", isaac: "יצחק", isabella: "איזבלה",
    jack: "ג׳ק", jacob: "יעקב", james: "ג׳יימס", jane: "ג׳יין", jason: "ג׳ייסון",
    jennifer: "ג׳ניפר", jessica: "ג׳סיקה", john: "ג׳ון", jonathan: "ג׳ונתן",
    jordan: "ג׳ורדן", joseph: "יוסף", josh: "ג׳וש", joshua: "ג׳ושוע", julia: "ג׳וליה",
    julie: "ג׳ולי", justin: "ג׳סטין", kate: "קייט", katherine: "קתרין", kevin: "קווין",
    laura: "לורה", lauren: "לורן", leah: "לאה", leo: "ליאו", liam: "ליאם",
    lily: "לילי", linda: "לינדה", lisa: "ליסה", lucas: "לוקאס", lucy: "לוסי",
    luke: "לוק", madison: "מדיסון", maria: "מריה", marie: "מארי", mark: "מארק",
    mary: "מרי", matthew: "מתיו", maya: "מאיה", megan: "מייגן", melissa: "מליסה",
    mia: "מיה", michael: "מיכאל", michelle: "מישל", natalie: "נטלי", nathan: "נתן",
    nicholas: "ניקולס", nicole: "ניקול", noah: "נוח", olivia: "אוליביה",
    owen: "אוון", patrick: "פטריק", paul: "פול", peter: "פיטר", rachel: "רחל",
    rebecca: "רבקה", richard: "ריצ׳רד", robert: "רוברט", rose: "רוז", ruby: "רובי",
    ryan: "ראיין", samantha: "סמנתה", samuel: "סמואל", sara: "שרה", sarah: "שרה",
    sophia: "סופיה", sophie: "סופי", stephanie: "סטפני", steven: "סטיבן",
    susan: "סוזן", thomas: "תומאס", victoria: "ויקטוריה", william: "ויליאם",
    zoe: "זואי",
    bella: "בלה", stella: "סטלה", tessa: "טסה", vanessa: "ונסה", alyssa: "אליסה",
    kayla: "קיילה", layla: "ליילה", tina: "טינה", nina: "נינה", luna: "לונה",
    carla: "קרלה", paula: "פולה", aria: "אריה", mila: "מילה", nora: "נורה",
    sienna: "סיינה", brianna: "בריאנה", alana: "אלנה", charlotte: "שרלוט"
  };

  function transliterateWord(raw) {
    var w = String(raw || "").toLowerCase().replace(/[^a-z]/g, "");
    if (!w) return "";
    if (KNOWN[w]) return KNOWN[w];
    var out = "", i = 0;
    function peek(n) { return w.slice(i, i + (n || 1)); }
    function take(n) { var s = w.slice(i, i + n); i += n; return s; }
    function vowel(ch) { return "aeiouy".indexOf(ch) >= 0; }
    function skipDoubled() {
      var prev = w.charAt(i - 1);
      while (i < w.length && w.charAt(i) === prev && !vowel(prev)) i++;
    }
    if (peek(2) === "kn") take(1);
    while (i < w.length) {
      var two = peek(2), three = peek(3), ch = peek(1), next = peek(2).charAt(1) || "";
      if (three === "tch") { out += "צ׳"; take(3); continue; }
      if (two === "sh") { out += "ש"; take(2); continue; }
      if (two === "ch") { out += "צ׳"; take(2); continue; }
      if (two === "th") { out += "ת"; take(2); continue; }
      if (two === "ph") { out += "פ"; take(2); continue; }
      if (two === "kh") { out += "ח"; take(2); continue; }
      if (two === "tz" || two === "ts") { out += "צ"; take(2); continue; }
      if (two === "zh") { out += "ז׳"; take(2); continue; }
      if (two === "ck") { out += "ק"; take(2); continue; }
      if (two === "qu") { out += "קו"; take(2); continue; }
      if (two === "wh") { out += "ו"; take(2); continue; }
      if (two === "ee" || two === "ea") { out += "י"; take(2); continue; }
      if (two === "oo") { out += "ו"; take(2); continue; }
      if (two === "ai" || two === "ay" || two === "ei" || two === "ey") { out += "יי"; take(2); continue; }
      if (two === "oy" || two === "oi") { out += "וי"; take(2); continue; }
      if (two === "ow" || two === "ou") { out += "או"; take(2); continue; }
      if (ch === "a") {
        if (!out) out += "א";
        else if (i === w.length - 1 || (i === w.length - 2 && next === "h")) out += "ה";
        take(1); continue;
      }
      if (ch === "e") {
        if (!out) out += "א";
        else if (i === w.length - 1) { take(1); continue; }
        take(1); continue;
      }
      if (ch === "i" || ch === "y") { out += "י"; take(1); continue; }
      if (ch === "o" || ch === "u") { out += "ו"; take(1); continue; }
      if (ch === "b") { out += "ב"; take(1); skipDoubled(); continue; }
      if (ch === "c") { out += (next === "e" || next === "i" || next === "y") ? "ס" : "ק"; take(1); skipDoubled(); continue; }
      if (ch === "d") { out += "ד"; take(1); skipDoubled(); continue; }
      if (ch === "f") { out += "פ"; take(1); skipDoubled(); continue; }
      if (ch === "g") { out += (next === "e" || next === "i" || next === "y") ? "ג׳" : "ג"; take(1); skipDoubled(); continue; }
      if (ch === "h") { if (!out) out += "ה"; take(1); continue; }
      if (ch === "j") { out += "ג׳"; take(1); continue; }
      if (ch === "k") { out += "ק"; take(1); skipDoubled(); continue; }
      if (ch === "l") { out += "ל"; take(1); skipDoubled(); continue; }
      if (ch === "m") { out += "מ"; take(1); skipDoubled(); continue; }
      if (ch === "n") { out += "נ"; take(1); skipDoubled(); continue; }
      if (ch === "p") { out += "פ"; take(1); skipDoubled(); continue; }
      if (ch === "q") { out += "ק"; take(1); continue; }
      if (ch === "r") { out += "ר"; take(1); skipDoubled(); continue; }
      if (ch === "s") { out += "ס"; take(1); skipDoubled(); continue; }
      if (ch === "t") { out += "ט"; take(1); skipDoubled(); continue; }
      if (ch === "v") { out += "ו"; take(1); continue; }
      if (ch === "w") { out += "ו"; take(1); continue; }
      if (ch === "x") { out += "קס"; take(1); continue; }
      if (ch === "z") { out += "ז"; take(1); skipDoubled(); continue; }
      take(1);
    }
    return out.replace(/מ$/g, "ם").replace(/נ$/g, "ן").replace(/פ$/g, "ף").replace(/כ$/g, "ך").replace(/צ$/g, "ץ");
  }

  function transliterate(text) {
    var src = only(text);
    if (!src) return "";
    // Hebrew or mixed-script input is shown verbatim so invalid characters can be reviewed.
    if (letters(src) || !/^[A-Za-z]+(?:[ -][A-Za-z]+)*(?![\s\S])/.test(src)) return src;
    return src.split(/[ -]/).map(transliterateWord).join(" ");
  }

  function attachPad(input, opts) {
    opts = opts || {};
    addStyle();
    var pad = document.createElement("div");
    pad.className = "hebrew-pad"; pad.dir = "rtl";
    pad.setAttribute("role", "group"); pad.setAttribute("aria-label", "Hebrew letters");
    function key(label, value, cls, aria) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "hebrew-key" + (cls ? " " + cls : ""); b.textContent = label;
      b.setAttribute("data-key", value);
      if (aria) b.setAttribute("aria-label", aria);
      pad.appendChild(b);
    }
    LETTERS.forEach(function (l) { key(l, l); });
    key("רווח", " ", "hebrew-key-wide", "Space");
    key("⌫", "back", "hebrew-key-wide", "Delete a letter");
    function changed() { input.dispatchEvent(new Event("input", { bubbles: true })); }
    pad.addEventListener("click", function (e) {
      var b = e.target.closest("[data-key]");
      if (!b) return;
      var v = b.getAttribute("data-key");
      input.value = v === "back" ? input.value.slice(0, -1) : input.value + v;
      changed();
    });
    var anchor = opts.after || input;
    anchor.parentNode.insertBefore(pad, anchor.nextSibling);
    return pad;
  }

  function attach(input, opts) {
    opts = opts || {};
    if (!input || input.getAttribute("data-hebrew") === "on") return;
    input.setAttribute("data-hebrew", "on");
    addStyle();
    input.dir = "rtl"; input.lang = "he";
    input.removeAttribute("maxlength");
    input.placeholder = "שם בעברית";
    input.setAttribute("autocapitalize", "off"); input.setAttribute("spellcheck", "false");

    var note = document.createElement("p");
    note.className = "hebrew-note small muted";
    note.setAttribute("aria-live", "polite");
    function report() { note.textContent = guidance(input.value); input.setAttribute("aria-invalid", String(!!input.value && !valid(input.value))); }
    input.addEventListener("input", report, true); report();

    var anchor = opts.after || input;
    anchor.parentNode.insertBefore(note, anchor.nextSibling);
    attachPad(input, { after: note });
    // Keep the exact entered spelling, including invalid characters, for correction.
  }

  /* English (or mixed) name field plus an editable Hebrew spelling and pad. */
  function attachTranslator(source, opts) {
    opts = opts || {};
    if (!source || source.getAttribute("data-hebrew-translator") === "on") {
      return source && source._hebrewTranslator;
    }
    source.setAttribute("data-hebrew-translator", "on");
    source.removeAttribute("maxlength");
    addStyle();

    var box = document.createElement("div");
    box.className = "hebrew-translate";
    var id = (source.id || "name") + "-hebrew";
    var lab = document.createElement("label");
    lab.htmlFor = id;
    lab.textContent = "Hebrew spelling";
    var heb = document.createElement("input");
    heb.id = id; heb.type = "text"; heb.dir = "rtl"; heb.lang = "he";
    heb.setAttribute("data-hebrew-result", "");
    heb.setAttribute("autocomplete", "off");
    heb.setAttribute("autocapitalize", "off");
    heb.setAttribute("spellcheck", "false");
    heb.placeholder = "שם בעברית";
    var help = document.createElement("p");
    help.className = "hebrew-translate-help";
    help.id = id + "-help";
    help.setAttribute("aria-live", "polite");
    heb.setAttribute("aria-describedby", help.id);
    box.appendChild(lab); box.appendChild(heb); box.appendChild(help);

    var anchor = opts.after || source;
    anchor.parentNode.insertBefore(box, anchor.nextSibling);
    attachPad(heb, { after: help });

    var edited = false;
    if (opts.hebrewValue) { heb.value = only(opts.hebrewValue); edited = true; }

    function fillFromSource() {
      if (edited && heb.value.trim()) return;
      heb.value = transliterate(source.value);
    }
    function syncHebrew() {
      var blocked = !!heb.value && !valid(heb.value);
      var suggested = !edited && /^[A-Za-z]+(?:[ -][A-Za-z]+)*(?![\s\S])/.test(source.value);
      var unconfirmedMark = /[\u05F3\u05F4'\u2019]/.test(heb.value);
      if (blocked && suggested && unconfirmedMark) {
        help.textContent = "Our suggested spelling includes a punctuation mark the workshop has not confirmed it can cut. We have kept the spelling unchanged. If you already know a supported spelling, edit it above; otherwise, ask us before ordering. ";
      } else {
        help.textContent = "Review the exact Hebrew spelling; you can edit it. " + guidance(heb.value);
      }
      if (blocked) {
        help.textContent += " The preview shows an example until the spelling is supported. ";
        var contact = document.createElement("a"); contact.href = "/contact.html"; contact.textContent = "Ask us about Hebrew spelling"; contact.className = "hebrew-spelling-help"; help.appendChild(contact);
      }
      heb.setAttribute("aria-invalid", String(!!heb.value && !valid(heb.value)));
      if (opts.onChange) opts.onChange(only(heb.value), source.value);
    }
    source.addEventListener("input", function () {
      edited = false;
      fillFromSource();
      syncHebrew();
    });
    heb.addEventListener("input", function () {
      edited = true;
      syncHebrew();
    });
    if (!heb.value) fillFromSource();
    var api = {
      hebrewInput: heb,
      value: function () { return only(heb.value); },
      setHebrew: function (v) { heb.value = only(v); edited = true; syncHebrew(); }
    };
    source._hebrewTranslator = api;
    syncHebrew();
    return api;
  }

  window.LirunelleHebrew = {
    attach: attach,
    attachTranslator: attachTranslator,
    transliterate: transliterate,
    only: only,
    letters: letters,
    valid: valid,
    revision: "hebrew-v1",
    MAX: MAX
  };
})();
