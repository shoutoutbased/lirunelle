/* Ad pixels (Meta and TikTok). Off until an ID is pasted below.
   Paste the Pixel ID from Meta Events Manager and the Pixel ID from TikTok
   Ads Manager > Events. With an ID set, the pixel loads on every page and
   records PageView, AddToCart, InitiateCheckout and Purchase. */
window.LIRUNELLE_PIXELS = {
  meta: "",     // e.g. "123456789012345"
  tiktok: ""    // e.g. "CABCDEFGHIJK1234567"
};
(function () {
  var ids = window.LIRUNELLE_PIXELS || {};
  var meta = /^\d{10,20}$/.test(ids.meta || "") ? ids.meta : "";
  var tiktok = /^[A-Z0-9]{10,30}$/.test(ids.tiktok || "") ? ids.tiktok : "";

  if (meta) {
    !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = "2.0"; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s); }(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
    window.fbq("init", meta);
    window.fbq("track", "PageView");
  }
  if (tiktok) {
    !function (w, d, t) { w.TiktokAnalyticsObject = t; var ttq = w[t] = w[t] || []; ttq.methods = ["page", "track", "identify", "instances", "debug", "on", "off", "once", "ready", "alias", "group", "enableCookie", "disableCookie"]; ttq.setAndDefer = function (t, e) { t[e] = function () { t.push([e].concat(Array.prototype.slice.call(arguments, 0))); }; }; for (var i = 0; i < ttq.methods.length; i++) ttq.setAndDefer(ttq, ttq.methods[i]); ttq.instance = function (t) { for (var e = ttq._i[t] || [], n = 0; n < ttq.methods.length; n++) ttq.setAndDefer(e, ttq.methods[n]); return e; }; ttq.load = function (e, n) { var i = "https://analytics.tiktok.com/i18n/pixel/events.js"; ttq._i = ttq._i || {}; ttq._i[e] = []; ttq._i[e]._u = i; ttq._t = ttq._t || {}; ttq._t[e] = +new Date(); ttq._o = ttq._o || {}; ttq._o[e] = n || {}; var o = d.createElement("script"); o.type = "text/javascript"; o.async = !0; o.src = i + "?sdkid=" + e + "&lib=" + t; var a = d.getElementsByTagName("script")[0]; a.parentNode.insertBefore(o, a); }; ttq.load(tiktok); ttq.page(); }(window, document, "ttq");
  }

  var TT = { AddToCart: "AddToCart", InitiateCheckout: "InitiateCheckout", Purchase: "CompletePayment" };
  /* event: AddToCart | InitiateCheckout | Purchase; value in dollars */
  function track(event, value) {
    var data = typeof value === "number" && value > 0 ? { value: Math.round(value * 100) / 100, currency: "USD" } : {};
    try { if (meta && window.fbq) window.fbq("track", event, data); } catch (e) {}
    try { if (tiktok && window.ttq) window.ttq.track(TT[event] || event, data); } catch (e) {}
  }
  window.LirunellePixels = { track: track, on: !!(meta || tiktok) };
})();
