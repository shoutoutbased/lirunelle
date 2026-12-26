/* Run: node checkout-server/pricing.test.cjs
 * No credentials or live network. Executes actual browser config/cart quote and Worker
 * with a deterministic clock and mocked Stripe, including mismatch/expiry paths. */
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const path = require('node:path');
const source = process.argv[2] ? JSON.parse(process.argv[2]) : Object.fromEntries(
  ['assets/pricing-config.js','assets/offers.js','assets/sale-prices.js','checkout-server/worker.js'].map(f=>[f,fs.readFileSync(path.resolve(__dirname,'..',f),'utf8')]));
let clock=Date.parse('2026-12-25T18:00:00Z');
const deadline=Date.parse('2027-01-04T05:00:00Z');
class FakeDate extends Date { static now(){return clock;} }
const dom={readyState:'loading', addEventListener(){}, querySelectorAll(){return [];}, querySelector(){return null;}};
const web={window:{},location:{pathname:'/cart.html',search:''},document:dom,Date:FakeDate,setInterval(){},localStorage:{getItem(){return null},setItem(){},removeItem(){}},sessionStorage:{getItem(){return null},setItem(){}},console};
vm.createContext(web);
vm.runInContext(source['assets/pricing-config.js'],web);
web.window.PROMO_CONFIG={storageKey:'promo',cartKey:'cart'};
vm.runInContext(source['assets/offers.js'].replace(/\}\)\(\);\s*$/, 'window.__test={cartDeal, cleanOptions};})();'),web);
vm.runInContext(source['assets/sale-prices.js'],web);
const P=web.window.PRICING, ui=web.window.__test, sale=web.window.LirunelleSale;
let stripeCalls=[], amountOverride=null, responseError=false, afterFetchClock=null;
const mockFetch=async(url, opts)=>{
  stripeCalls.push({url,opts});
  if(url.endsWith('/expire')) return new Response(JSON.stringify({status:'expired'}),{status:200});
  assert.equal(url,'https://api.stripe.com/v1/checkout/sessions');
  const f=new URLSearchParams(opts.body);
  assert.equal(f.get('allow_promotion_codes'),'false');
  const amount=Array.from(f.keys()).filter(k=>/\[unit_amount\]$/.test(k)).reduce((n,k)=>n+Number(f.get(k))*Number(f.get(k.replace('[price_data][unit_amount]','[quantity]'))),0);
  assert.equal(Number(f.get('metadata[quoted_amount_cents]')),amount);
  if(afterFetchClock!==null) clock=afterFetchClock;
  return new Response(JSON.stringify(responseError ? {error:{code:'test_error'}} : {url:'https://checkout.stripe.com/c/pay/test',id:'cs_test_mock',currency:'usd',amount_total:amountOverride===null?amount:amountOverride}),{status:responseError?400:200});
};
const worker={Date:FakeDate,Request,Response,URL,URLSearchParams,fetch:mockFetch,console};
vm.createContext(worker);
vm.runInContext(source['checkout-server/worker.js'].replace('export default {','globalThis.handler = {')+'\nglobalThis.__test={STYLE_PRICES,MYNSU,MYNSU_LIVE,CHAIN_EXTRA,centsFor,quote,readLines,createSession,INTRO_END,PRICING_VERSION};',worker);
const sw=worker.__test;
const expected={"coin-keychain":58,"vertical-bar-keychain":60,"rectangle-keychain":62,"heart-keychain":64,"coin-pendant":79,"vertical-bar-pendant":82,disc:84,"rectangle-pendant":86,square:86,"vertical-bar":88,"heart-pendant":89,"horizontal-bar":90,heart:92,"name-necklace":94,"hebrew-name":96,"birthstone-bar":98,"name-birthstone":102};
assert.equal(P.checkout.pricingVersion,sw.PRICING_VERSION);
assert.equal(Date.parse(P.checkout.introEndsAt),sw.INTRO_END);
assert.equal(sw.INTRO_END, deadline);
assert.equal(sale.remainingAt(deadline - 1).seconds,1);
assert.equal(sale.remainingAt(deadline).seconds,0);
assert.equal(sale.remainingAt(deadline + 10000).seconds,0);
assert.equal(JSON.stringify(P.styleFonts['name-necklace']),'[2,11]');
assert.equal(P.checkout.giftCardPrice,74);
assert.equal(P.checkout.giftCardSalesPaused,true);
assert.equal(P.checkout.giftCardLink,'');
assert.equal(P.mynsuOn(),false); assert.equal(sw.MYNSU_LIVE,false);
web.location.search='?preview=moissanite'; assert.equal(P.mynsuOn(),false);
assert(!P.pricedStyles.some(s=>s.startsWith('mynsu-')));
let count=0;
function row(style,metal,chain,carat,qty=1) {
  const font=style==='name-necklace'?'font-2':'font-1';
  const gem=P.mynsu.pieces[style];
  return {qty,style,metal,chainStyle:chain,chainLength:'18',font,name:'Claire',design:gem?'':P.styleFonts[style]?.length||style==='hebrew-name'?'':'picture',carat};
}
const items=[];
for(const [style,price] of Object.entries(expected)){
  for(const metal of ['gold-plated','rose-gold-plated','silver-plated',...(style.includes('keychain')?[]:['sterling-silver'])])for(const chain of ['cable','box','figaro','paperclip']){
    let v=price+(metal==='sterling-silver'?20:0)+(!style.includes('keychain')&&['figaro','paperclip'].includes(chain)?16:0);
    assert.equal(P.priceFor(style,metal,chain),v);
    assert.equal(sw.centsFor(style,metal,chain),v*100);
    const l=row(style,metal,chain,'');items.push(l);
    assert.equal(P.discountUnit(v,25),v*.75);
    assert.match(sale.priceLabel(v,false),/sale price/); assert.doesNotMatch(sale.priceLabel(v,false),/<s>|Jan 4 price/);
    count++;
  }
}
const gems={'mynsu-truelove':198,'mynsu-inseparabile':218,'mynsu-endear':188,'mynsu-heaven':208,'mynsu-lullaby':228,'mynsu-romantic-token':{1:118,2:144,3:198}};
for(const [style,val] of Object.entries(gems)){
  const metal=P.mynsu.pieces[style].metal;
  for(const [carat,v] of Object.entries(typeof val==='object'?val:{'':val})){
    assert.equal(P.priceFor(style,metal,'cable',carat),v);
    assert.equal(sw.centsFor(style,metal,'cable',carat),v*100);
    assert.throws(()=>sw.readLines([row(style,metal,'cable',carat)]),/unavailable/);count++;
  }
}
function compare(lines,code){
  const raw=sw.readLines(lines).lines;
  const q=sw.quote(raw,code,clock);
  const c={lines:lines.map(l=>({qty:l.qty,options:l}))};
  const b=ui.cartDeal(c,code);
  assert.equal(b.amountCents,q.amount_cents);
  assert.equal(b.code,q.code);
  return q;
}
async function countdownCase(h, serverClock, shouldShow) {
  let ticks=[], localClock=serverClock+2000, top={hidden:true,innerHTML:''}, end={textContent:'',setAttribute(k,v){this[k]=v;}}, remaining={textContent:'',setAttribute(k,v){this[k]=v;}}, notice={hidden:true,textContent:''};
  let timer={hidden:true,querySelector:q=>q==='[data-sale-deadline]'?end:remaining};
  let d={readyState:'complete',querySelector:q=>q==='[data-sale-countdown]'?timer:q==='[data-sale-expired]'?notice:q==='[data-site-sale-banner]'?top:null,querySelectorAll:q=>q==='[data-site-sale-banner]'?[top]:[]};
  class Clock extends Date { static now(){return localClock;} }
  let w={window:{},document:d,Date:Clock,Intl,fetch:async()=>({ok:true,json:async()=>h}),setInterval:f=>ticks.push(f),location:{search:''},sessionStorage:{getItem(){return null;}}};
  vm.runInNewContext(source['assets/pricing-config.js'],w);
  vm.runInNewContext(source['assets/sale-prices.js'],w);
  await new Promise(r=>setImmediate(r));
  assert.equal(timer.hidden,!shouldShow);
  if(!shouldShow) { assert.doesNotMatch(top.innerHTML,/Ends /); return; }
  assert.match(top.innerHTML,/Ends Jan 3, 2027, 11:59 PM EST/);
  assert.equal(end.datetime,new Date(deadline).toISOString());
  assert.equal(remaining.textContent,'0d 00h 00m 15s');
  localClock+=5000;ticks.forEach(f=>f());assert.equal(remaining.textContent,'0d 00h 00m 10s');
  localClock+=10000;ticks.forEach(f=>f());assert.equal(timer.hidden,true);assert.equal(top.hidden,true);assert.equal(notice.hidden,false);
  assert.match(notice.textContent,/ended/);
}
(async()=>{
  let hr=await worker.handler.fetch(new Request('https://worker.example/health',{headers:{Origin:'https://lirunelle.com'}}),{STRIPE_KEY:'mock'});
  assert.equal(hr.headers.get('Cache-Control'),'no-store');
  let health=await hr.json();
  assert.equal(health.intro_ends_at,new Date(deadline).toISOString());
  assert.equal(health.server_time_ms,clock);
  assert.equal(health.intro_active,true);
  assert.equal(health.pricing_version,P.checkout.pricingVersion);
  let timerHealth={...health,server_time_ms:deadline-15000};
  await countdownCase({...timerHealth,pricing_version:'old'}, deadline-15000, false);
  await countdownCase({...timerHealth,intro_ends_at:new Date(deadline+1000).toISOString()}, deadline-15000, false);
  await countdownCase(timerHealth, deadline-15000, true);
  for(const l of items){compare([l],'');compare([l],'gift25');}
  for(let i=0;i<items.length;i+=7){let a=items[i],b={...items[items.length-1],qty:1},c={...items[0],qty:2};compare([a,b,c],'');compare([a,b,c],'GIFT25');}
  const mix=[row('name-necklace','gold-plated','cable','',2),row('heart','gold-plated','cable','')];
  assert.equal(compare(mix,'').amount_cents,21000);
  assert.equal(compare(mix,'GIFT25').amount_cents,21000);
  assert.equal(compare(mix,'').code,'GIFT25');
  const c=compare(mix,'GIFT25');
  const body={lines:mix,code:'GIFT25',pricing_version:P.checkout.pricingVersion,expected_amount_cents:c.amount_cents};
  const resp=await worker.handler.fetch(new Request('https://worker.example/checkout',{method:'POST',headers:{Origin:'https://lirunelle.com'},body:JSON.stringify(body)}),{STRIPE_KEY:'mock'});
  assert.equal(resp.status,200);
  assert.equal((await resp.json()).amount_cents,c.amount_cents);
  assert.equal(stripeCalls.length,1);
  await assert.rejects(sw.createSession({STRIPE_KEY:'mock'},{...body,expected_amount_cents:1}),/amount_mismatch/);
  await assert.rejects(sw.createSession({STRIPE_KEY:'mock'},{...body,pricing_version:'old'}),/pricing_version/);
  await assert.rejects(sw.createSession({STRIPE_KEY:'mock'},{...body,code:'REFERRAL'}),/promo_invalid/);
  assert.equal(stripeCalls.length,1);
  amountOverride=1;
  await assert.rejects(sw.createSession({STRIPE_KEY:'mock'},body),/amount_mismatch/);
  assert.equal(stripeCalls.length,3);assert.match(stripeCalls[2].url,/expire$/);
  amountOverride=null;responseError=true;
  await assert.rejects(sw.createSession({STRIPE_KEY:'mock'},body),/stripe:test_error/);responseError=false;
  clock=deadline-1;assert.equal(P.introActive(),true);compare(mix,'GIFT25');
  clock=deadline;assert.equal(P.introActive(),false);
  let expiredHealth=await (await worker.handler.fetch(new Request('https://worker.example/health'),{STRIPE_KEY:'mock'})).json();
  assert.equal(expiredHealth.intro_active,false);assert.equal(expiredHealth.intro_ends_at,new Date(deadline).toISOString());
  assert.doesNotMatch(sale.priceLabel(94,false),/GIFT25/);
  assert.equal(ui.cartDeal({lines:mix.map(l=>({qty:l.qty,options:l}))},'GIFT25').code,'MULTI20');
  let callsBefore=stripeCalls.length;
  await assert.rejects(sw.createSession({STRIPE_KEY:'mock'},body),/promo_ended/);
  assert.equal(stripeCalls.length,callsBefore);
  compare(mix,'');
  console.log('PASS:',count,'style/metal/chain/carat price combinations, eligible quotes, automatic promotion, verified shared countdown, mismatch-hidden banner, paused supplier rejection, mixed-cart quotes, exact date boundary, invalid code, mismatch, mocked Stripe failure and session expiry; gift card rights unchanged.');
})().catch(e=>{console.error(e);process.exitCode=1;});
