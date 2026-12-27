/* "Worn by you" video strip. Self-hosted, compressed cuts for now; once a
   video is posted, put its TikTok video id in tiktok or its Instagram Reel
   code in reel and the tile shows that post instead. */
(function () {
  var VIDEOS = [
    { src: "assets/video/valentines-dinner.mp4", poster: "assets/video/valentines-dinner.jpg", label: "Valentine's dinner fit with the Hebrew name necklace", shop: "product-engraved.html?style=hebrew-name", tiktok: "", reel: "" },
    { src: "assets/video/staying-in.mp4", poster: "assets/video/staying-in.jpg", label: "Staying in with the Hebrew name necklace", shop: "product-engraved.html?style=hebrew-name", tiktok: "", reel: "" }
  ];
  var grids = document.querySelectorAll("[data-worn-grid]");
  if (!grids.length) return;
  var canObserve = "IntersectionObserver" in window;
  var watcher = canObserve ? new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      var v = entry.target;
      if (entry.isIntersecting) {
        if (!v.src) { v.src = v.getAttribute("data-src"); }
        var p = v.play(); if (p && p.catch) p.catch(function () {});
      } else if (!v.paused) { v.pause(); }
    });
  }, { rootMargin: "200px 0px", threshold: 0.25 }) : null;
  function embed(item) {
    var f = document.createElement("iframe");
    f.loading = "lazy";
    f.title = item.label;
    f.allow = "encrypted-media; fullscreen";
    f.src = item.tiktok ? "https://www.tiktok.com/embed/v2/" + encodeURIComponent(item.tiktok) : "https://www.instagram.com/reel/" + encodeURIComponent(item.reel) + "/embed";
    return f;
  }
  grids.forEach(function (grid) {
    VIDEOS.forEach(function (item) {
      var cell = document.createElement("div");
      var tile = document.createElement("div");
      tile.className = "worn-tile";
      if (item.tiktok || item.reel) {
        tile.appendChild(embed(item));
      } else {
        var v = document.createElement("video");
        v.muted = true; v.loop = true; v.playsInline = true;
        v.setAttribute("muted", ""); v.setAttribute("playsinline", ""); v.setAttribute("preload", "none");
        v.poster = item.poster; v.setAttribute("aria-label", item.label);
        v.setAttribute("data-src", item.src);
        var btn = document.createElement("button");
        btn.type = "button"; btn.className = "worn-sound"; btn.textContent = "Tap for sound";
        var toggle = function () {
          if (!v.src) v.src = item.src;
          v.muted = !v.muted;
          btn.textContent = v.muted ? "Tap for sound" : "Sound off";
          var p = v.play(); if (p && p.catch) p.catch(function () {});
        };
        btn.addEventListener("click", function (e) { e.stopPropagation(); toggle(); });
        v.addEventListener("click", toggle);
        tile.appendChild(v); tile.appendChild(btn);
        if (watcher) watcher.observe(v); else v.src = item.src;
      }
      cell.appendChild(tile);
      if (item.shop) {
        var a = document.createElement("a");
        a.className = "worn-shop"; a.href = item.shop; a.textContent = "Shop the Hebrew name necklace";
        cell.appendChild(a);
      }
      grid.appendChild(cell);
    });
  });
})();
