/* Hebrew name input for the Hebrew name necklace.
   Jeweliful cuts this piece in Hebrew letters, up to 10 letters (spaces not
   counted), and engraves exactly the letters it is sent. So the name field
   takes Hebrew letters only, and a letter pad below it lets anyone without a
   Hebrew keyboard tap the name in. */
(function () {
  var LETTERS = "אבגדהוזחטיכךלמםנןסעפףצץקרשת".split("");
  var MAX = 10;

  var CSS = ".hebrew-pad{display:grid;grid-template-columns:repeat(9,minmax(0,1fr));gap:6px;margin:10px 0 4px;max-width:30rem}" +
    ".hebrew-key{font:600 1.15rem/1 'Frank Ruhl Libre','David',serif;padding:9px 0;border:1px solid rgba(0,0,0,.18);border-radius:8px;background:rgba(255,255,255,.7);color:inherit;cursor:pointer;min-height:40px}" +
    ".hebrew-key:hover,.hebrew-key:focus-visible{border-color:currentColor}" +
    ".hebrew-key-wide{grid-column:span 2;font-size:.95rem}" +
    ".hebrew-note{margin:8px 0 0}" +
    "input[data-hebrew=on]{font-size:1.25rem;letter-spacing:.02em}";
  function addStyle() {
    if (document.getElementById("hebrew-input-css")) return;
    var st = document.createElement("style"); st.id = "hebrew-input-css"; st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }
  function letters(text) { return String(text || "").replace(/[^\u05D0-\u05EA]/g, "").length; }
  /* Hebrew letters and single spaces; a trailing space is kept while typing */
  function tidy(text) {
    var out = String(text || "").replace(/[^\u05D0-\u05EA ]/g, "").replace(/ +/g, " ").replace(/^ /, "");
    var n = 0, cut = "";
    for (var i = 0; i < out.length; i++) {
      var ch = out[i];
      if (ch !== " ") { if (n >= MAX) break; n++; }
      cut += ch;
    }
    return cut;
  }
  function only(text) { return tidy(text).trim(); }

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
    var plain = "Hebrew letters only, up to 10. Use a Hebrew keyboard or tap the letters below.";
    note.textContent = plain;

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

    /* registered first, so it tidies the value before the page reads it */
    input.addEventListener("input", function () {
      var before = input.value, after = tidy(before);
      if (after !== before) input.value = after;
      var dropped = after.replace(/ /g, "").length < before.replace(/[ \s]/g, "").length;
      if (dropped && /[A-Za-z]/.test(before)) note.textContent = "Please type the name in Hebrew letters. Tap the letters below if you don't have a Hebrew keyboard.";
      else if (dropped) note.textContent = "Up to 10 Hebrew letters.";
      else note.textContent = plain;
    }, true);

    var anchor = opts.after || input;
    anchor.parentNode.insertBefore(pad, anchor.nextSibling);
    anchor.parentNode.insertBefore(note, pad);
    if (input.value) input.value = tidy(input.value);
  }

  window.LirunelleHebrew = { attach: attach, only: only, letters: letters, MAX: MAX };
})();
