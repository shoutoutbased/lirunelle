/* Christmas touches for Dec 24-25, 2026 only. They switch themselves off at
   midnight Eastern time at the end of Christmas Day (Dec 26 00:00 EST =
   05:00 UTC), so nothing has to be removed by hand. */
(function () {
  var END = Date.UTC(2026, 11, 26, 5, 0, 0);
  if (Date.now() >= END) return;
  var root = document.documentElement;
  root.classList.add("is-holiday");

  var css = document.createElement("style");
  css.textContent =
    ".holiday-line{background:#7a1e1e;color:#fbf6ee;text-align:center;font-size:.82rem;letter-spacing:.04em;padding:.45rem 1rem;line-height:1.3}" +
    ".hat-l{position:relative;display:inline-block}" +
    ".hat-l svg{position:absolute;left:-.5em;top:-1.05em;width:1.6em;height:1.6em;transform:rotate(-16deg);pointer-events:none;overflow:visible}" +
    ".holiday-snow{position:fixed;inset:0;pointer-events:none;z-index:15}";
  document.head.appendChild(css);

  var HAT = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M8 46 C14 22 30 8 50 12 C44 18 46 30 52 40 Z" fill="#b3262d"/>' +
    '<path d="M50 12 C44 18 46 30 52 40" fill="none" stroke="#8c1b21" stroke-width="2"/>' +
    '<rect x="4" y="42" width="52" height="11" rx="5.5" fill="#ffffff" stroke="#d8cdbf" stroke-width="1.5"/><circle cx="53" cy="41" r="6.5" fill="#ffffff" stroke="#d8cdbf" stroke-width="1.5"/></svg>';

  function dress() {
    var brand = document.querySelector(".site-header .brand");
    if (brand && !brand.querySelector(".hat-l")) {
      var t = brand.textContent.trim();
      if (t) brand.innerHTML = '<span class="hat-l">' + HAT + t.charAt(0) + "</span>" + t.slice(1);
    }
    var header = document.querySelector(".site-header");
    if (header && !document.querySelector(".holiday-line")) {
      var line = document.createElement("p");
      line.className = "holiday-line";
      line.textContent = "Merry Christmas from Lirunelle";
      header.insertBefore(line, header.firstChild);
    }
    document.querySelectorAll('link[rel="icon"][type="image/png"]').forEach(function (l) { l.href = "/assets/holiday/favicon-32.png"; });
    var ico = document.querySelector('link[rel="icon"][href="/favicon.ico"]');
    if (ico) ico.href = "/assets/holiday/favicon-32.png";
    snow();
  }

  function snow() {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var c = document.createElement("canvas"); c.className = "holiday-snow"; document.body.appendChild(c);
    var ctx = c.getContext("2d"), flakes = [], w, h, dpr = Math.min(window.devicePixelRatio || 1, 2);
    function size() { w = window.innerWidth; h = window.innerHeight; c.width = w * dpr; c.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    size(); window.addEventListener("resize", size);
    var n = Math.round(Math.min(46, w / 28));
    for (var i = 0; i < n; i++) flakes.push({ x: Math.random() * w, y: Math.random() * h, r: 1 + Math.random() * 2.2, s: 0.25 + Math.random() * 0.6, d: Math.random() * 6.28 });
    function tick() {
      if (Date.now() >= END) { c.remove(); return; }
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "rgba(200,206,214,0.75)";
      flakes.forEach(function (f) {
        f.y += f.s; f.d += 0.01; f.x += Math.sin(f.d) * 0.3;
        if (f.y > h + 4) { f.y = -4; f.x = Math.random() * w; }
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.28); ctx.fill();
      });
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", dress); else dress();
})();
