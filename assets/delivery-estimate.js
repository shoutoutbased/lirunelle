/* Estimated US arrival from order date, not a tracking promise. Uses
   fulfillment time in New York and conservative 7–12 business days. */
(function () {
  "use strict";
  var DAY = 86400000, zone = "America/New_York";
  function localDay(now) {
    var parts = new Intl.DateTimeFormat("en-US", {timeZone: zone,year:"numeric",month:"numeric",day:"numeric"}).formatToParts(new Date(now));
    var v = {}; parts.forEach(function(p){ v[p.type] = p.value; });
    return new Date(Date.UTC(+v.year,+v.month-1,+v.day));
  }
  function utc(y,m,d) { return new Date(Date.UTC(y,m,d)); }
  function observed(y,m,d) { var t=utc(y,m,d), day=t.getUTCDay(); return t.getTime()+(day===6?-DAY:day===0?DAY:0); }
  function nth(y,m,weekday,n) { var t=utc(y,m,1), d=(weekday-t.getUTCDay()+7)%7; return utc(y,m,1+d+(n-1)*7).getTime(); }
  function last(y,m,weekday) { var t=utc(y,m+1,0); return t.getTime()-((t.getUTCDay()-weekday+7)%7)*DAY; }
  function holidays(y) {
    return [observed(y,0,1),nth(y,0,1,3),nth(y,1,1,3),last(y,4,1),observed(y,5,19),observed(y,6,4),
      nth(y,8,1,1),nth(y,9,1,2),observed(y,10,11),nth(y,10,4,4),observed(y,11,25),observed(y+1,0,1)];
  }
  function businessDay(t) { var day=t.getUTCDay();return day!==0&&day!==6&&holidays(t.getUTCFullYear()).indexOf(t.getTime())<0; }
  function addBusiness(t,n) { var x=new Date(t);while(n>0){x=new Date(x.getTime()+DAY);if(businessDay(x))n--;}return x; }
  function estimate(now) {
    var t=localDay(now==null?Date.now():now), first=addBusiness(t,7), lastDate=addBusiness(t,12), cross=first.getUTCFullYear()!==lastDate.getUTCFullYear();
    var fmt=new Intl.DateTimeFormat("en-US",{timeZone:"UTC",month:"short",day:"numeric",...(cross?{year:"numeric"}:{})});
    return {first:first,last:lastDate,label:fmt.format(first)+" – "+fmt.format(lastDate)};
  }
  function render(node,now) {
    if (!node) return;
    now=now==null?Date.now():now;
    var e=estimate(now), vd=(window.PRICING&&window.PRICING.mynsu&&window.PRICING.mynsu.valentine)||{};
    var strong=document.createElement("strong"), small=document.createElement("span");
    strong.textContent="Estimated US delivery: "+e.label;
    small.textContent="Made to order · 7–12 business days, excluding weekends and US federal holidays. Production and carrier timing may vary.";
    node.textContent="";node.appendChild(strong);node.appendChild(small);
    if(vd.end&&now<Date.parse(vd.end)){var seasonal=document.createElement("span");seasonal.textContent=now<Date.parse(vd.until)?vd.before:vd.after;node.appendChild(seasonal);}
  }
  function refresh(){document.querySelectorAll("[data-delivery-estimate]").forEach(function(node){render(node);});}
  window.LirunelleDelivery={estimate:estimate,render:render};
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",refresh);else refresh();
  document.addEventListener("visibilitychange",function(){if(!document.hidden)refresh();});
  var today=localDay(Date.now()).getTime();
  setInterval(function(){var day=localDay(Date.now()).getTime();if(day!==today){today=day;refresh();}},60000);
})();
