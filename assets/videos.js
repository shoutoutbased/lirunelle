/* "Worn by you": Lirunelle's own posted videos. The TikTok profile embed
   shows the account's latest videos; add Instagram post or Reel links to
   INSTAGRAM to show those too. Nothing loads from TikTok or Instagram
   until the section is scrolled near. */
(function () {
  var TIKTOK_USER = "lirunelle";
  var INSTAGRAM = []; /* e.g. "https://www.instagram.com/reel/XXXXXXXX/" */
  var grids = document.querySelectorAll("[data-worn-grid]");
  if (!grids.length) return;
  if (!TIKTOK_USER && !INSTAGRAM.length) { grids.forEach(function (g) { var sec = g.closest(".worn"); if (sec) sec.hidden = true; }); return; }
  function loadScript(src) {
    if (document.querySelector('script[src="' + src + '"]')) return;
    var s = document.createElement("script"); s.async = true; s.src = src; document.body.appendChild(s);
  }
  function fill(grid) {
    if (grid.getAttribute("data-filled")) return;
    grid.setAttribute("data-filled", "1");
    if (TIKTOK_USER) {
      var q = document.createElement("blockquote");
      q.className = "tiktok-embed";
      q.setAttribute("cite", "https://www.tiktok.com/@" + TIKTOK_USER);
      q.setAttribute("data-unique-id", TIKTOK_USER);
      q.setAttribute("data-embed-type", "creator");
      q.style.maxWidth = "780px"; q.style.minWidth = "288px"; q.style.margin = "0 auto";
      var sec = document.createElement("section");
      var a = document.createElement("a"); a.target = "_blank"; a.rel = "noopener"; a.href = "https://www.tiktok.com/@" + TIKTOK_USER + "?refer=creator_embed"; a.textContent = "@" + TIKTOK_USER + " on TikTok";
      sec.appendChild(a); q.appendChild(sec);
      var wrap = document.createElement("div"); wrap.className = "worn-embed"; wrap.appendChild(q);
      grid.appendChild(wrap);
      loadScript("https://www.tiktok.com/embed.js");
    }
    INSTAGRAM.forEach(function (url) {
      var b = document.createElement("blockquote");
      b.className = "instagram-media"; b.setAttribute("data-instgrm-permalink", url); b.setAttribute("data-instgrm-version", "14");
      var w = document.createElement("div"); w.className = "worn-embed"; w.appendChild(b);
      grid.appendChild(w);
    });
    if (INSTAGRAM.length) {
      if (window.instgrm && window.instgrm.Embeds) window.instgrm.Embeds.process();
      else loadScript("https://www.instagram.com/embed.js");
    }
  }
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { fill(e.target); io.unobserve(e.target); } });
    }, { rootMargin: "400px 0px" });
    grids.forEach(function (g) { io.observe(g); });
  } else grids.forEach(fill);
})();
