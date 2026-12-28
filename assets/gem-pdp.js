/* Direct fixed-piece PDPs reuse offers.js's existing verified cart contract.
   No stock assertion is made here: draft release requires a fresh supplier check. */
(function(){
  function init(){
    var page=document.querySelector("[data-gem-pdp]"); if(!page)return;
    var P=window.PRICING, style=page.dataset.gemStyle, expected=Number(page.dataset.gemPrice),
      button=page.querySelector("[data-add-to-cart]"),status=page.querySelector("[data-gem-status]"),
      retry=page.querySelector("[data-gem-retry]"),price=page.querySelector("[data-gem-display-price]");
    function verified(){
      return !!(P && P.mynsuOn && P.mynsuOn() && P.saleVerified === true &&
        P.mynsu && P.mynsu.pieces[style] && !P.mynsu.pieces[style].carats &&
        P.fromPrice(style)===expected && P.pricedStyles.indexOf(style)>=0 &&
        P.discountPercent(style,P.saleCodeAt())===0);
    }
    function refresh(){
      var ready=verified();
      button.disabled=!ready;
      retry.hidden=!(P && P.saleHealthFailed);
      status.textContent=ready?"Fixed price · Excluded from promotions.":P&&P.saleHealthFailed?"Price check unavailable. Please retry.":P&&P.saleVerified?"This piece is temporarily unavailable.":"Confirming current pricing.";
      price.hidden=!!(P&&P.saleVerified&&P.fromPrice(style)!==expected);
    }
    // Capture before the delegated offers click handler, including synthetic clicks.
    button.addEventListener("click",function(e){if(!verified()){e.preventDefault();e.stopImmediatePropagation();refresh();}},true);
    retry.addEventListener("click",function(){if(window.LirunelleSale)window.LirunelleSale.retry();});
    window.addEventListener("lirunelle:pricing-verified",refresh);
    refresh();
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();
