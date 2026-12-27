/* Social post cards. This list stays empty until Joshua selects a public post
   for the site, its canonical URL and shoppable destination are verified, and
   the correct piece is identified. Never paste a share-wrapper URL as a code.
   Do not download or host the post media. The optional native player is only
   enabled after the actual official embed and its media permissions are
   verified; a direct post link works without loading the player.
   Entry: { platform, postUrl, label, productUrl, productLabel,
            publicVerified: true, embedVerified: false, poster: "assets/..." }
   Instagram only: set embedUrl to the verified official same-post iframe URL.
   TikTok: the official player route is derived from the canonical post ID.
*/
(function () {
  /* Joshua's own posts, picked by him Dec 27, 2026 (canonical post URLs,
     official Instagram embeds checked to load). */
  var VIDEOS = [
    { platform: "instagram", postUrl: "https://www.instagram.com/reel/DhYkMN0hg74/", embedUrl: "https://www.instagram.com/reel/DhYkMN0hg74/embed/",
      label: "The Hebrew name chain, out at night", productUrl: "/product-engraved.html?style=hebrew-name", productLabel: "the Hebrew name necklace",
      publicVerified: true, embedVerified: true },
    { platform: "instagram", postUrl: "https://www.instagram.com/reel/DhYdlBdB7BJ/", embedUrl: "https://www.instagram.com/reel/DhYdlBdB7BJ/embed/",
      label: "The heart, up close", productUrl: "/product-engraved.html?style=heart", productLabel: "the heart necklace",
      publicVerified: true, embedVerified: true },
    { platform: "instagram", postUrl: "https://www.instagram.com/reel/DhYnKythpIa/", embedUrl: "https://www.instagram.com/reel/DhYnKythpIa/embed/",
      label: "Custom Hebrew name chains", productUrl: "/product-engraved.html?style=hebrew-name", productLabel: "the Hebrew name necklace",
      publicVerified: true, embedVerified: true }
  ];
  var grids = document.querySelectorAll("[data-worn-grid]");
  if (!grids.length) return;

  function post(item) {
    if (!item || item.publicVerified !== true || typeof item.label !== "string" || !item.label.trim() ||
        typeof item.productLabel !== "string" || !item.productLabel.trim()) return null;
    var u, shop;
    try {
      u = new URL(item.postUrl);
      shop = new URL(item.productUrl, "https://lirunelle.com/");
    } catch (_) { return null; }
    if (u.protocol !== "https:" || u.username || u.password ||
        shop.origin !== "https://lirunelle.com" || shop.username || shop.password ||
        !["/product-engraved.html", "/product-engraved-men.html", "/index.html", "/collection.html"].includes(shop.pathname) ||
        (shop.pathname === "/index.html" && shop.hash !== "#create")) return null;

    var platform, player = "", path, match;
    if (item.platform === "tiktok" && u.host === "www.tiktok.com" &&
        (match = /^\/@([A-Za-z0-9_.]+)\/video\/([0-9]{10,25})\/?$/.exec(u.pathname))) {
      platform = "TikTok";
      path = "/@" + match[1] + "/video/" + match[2];
      if (item.embedVerified === true) player = "https://www.tiktok.com/player/v1/" + match[2] + "?autoplay=0&controls=1&rel=0";
    } else if (item.platform === "instagram" && u.host === "www.instagram.com" &&
        (match = /^\/(reel|p)\/([A-Za-z0-9_-]{5,30})\/?$/.exec(u.pathname))) {
      platform = "Instagram"; path = "/" + match[1] + "/" + match[2] + "/";
      // Verify the actual official player for this specific post at setup time.
      if (item.embedVerified === true && item.embedUrl === "https://www.instagram.com" + path + "embed/") player = item.embedUrl;
    } else return null;
    var poster = typeof item.poster === "string" && /^\/?assets\/[A-Za-z0-9/_-]+\.(?:webp|jpg|jpeg|png)$/i.test(item.poster) ? "/" + item.poster.replace(/^\//, "") : "";
    return { label: item.label.trim(), productLabel: item.productLabel.trim(), productUrl: shop.pathname + shop.search + shop.hash,
      platform: platform, postUrl: u.origin + path, player: player, poster: poster };
  }

  function make(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }
  function externalLink(item, label, cls) {
    var a = make("a", cls, label);
    a.href = item.postUrl; a.target = "_blank"; a.rel = "noopener noreferrer";
    return a;
  }

  function card(item) {
    var cell = make("article", "worn-card");
    var tile = make("div", "worn-tile");
    var preview = make("div", "worn-facade");
    if (item.poster) {
      var img = make("img", "worn-poster");
      img.alt = ""; img.src = item.poster; img.loading = "lazy";
      preview.appendChild(img);
    }
    var cover = make("div", "worn-facade-content");
    cover.appendChild(make("span", "worn-platform", item.platform));
    cover.appendChild(make("span", "worn-label", item.label));
    var status = make("p", "worn-player-status");
    status.setAttribute("role", "status"); status.hidden = true;
    if (item.player) {
      var button = make("button", "worn-play", "Load " + item.platform + " video");
      button.type = "button";
      cover.appendChild(button);
      button.addEventListener("click", function () {
        if (button.disabled) return;
        button.disabled = true;
        var f = make("iframe", "worn-frame");
        f.title = item.label + " on " + item.platform;
        f.allow = "encrypted-media; fullscreen";
        f.setAttribute("allowfullscreen", "");
        f.referrerPolicy = "strict-origin-when-cross-origin";
        var fail = function () {
          f.hidden = true; status.textContent = "Player unavailable. Use the original post link below."; status.hidden = false;
        };
        f.addEventListener("error", fail);
        if (item.platform === "TikTok") {
          window.addEventListener("message", function (e) {
            if (e.origin !== "https://www.tiktok.com" || e.source !== f.contentWindow || !e.data || e.data["x-tiktok-player"] !== true) return;
            if (e.data.type === "onPlayerError" || e.data.type === "onError") fail();
          });
        }
        tile.classList.add(item.platform === "Instagram" ? "worn-instagram-loaded" : "worn-tiktok-loaded");
        preview.hidden = true;
        tile.appendChild(f);
        f.src = item.player;
      });
    } else {
      cover.appendChild(externalLink(item, "Watch on " + item.platform, "worn-play"));
    }
    preview.appendChild(cover);
    tile.appendChild(preview);
    cell.appendChild(tile);
    cell.appendChild(status);
    // These stay accessible if the third-party player fails or is blocked.
    cell.appendChild(externalLink(item, "Watch on " + item.platform, "worn-post"));
    var shop = make("a", "worn-shop", "Shop " + item.productLabel);
    shop.href = item.productUrl; cell.appendChild(shop);
    return cell;
  }

  var ready = VIDEOS.map(post).filter(Boolean);
  grids.forEach(function (grid) {
    var section = grid.closest(".worn");
    if (section) section.hidden = !ready.length;
    ready.forEach(function (item) { grid.appendChild(card(item)); });
  });
  /* Instagram's own player shows the post's cover, so load it once the
     section is near the screen instead of showing a blank tile. */
  if ("IntersectionObserver" in window) {
    var near = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        near.unobserve(e.target);
        var b = e.target.querySelector(".worn-play");
        if (b && b.tagName === "BUTTON" && /Instagram/.test(b.textContent)) b.click();
      });
    }, { rootMargin: "300px 0px" });
    document.querySelectorAll(".worn-card").forEach(function (c) { near.observe(c); });
  }
})();
