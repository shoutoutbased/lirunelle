/* Offline coupled pricing parity, including capability compatibility and no stacking. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=process.argv[2]?JSON.parse(process.argv[2]):Object.fromEntries(['assets/pricing-config.js','assets/offers.js','assets/sale-prices.js','checkout-server/worker.js'].map(p=>[p,fs.readFileSync(__dirname+'/../'+p,'utf8')]));
const start=Date.parse('2026-12-28T17:40:00Z'),end=Date.parse('2027-01-03T04:59:00Z');let clock=end,calls=[];
class D extends Date{static now(){return clock}}
const web={window:{},document:{readyState:'loading',addEventListener(){},querySelector(){return null},querySelectorAll(){return[]}},location:{pathname:'/cart.html'},Date:D,localStorage:{getItem(){return null},setItem(){},removeItem(){}},sessionStorage:{getItem(){return null}},setInterval(){},console};
vm.createContext(web);vm.runInContext(src['assets/pricing-config.js'],web);web.window.PROMO_CONFIG={};vm.runInContext(src['assets/offers.js'].replace(/\}\)\(\);\s*$/,'window.__test={cartDeal,quoteCompanion,setTypedCode};})();'),web);const P=web.window.PRICING,ui=web.window.__test;P.saleVerified=true;
const w={Date:D,Request,Response,URL,URLSearchParams,fetch:async(url,opts)=>{assert.equal(url,'https://api.stripe.com/v1/checkout/sessions');let f=new URLSearchParams(opts.body);calls.push(f);const total=[...f.keys()].filter(k=>/\[unit_amount\]$/.test(k)).reduce((s,k)=>s+Number(f.get(k))*Number(f.get(k.replace('[price_data][unit_amount]','[quantity]'))),0);assert.equal(total,Number(f.get('metadata[quoted_amount_cents]')));return new Response(JSON.stringify({url:'https://checkout.stripe.com/c/pay/mock',id:'cs_test_mock',currency:'usd',amount_total:total}),{status:200})}};
vm.createContext(w);vm.runInContext(src['checkout-server/worker.js'].replace('export default {','globalThis.handler={')+'\nglobalThis.test={quote,readLines,centsFor,createSession,PRICING_VERSION};',w);const s=w.test;
const initials=(metal,length='18')=>({qty:1,style:'two-initial-disc',metal,chainStyle:'cable',chainLength:length,font:'font-7',name:'AJ',firstInitial:'A',secondInitial:'J'});
const name=(style,metal,chain)=>({qty:1,style,metal,chainStyle:chain,chainLength:'18',font:style==='hebrew-name'?'font-1':'font-2',name:style==='hebrew-name'?'שירה':'Demo',hebrewReviewed:style==='hebrew-name'?'hebrew-v1':''});
const metals=['gold-plated','rose-gold-plated','silver-plated','sterling-silver'],chains=['cable','box','figaro','paperclip'];
const inits=metals.flatMap(m=>['14','16','18','20','22','24'].map(l=>initials(m,l))),names=['name-necklace','hebrew-name'].flatMap(s=>metals.flatMap(m=>chains.map(c=>name(s,m,c))));
const gem={qty:1,style:'mynsu-romantic-token',metal:'sterling-silver',chainStyle:'cable',chainLength:'16',font:'',name:'',carat:'1'};
function quote(lines,code,cap){P.couplesVerified=cap;let a=ui.cartDeal({lines:lines.map(l=>({qty:l.qty,options:l}))},code),b=s.quote(s.readLines(lines).lines,code,clock,cap);assert.equal(a.amountCents,b.amount_cents);assert.equal(a.code,b.code);return b}
let matrix=0;
for(const time of [start-1,start,end-1,end])for(const a of inits)for(const b of [...inits,...names])for(const manual of ['', 'GIFT25'])for(const cap of [false,true]){
 clock=time;let q=quote([a,b],manual,cap),old=quote([a,b],manual,false);
 if(!cap)assert.equal(q.amount_cents,old.amount_cents);
 else { const expected=Math.round(P.priceFor(a.style,a.metal,'cable')*100)-400+(b.style==='two-initial-disc'?Math.round(P.priceFor(b.style,b.metal,'cable')*100)-400:Math.round(P.priceFor(b.style,b.metal,b.chainStyle)*85));assert.equal(q.amount_cents,Math.min(old.amount_cents,expected)); }
 matrix++;
}
(async()=>{
 clock=end;let a=initials('gold-plated'),b=initials('sterling-silver'),n=name('name-necklace','gold-plated','cable');
 assert.equal(quote([a,a],'',true).amount_cents,7800);assert.equal(quote([b,b],'',true).amount_cents,9800);assert.equal(quote([a,b],'',true).amount_cents,8800);
 assert.equal(quote([a,n],'',true).amount_cents,12995);assert.equal(quote([a,n],'GIFT25',true).amount_cents,12325);assert.equal(quote([a,n],'GIFT25',true).code,'GIFT25');assert.equal(quote([n,n],'',true).amount_cents,18190);
 for(const basket of [[a],[a,a,a],[a,gem],[a,n,gem],[a,{...n,style:'heart',font:'font-1'}],[n,n,gem],[{...a,qty:3}],[gem,gem]])assert.notEqual(quote(basket,'',true).code,'COUPLES');
 let q=quote([{...a,qty:2}],'',true);assert.equal(q.amount_cents,7800);
 const body={lines:[{...a,qty:2}],code:'',pricing_version:s.PRICING_VERSION,couples_capability:'couples-v1',catalog_capability:'mynsu-live-v1',expected_amount_cents:7800};
 await s.createSession({STRIPE_KEY:'mock'},body);const f=calls.at(-1);assert.equal(f.get('line_items[0][price_data][unit_amount]'),'3900');assert.equal(f.get('line_items[0][quantity]'),'2');assert.match(f.get('line_items[0][price_data][product_data][name]'),/\$4 pair saving/);assert.match(f.get('metadata[discount]'),/^COUPLES/);assert.match(f.get('metadata[piece_1]'),/First initial: A, Second initial: J/);
 const prev=calls.length;await assert.rejects(s.createSession({STRIPE_KEY:'mock'},{...body,couples_capability:undefined}),/amount_mismatch/);assert.equal(calls.length,prev);await assert.rejects(s.createSession({STRIPE_KEY:'mock'},{...body,code:'COUPLES'}),/promo_invalid/);assert.equal(calls.length,prev);
 const mixedQuote=quote([a,n],'',true);await s.createSession({STRIPE_KEY:'mock'},{...body,lines:[a,n],expected_amount_cents:mixedQuote.amount_cents});const mixed=calls.at(-1);assert.equal(mixed.get('line_items[0][price_data][unit_amount]'),'3900');assert.equal(mixed.get('line_items[1][price_data][unit_amount]'),'9095');assert.match(mixed.get('line_items[1][price_data][product_data][name]'),/15% pair saving/);
 let health=async(cap)=>await (await w.handler.fetch(new Request('https://worker.example/health?pricing_version=2027-valentine-v7&catalog_capability=mynsu-live-v1'+(cap?'&couples_capability=couples-v1':'')),{STRIPE_KEY:'mock'})).json();
 assert.equal((await health(false)).couples_capability,null);assert.equal((await health(false)).couples_active,false);assert.equal((await health(true)).couples_active,true);clock=end-1;assert.equal((await health(true)).couples_active,true);assert.equal((await health(true)).sale_code,'FLASH50');
 async function browserHealth(h,expected){
  const b={hidden:true}, ctx={window:{dispatchEvent(){}},document:{readyState:'complete',querySelector:s=>s==='[data-site-sale-banner]'?b:null,querySelectorAll:s=>s==='[data-site-sale-banner]'?[b]:[]},Date:D,Intl,Event,setInterval(){},setTimeout(){return 1},clearTimeout(){},location:{search:''},fetch:async url=>{assert(url.includes('couples_capability=couples-v1'));return {ok:true,json:async()=>h}}};
  vm.runInNewContext(src['assets/pricing-config.js'],ctx);vm.runInNewContext(src['assets/sale-prices.js'],ctx);await new Promise(r=>setImmediate(r));
  assert.equal(ctx.window.PRICING.saleVerified,true);assert.equal(ctx.window.PRICING.couplesVerified,expected);
  return ctx.window.PRICING;
 }
 clock=end;const h=await health(true);assert.equal((await browserHealth(h,true)).couplesOn(),true);assert.equal((await browserHealth({...h,couples_capability:null,couples_active:false},false)).couplesOn(),false);
 assert.equal((await browserHealth({...h,couples_active:false},false)).couplesOn(),false);
 clock=end-1;const activeH=await health(true);assert.equal((await browserHealth(activeH,true)).couplesOn(),true);assert.equal(quote([a,a],'',true).amount_cents,7800);assert.equal(quote([a,n],'GIFT25',true).amount_cents,9650);
 clock=end;P.couplesVerified=true;let pair=ui.quoteCompanion({engraved:1,lines:[{qty:1,options:a}]},'two-initial-disc');assert.equal(pair.total,7800);assert.equal(pair.first,3900);assert.equal(pair.second,3900);assert.equal(pair.kind,'couples');
 console.log('PASS',matrix,'pair capability/date/manual parity cases; exact $78/$98, mixed $129.95, best offer, exclusions, max quantity and mock Stripe cents; no live payment');
})().catch(e=>{console.error(e);process.exitCode=1});
