/* Run with node checkout-server/pricing.test.cjs. Offline mocked Stripe only.
 * A missing release timestamp stays unset in production; tests inject a fixed
 * fixture instant into the actual source, never use a per-cart deadline. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
let sources=process.argv[2]?JSON.parse(process.argv[2]):Object.fromEntries(['assets/pricing-config.js','assets/offers.js','assets/sale-prices.js','assets/hebrew-input.js','assets/necklace-3d.js','checkout-server/worker.js'].map(f=>[f,fs.readFileSync(path.resolve(__dirname,'..',f),'utf8')]));
const fixture='2026-12-28T17:40:00.000Z',start=Date.parse(fixture),end=Date.parse('2027-01-03T04:59:00.000Z'),legacyEnd=Date.parse('2027-01-04T05:00:00Z');
let clock=start-1000;
class FakeDate extends Date{static now(){return clock}}
const fixed={...sources,'assets/pricing-config.js':sources['assets/pricing-config.js'].replace(/flashStartsAt: (?:null|"[^"]+")/,'flashStartsAt: "'+fixture+'"'),'checkout-server/worker.js':sources['checkout-server/worker.js'].replace(/const FLASH_START_ISO = (?:null|"[^"]+");/,'const FLASH_START_ISO = "'+fixture+'";')};
function browser(src){
 const ctx={window:{},document:{readyState:'loading',addEventListener(){},querySelectorAll(){return[]},querySelector(){return null}},location:{pathname:'/cart.html',search:''},Date:FakeDate,setInterval(){},localStorage:{getItem(k){return k==='lirunelle_promo_code'?'GIFT25':null},setItem(){},removeItem(){}},sessionStorage:{getItem(){return null},setItem(){}},console};
 vm.createContext(ctx);vm.runInContext(src['assets/pricing-config.js'],ctx);ctx.window.PROMO_CONFIG={storageKey:'promo',cartKey:'cart'};vm.runInContext(src['assets/hebrew-input.js'],ctx);
 vm.runInContext(src['assets/offers.js'].replace(/\}\)\(\);\s*$/,'window.__test={cartDeal,cleanOptions,typedCode,setTypedCode,validHebrewOptions,needsHebrewReview,readProductOptions};})();'),ctx);
 return ctx.window;
}
let calls=[],override=null,advanceBeforeStripe=null;
const worker={Date:FakeDate,Request,Response,URL,URLSearchParams,console,fetch:async(url,opts)=>{
 calls.push({url,opts});
 if(url.endsWith('/expire'))return new Response('{"status":"expired"}',{status:200});
 assert.equal(url,'https://api.stripe.com/v1/checkout/sessions');
 const f=new URLSearchParams(opts.body);assert.equal(f.get('allow_promotion_codes'),'false');
 const amount=[...f.keys()].filter(k=>/\[unit_amount\]$/.test(k)).reduce((sum,k)=>sum+Number(f.get(k))*Number(f.get(k.replace('[price_data][unit_amount]','[quantity]'))),0);
 assert.equal(Number(f.get('metadata[quoted_amount_cents]')),amount);
 return new Response(JSON.stringify({url:'https://checkout.stripe.com/c/pay/mock',id:'cs_test_mock',currency:'usd',amount_total:override??amount}),{status:200});
}};
vm.createContext(worker);vm.runInContext(fixed['checkout-server/worker.js'].replace('export default {','globalThis.handler = {')+'\nglobalThis.test={STYLE_PRICES,MYNSU_LIVE,PRICING_VERSION,LEGACY_VERSION,FLASH_START,FLASH_END,INTRO_END,discountPercent,saleCodeAt,saleEndAt,readLines,centsFor,quote,createSession};',worker);
const sw=worker.test,web=browser(fixed),P=web.PRICING,ui=web.__test;
const H=web.LirunelleHebrew, exact='דניאל אברהם', geresh='ג׳ורג׳ ג׳ונתן';
const renderer=vm.runInNewContext('('+sources['assets/necklace-3d.js'].match(/export function hebrewOnly\(text\) \{[\s\S]*?\n\}/)[0].replace('export ','')+')');
assert.equal(H.letters(exact),10);assert.equal(exact.length,11);assert.equal(H.transliterate('Daniel'),'דניאל');
assert.equal(H.transliterate(exact),exact);assert.equal(H.transliterate(geresh),geresh);assert.equal(H.only(geresh),geresh);
for(const s of [exact,'שירה','אב ג ד ה ו ז ח ט י']){assert(H.valid(s));assert.equal(renderer(s),s);}
for(const s of [geresh,'דניאל  אברהם',' דניאל','דניאל ','אבגדהוזחטיכ','דניאל1','דניאל A','דָניאל','דניאל\u200f','דניאל\n','']){assert.equal(H.valid(s),false,s);assert.equal(renderer(s),'',s);assert.equal(H.only(s),s);}

assert.equal(P.checkout.pricingVersion,sw.PRICING_VERSION);assert.equal(sw.FLASH_START,start);assert.equal(sw.FLASH_END,end);assert.equal(sw.FLASH_END,Date.parse(P.checkout.flashEndsAt));assert(sw.FLASH_END-sw.FLASH_START>86400000);
assert.equal(P.mynsuOn(),true);assert.equal(sw.MYNSU_LIVE,true);assert.equal(P.checkout.giftCardSalesPaused,true);assert.equal(ui.typedCode(),'');ui.setTypedCode('GIFT25');assert.equal(ui.typedCode(),'GIFT25');ui.setTypedCode('');
const expected={"coin-keychain":71,"vertical-bar-keychain":73,"rectangle-keychain":75,"heart-keychain":77,"coin-pendant":92,"vertical-bar-pendant":95,disc:97,"rectangle-pendant":99,square:99,"vertical-bar":101,"heart-pendant":102,"horizontal-bar":103,heart:105,"name-necklace":107,"hebrew-name":109,"birthstone-bar":111,"name-birthstone":115};
function row(style,metal,chain,qty=1){return{qty,style,metal,chainStyle:chain,chainLength:'18',font:style==='name-necklace'?'font-2':'font-1',name:style==='hebrew-name'?'דניאל אברהם':'Claire',hebrewReviewed:style==='hebrew-name'?'hebrew-v1':'',birthMonth:'7',design:P.styleFonts[style]?.length||style==='hebrew-name'?'':'picture'};}
function compare(lines,typed=''){const q=sw.quote(sw.readLines(lines).lines,typed,clock),b=ui.cartDeal({lines:lines.map(l=>({qty:l.qty,options:l}))},typed);assert.equal(b.amountCents,q.amount_cents);assert.equal(b.code,q.code);return q;}
const items=[];
for(const [style,base] of Object.entries(expected))for(const metal of ['gold-plated','rose-gold-plated','silver-plated',...(style.includes('keychain')?[]:['sterling-silver'])])for(const chain of ['cable','box','figaro','paperclip']){
 if(style==='name-birthstone'&&chain!=='cable'){assert.throws(()=>sw.readLines([row(style,metal,chain)]),/chain_unavailable/);continue;}
 const regular=base+(metal==='sterling-silver'?20:0)+(!style.includes('keychain')&&['figaro','paperclip'].includes(chain)?21:0);
 const flashPct=style.includes('keychain')?40:metal==='sterling-silver'&&['figaro','paperclip'].includes(chain)?35:50;
 assert.equal(P.priceFor(style,metal,chain),regular);assert.equal(sw.centsFor(style,metal,chain),regular*100);
 items.push(row(style,metal,chain));
 for(const [t,code,pct] of [[start-1,'',0],[start,'FLASH50',flashPct],[end-1,'FLASH50',flashPct],[end,'',0]]){
  clock=t;assert.equal(P.saleCodeAt(),code);assert.equal(sw.saleCodeAt(t),code);assert.equal(P.discountPercent(style,code,metal,chain),pct);assert.equal(compare([items.at(-1)]).amount_cents,Math.round(regular*100*(100-pct)/100)); assert.equal(compare([items.at(-1)],'GIFT25').amount_cents,Math.round(regular*100*(100-Math.max(pct,25))/100));
 }
}
const initials = (metal="gold-plated",length="18",qty=1)=>({qty,style:"two-initial-disc",metal,chainStyle:"cable",chainLength:length,font:"font-7",name:"AJ",firstInitial:"A",secondInitial:"J",design:""});
for (const metal of ["gold-plated","rose-gold-plated","silver-plated","sterling-silver"]) for(const length of ["14","16","18","20","22","24"]) for(const t of [start-1,start,end-1,end]) { clock=t; const item=initials(metal,length), total=metal==="sterling-silver"?5300:4300; assert.equal(P.priceFor(item.style,metal,"cable"),total/100); assert.equal(compare([item]).amount_cents,total); assert.equal(compare([item]).code,""); assert.equal(P.discountPercent(item.style,P.saleCodeAt()),0); assert.equal(compare([item],'GIFT25').amount_cents,total);assert.equal(compare([item],'GIFT25').code,''); }
for(const bad of [{firstInitial:"AB"},{secondInitial:""},{firstInitial:"1"},{secondInitial:"א"},{chainStyle:"figaro"},{chainLength:"15"},{font:"font-1"},{metal:"gold"},{design:"picture"}]) assert.throws(()=>sw.readLines([{...initials(),...bad}]),/initials/);
clock=start;assert.equal(compare([initials(),row("name-necklace","gold-plated","cable")]).amount_cents,9650);
clock=end;assert.equal(compare([initials("gold-plated","18",2),row("name-necklace","gold-plated","cable")]).amount_cents,19300); assert.equal(compare([initials(),row("name-necklace","gold-plated","cable",2)]).amount_cents,22490);
const mix=[row('name-necklace','sterling-silver','figaro',2),row('coin-keychain','gold-plated','cable')];
const health=async(v,cap=true)=>{let r=await worker.handler.fetch(new Request('https://worker.example/health?pricing_version='+(v||'')+(cap?'&catalog_capability=mynsu-live-v1':'')),{STRIPE_KEY:'mock'});assert.equal(r.headers.get('Cache-Control'),'no-store');return r.json();};
function body(q,v=sw.PRICING_VERSION){return{lines:mix,code:q.code==='MULTI20'?'':q.code,pricing_version:v,expected_amount_cents:q.amount_cents};}
async function session(q,v){return sw.createSession({STRIPE_KEY:'mock'},body(q,v));}
async function countdown(h,t,valid){
 let q=[],local=t,shown=false,remaining={textContent:'',setAttribute(k,v){this[k]=v;}},deadline={setAttribute(k,v){this[k]=v;}},status={hidden:true},cart={hidden:true,querySelector:s=>s==='[data-sale-deadline]'?deadline:remaining},bnode={hidden:true,textContent:'',setAttribute(k,v){this[k]=v;}};
 const banner={hidden:true,set innerHTML(v){shown=v.includes('data-site-sale-remaining');this.html=v;},get innerHTML(){return this.html||''}};
 const d={readyState:'complete',querySelector:s=>s==='[data-sale-countdown]'?cart:s==='[data-sale-expired]'?status:s==='[data-site-sale-banner]'?banner:null,querySelectorAll:s=>s==='[data-site-sale-banner]'?[banner]:s==='[data-site-sale-remaining]'&&shown?[bnode]:[]};
 class LocalDate extends Date{static now(){return local;}}
 const ctx={window:{},document:d,Date:LocalDate,Intl,fetch:async()=>({ok:true,json:async()=>h}),setInterval:f=>q.push(f),setTimeout(){return 1;},clearTimeout(){},location:{search:''}};
 vm.runInNewContext(fixed['assets/pricing-config.js'],ctx);vm.runInNewContext(fixed['assets/sale-prices.js'],ctx);
 await new Promise(r=>setImmediate(r));assert.equal(banner.hidden,!valid);assert.equal(cart.hidden,!valid);
 const a=ctx.window.LirunelleSale;
 if(!valid){assert.doesNotMatch(a.priceLabel(94,false,true,'name-necklace'),/<s>|50%/);return;}
 assert.match(banner.innerHTML,/VALENTINE’S OFFER · UP TO 50% OFF/);assert.doesNotMatch(banner.innerHTML,/24-HOUR/);assert.equal(deadline.datetime,new Date(end).toISOString());
 assert.match(a.priceLabel(107,false,true,'name-necklace'),/\$53.50 .*After Jan 2:.*\$107.*Save \$53.50 \(50%\)/);assert.doesNotMatch(a.priceLabel(107,false,true,'name-necklace'),/<s>|Regular price after sale/);
 assert.match(a.priceLabel(148,false,true,'name-necklace','sterling-silver','figaro'),/\$96.20 .*\$148.*Save \$51.80 \(35%\)/);
 assert.match(a.priceLabel(71,false,true,'coin-keychain'),/\$42.60 .*\$71.*Save \$28.40 \(40%\)/);
 assert.equal(bnode.textContent,'Ends in 00:00:15');local+=5000;q.forEach(f=>f());assert.equal(bnode.textContent,'Ends in 00:00:10');
 local+=10000;q.forEach(f=>f());assert.equal(cart.hidden,true);assert.equal(banner.hidden,true);assert.equal(status.hidden,false);assert.doesNotMatch(a.priceLabel(94,false,true,'name-necklace'),/<s>|50%/);
}
async function timeoutRecovery(healthResponse) {
 const timers=[], events=[]; let attempt=0;
 const banner={hidden:true,set innerHTML(v){this.html=v;}};
 const d={readyState:'complete',querySelector:s=>s==='[data-site-sale-banner]'?banner:null,querySelectorAll:s=>s==='[data-site-sale-banner]'?[banner]:[]};
 const ctx={window:{dispatchEvent:e=>events.push(e.type)},document:d,Date:FakeDate,Intl,Event,fetch:()=>{attempt++;return attempt===1?new Promise(()=>{}):Promise.resolve({ok:true,json:async()=>healthResponse});},setInterval(){},setTimeout:(f,ms)=>{const t={f,ms,cancelled:false};timers.push(t);return t;},clearTimeout:t=>{if(t)t.cancelled=true;},location:{search:''}};
 vm.runInNewContext(fixed['assets/pricing-config.js'],ctx);vm.runInNewContext(fixed['assets/sale-prices.js'],ctx);
 assert.equal(attempt,1);assert.equal(ctx.window.PRICING.saleVerified,undefined);timers.find(t=>t.ms===8000).f();await new Promise(r=>setImmediate(r));assert.equal(ctx.window.PRICING.saleHealthFailed,true);assert.equal(ctx.window.PRICING.saleVerified,false);
 ctx.window.LirunelleSale.retry();await new Promise(r=>setImmediate(r));assert.equal(ctx.window.PRICING.saleVerified,true);assert.equal(ctx.window.PRICING.saleHealthFailed,false);assert.equal(attempt,2);assert.equal(banner.hidden,false);assert.ok(events.includes('lirunelle:pricing-verified'));
}
(async()=>{
 // A null start is intentionally nonactivating.
 if(sources['assets/pricing-config.js'].includes('flashStartsAt: null')){const inert=browser(sources);clock=start;assert.equal(inert.PRICING.saleCodeAt(),'');}
 clock=start-1;let old=compare(mix,'');assert.equal(old.amount_cents,29360);let legacyHealth=await health(sw.LEGACY_VERSION);assert.equal(legacyHealth.pricing_version,sw.LEGACY_VERSION);assert.equal(legacyHealth.sale_code,'');assert.equal(legacyHealth.intro_active,false);assert.equal(legacyHealth.flash_ends_at,'2026-12-28T17:05:00.000Z');assert.equal((await session(old,sw.LEGACY_VERSION)).pricing_version,sw.LEGACY_VERSION);
 let secret=compare(mix,'GIFT25');assert.equal(secret.amount_cents,27525);assert.equal(secret.code,'GIFT25');const manualRes=await session(secret);assert.equal(manualRes.amount_cents,27525);const manualForm=new URLSearchParams(calls.at(-1).opts.body);assert.match(manualForm.get('metadata[discount]'),/^GIFT25/);assert.equal(manualForm.get('line_items[0][price_data][unit_amount]'),'11100');assert.equal(manualForm.get('line_items[1][price_data][unit_amount]'),'5325');assert.equal((await session(secret,sw.LEGACY_VERSION)).amount_cents,27525);
 clock=start;assert.equal((await health()).pricing_version,sw.PRICING_VERSION);let current=compare(mix,'FLASH50');assert.equal(current.amount_cents,23500);assert.equal(compare(mix,'').code,'FLASH50');assert.equal(compare(mix,'GIFT25').amount_cents,23500);assert.equal(compare(mix,'GIFT25').code,'FLASH50');
 const res=await session(current);assert.equal(res.amount_cents,23500);const form=new URLSearchParams(calls.at(-1).opts.body);assert.match(form.get('line_items[0][price_data][product_data][name]'),/35% off/);assert.match(form.get('line_items[1][price_data][product_data][name]'),/40% off/);
 assert.equal(form.get('line_items[0][price_data][unit_amount]'),'9620');assert.equal(form.get('line_items[1][price_data][unit_amount]'),'4260');
 const he=row('hebrew-name','gold-plated','cable');
 const cleanHeb=ui.cleanOptions(he);assert.equal(cleanHeb.name,exact);assert(ui.validHebrewOptions(cleanHeb));
 assert.equal(sw.readLines([he]).lines[0].name,exact);
 assert.equal(ui.needsHebrewReview({lines:[{options:he}]}),false);
 for(const bad of [{name:geresh},{name:'אבגדהוזחטיכ'},{name:'דניאל  אברהם'},{name:'דניאל A'},{name:' דניאל'},{name:'דניאל\n'},{hebrewReviewed:undefined},{design:'picture'}]){
  const item={...he,...bad}, before=calls.length;
  assert.equal(ui.cleanOptions(item).name,item.name);
  assert.equal(ui.needsHebrewReview({lines:[{options:ui.cleanOptions(item)}]}),true);
  await assert.rejects(sw.createSession({STRIPE_KEY:'mock'},{lines:[item],code:'',pricing_version:sw.PRICING_VERSION,expected_amount_cents:5450}),/hebrew_name/);
  assert.equal(calls.length,before);
 }
 assert.equal(ui.needsHebrewReview({lines:[{options:row('name-necklace','gold-plated','cable')}]}),false);
 const heQuote=compare([he]);assert.equal(heQuote.amount_cents,5450);
 await sw.createSession({STRIPE_KEY:'mock'},{lines:[he],code:'',pricing_version:sw.PRICING_VERSION,expected_amount_cents:heQuote.amount_cents});
 const heForm=new URLSearchParams(calls.at(-1).opts.body);
 assert(heForm.get('metadata[piece_1]').startsWith(exact+', '));assert(heForm.get('metadata[piece_1]').endsWith('Jeweliful NN-CL-HEB'));
 assert(heForm.get('custom_text[submit][message]').includes(exact));assert(heForm.get('payment_intent_data[description]').includes(exact));
 const custom=initials("sterling-silver","24"), newQuote=compare([custom]); await sw.createSession({STRIPE_KEY:"mock"},{lines:[custom],code:"",pricing_version:sw.PRICING_VERSION,expected_amount_cents:newQuote.amount_cents}); const newForm=new URLSearchParams(calls.at(-1).opts.body); assert.equal(newForm.get("line_items[0][price_data][unit_amount]"),"5300");assert.match(newForm.get("metadata[piece_1]"),/First initial: A, Second initial: J.*LI-DY10-D001159/);assert.equal(newForm.get("metadata[catalog_font_1]"),"7");assert.doesNotMatch(newForm.get("line_items[0][price_data][product_data][name]"),/off/);
 let previous=calls.length;await assert.rejects(session(old,sw.LEGACY_VERSION),/pricing_version/);await assert.rejects(sw.createSession({STRIPE_KEY:'mock'},{...body(current),expected_amount_cents:1}),/amount_mismatch/);
 await assert.rejects(sw.createSession({STRIPE_KEY:'mock'},{...body(current),code:'REFERRAL'}),/promo_invalid/);assert.equal(calls.length,previous);
 override=1;await assert.rejects(session(current),/amount_mismatch/);assert.match(calls.at(-1).url,/expire$/);override=null;
 clock=end-15000;let h=await health(sw.PRICING_VERSION);assert.equal(h.sale_code,'FLASH50');assert.equal(h.flash_starts_at,fixture);assert.equal(h.flash_ends_at,new Date(end).toISOString());
 assert.equal(h.initials_live,true);assert.equal(h.manual_promo,true);await countdown({...h,manual_promo:false},clock,false);await countdown({...h,initials_live:false},clock,false);await countdown({...h,pricing_version:'old'},clock,false);await countdown({...h,keychain_percent:50},clock,false);await countdown({...h,premium_sterling_percent:50},clock,false);await countdown(h,clock,true);await timeoutRecovery(h);
 clock=end;let expired=await health(sw.PRICING_VERSION);assert.equal(expired.sale_code,'');assert.equal(expired.intro_active,false);assert.equal(expired.flash_ends_at,new Date(end).toISOString());assert.equal((await health(sw.LEGACY_VERSION)).pricing_version,sw.LEGACY_VERSION);
 assert.equal(compare(mix,'').code,'MULTI20');assert.equal(compare(mix,'').amount_cents,29360);assert.equal(compare(mix,'GIFT25').amount_cents,27525);assert.equal(compare(mix,'GIFT25').code,'GIFT25');const uiInvalid=ui.cartDeal({lines:mix.map(l=>({qty:l.qty,options:l}))},'INVALID');assert.equal(uiInvalid.manualStatus,'invalid');assert.equal(uiInvalid.amountCents,29360);assert.equal(uiInvalid.manual,'');const uiExpired=ui.cartDeal({lines:mix.map(l=>({qty:l.qty,options:l}))},'FLASH50');assert.equal(uiExpired.manualStatus,'invalid');assert.equal(uiExpired.amountCents,29360);
 const mixedGift=compare([initials(),row('name-necklace','gold-plated','cable')],'GIFT25');assert.equal(mixedGift.amount_cents,12325);assert.equal(mixedGift.code,'GIFT25'); previous=calls.length;await assert.rejects(session(current),/promo_ended/);assert.equal(calls.length,previous);
 const gems = Object.entries(P.mynsu.pieces).flatMap(([style,g])=>(g.carats?Object.keys(g.carats):['']).map(carat=>({qty:1,style,metal:g.metal,chainStyle:"cable",chainLength:"16",font:"",name:"",giftMessage:"",carat})));
 assert.equal(gems.length,8);
 const gemPrices=[9900,10900,9400,10400,11400,5900,7200,9900];
 for(const t of [start-1,start,end-1,end]){clock=t;
 for(const [i,g] of gems.entries()){
 const amt=gemPrices[i]; assert.equal(P.priceFor(g.style,g.metal,"cable",g.carat)*100,amt); assert.equal(sw.centsFor(g.style,g.metal,"cable",g.carat),amt);
 for(const code of ["","GIFT25"]){assert.equal(compare([g],code).amount_cents,amt);assert.equal(compare([g],code).code,"");assert.equal(compare([{...g,qty:3}],code).amount_cents,amt*3);assert.equal(compare([g,row("name-necklace","gold-plated","cable",2)],code).amount_cents,amt+compare([row("name-necklace","gold-plated","cable",2)],code).amount_cents);}
 const mixed=[g,initials(),row("name-necklace","gold-plated","cable")], q=compare(mixed,"GIFT25"), b={lines:mixed,code:"GIFT25",pricing_version:sw.PRICING_VERSION,expected_amount_cents:q.amount_cents}; const prev=calls.length;
 await assert.rejects(sw.createSession({STRIPE_KEY:"mock"},b),/unavailable/);assert.equal(calls.length,prev);
 await sw.createSession({STRIPE_KEY:"mock"},{...b,catalog_capability:"mynsu-live-v1"});const f=new URLSearchParams(calls.at(-1).opts.body);assert.equal(f.get("line_items[0][price_data][unit_amount]"),String(amt));assert.doesNotMatch(f.get("line_items[0][price_data][product_data][name]"),/off/);assert.match(f.get("metadata[piece_1]"),new RegExp(P.mynsu.pieces[g.style].sku)); 
 if(g.style==="mynsu-heaven")assert.match(f.get("line_items[0][price_data][product_data][name]"),/Gold-tone 925 sterling silver/);
 }}
 // The new Hebrew review marker must coexist with the deployed gem capability.
 for (const [at,expected,code] of [[start,11350,'FLASH50'],[end,14075,'GIFT25']]) {
  clock=at; const mixedHeb=[he,gems[5]], quoteHeb=compare(mixedHeb,'GIFT25');
  assert.equal(quoteHeb.amount_cents,expected); assert.equal(quoteHeb.code,code);
  const payload={lines:mixedHeb,code:'GIFT25',pricing_version:sw.PRICING_VERSION,catalog_capability:'mynsu-live-v1',expected_amount_cents:expected};
  await sw.createSession({STRIPE_KEY:'mock'},payload);
  const mixedForm=new URLSearchParams(calls.at(-1).opts.body);
  assert(mixedForm.get('metadata[piece_1]').startsWith(exact+', '));assert.match(mixedForm.get('metadata[piece_2]'),/MYNSU 10027 1ct/);
  assert.equal(mixedForm.get('line_items[1][price_data][unit_amount]'),'5900');
  const before=calls.length;await assert.rejects(sw.createSession({STRIPE_KEY:'mock'},{...payload,lines:[{...he,hebrewReviewed:undefined},gems[5]]}),/hebrew_name/);assert.equal(calls.length,before);
 }
 console.log('PASS exact Hebrew + MYNSU mixed cart during and after flash; stale Hebrew rejected without touching Stripe');
 assert.equal((await health(sw.PRICING_VERSION,false)).mynsuLive,false);assert.equal((await health(sw.PRICING_VERSION,true)).catalog_capability,"mynsu-live-v1");
 for(const bad of [{metal:"gold-plated"},{name:"Demo"},{giftMessage:"note"},{chainStyle:"figaro"},{chainLength:"18"},{carat:"1"},{font:"font-1"}])assert.throws(()=>sw.readLines([{...gems[0],...bad}]),/line/);
 assert.throws(()=>sw.readLines([{...gems[5],carat:"4"}]),/line/);
 console.log("PASS 8 MYNSU variants at 4 boundaries, mixed cart and no discounts, exact mocked Stripe amounts, capability gate and stale-client compatibility");
 console.log('PASS manual coupon parity, no auto coupon, unknown/expired codes, legacy prestart compatibility; PASS 24 initials variants × four boundaries, invalid initial/chain/font/metal/length rejection, excluded launch price and mixed cart; PASS',items.length,'style/metal/chain configurations × four time boundaries; mixed 50/40/35 basket, legacy transition, no stacking, server-confirmed timer, mismatch/expiry, mocked Stripe exact line amounts; live Stripe never called.');
})().catch(e=>{console.error(e);process.exitCode=1});
