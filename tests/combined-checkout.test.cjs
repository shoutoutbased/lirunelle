/* Real storefront handler + Worker with entirely mocked Stripe. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const src=process.argv[2]?JSON.parse(process.argv[2]):Object.fromEntries(['assets/pricing-config.js','assets/promo-config.js','assets/hebrew-input.js','assets/offers.js','checkout-server/worker.js'].map(p=>[p,fs.readFileSync(__dirname+'/../'+p,'utf8')]));
const end=Date.parse('2027-01-03T04:59:00Z');class D extends Date{static now(){return end+1000}}
let sent=[],requests=[];const sid='cs_test_0123456789abcdef';
const worker={Date:D,Request,Response,URL,URLSearchParams,TextEncoder,crypto:crypto.webcrypto,fetch:async(url,opt)=>{assert.equal(url,'https://api.stripe.com/v1/checkout/sessions');const form=new URLSearchParams(opt.body);sent.push(form);return Response.json({id:sid,url:'https://checkout.stripe.com/c/pay/mock',currency:'usd',amount_total:Number(form.get('metadata[quoted_amount_cents]'))})}};
vm.createContext(worker);vm.runInContext(src['checkout-server/worker.js'].replace('export default {','globalThis.handler={'),worker);
const exact='דניאל אברהם',hebrew={style:'hebrew-name',name:exact,hebrewReviewed:'hebrew-v1',metal:'gold-plated',chainStyle:'cable',chainLength:'18',font:'font-1'},initials={style:'two-initial-disc',name:'AJ',firstInitial:'A',secondInitial:'J',metal:'gold-plated',chainStyle:'cable',chainLength:'18',font:'font-7'},gem={style:'mynsu-romantic-token',metal:'sterling-silver',chainStyle:'cable',chainLength:'16',carat:'1'};
async function checkout(options,typed='',shouldRedirect=true){
 const local=new Map([['lirunelle_cart_v1',JSON.stringify({engraved:options.length,lines:options.map(o=>({qty:1,options:o}))})]]),session=new Map(),events=[],note={textContent:''};
 const storage=m=>({getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)});
 let redirected,doneResolve;const done=new Promise(resolve=>doneResolve=resolve);
 const location={pathname:'/cart.html',set href(v){redirected=v;doneResolve(v)}};
 const ctx={window:{LirunelleTracking:{attribution(){return {source:'Instagram',medium:'paid social',campaign:'valentines',content:'fake@example.test',fbclid:'fake'}},track(n,d){events.push([n,JSON.parse(JSON.stringify(d))])}}},document:{readyState:'loading',addEventListener(){},querySelector(s){return s==='[data-checkout-note]'?note:null},querySelectorAll(){return[]}},location,Date:D,setInterval(){},localStorage:storage(local),sessionStorage:storage(session),fetch:async(url,opt)=>{assert.match(url,/workers\.dev\/checkout$/);requests.push(JSON.parse(opt.body));return worker.handler.fetch(new Request('https://worker.test/checkout',{method:'POST',headers:{Origin:'https://lirunelle.com','Content-Type':'application/json'},body:opt.body}),{STRIPE_KEY:'mock'})}};
 vm.createContext(ctx);for(const p of ['assets/pricing-config.js','assets/promo-config.js','assets/hebrew-input.js'])vm.runInContext(src[p],ctx);
 ctx.window.PRICING.saleVerified=true;ctx.window.PRICING.couplesVerified=true;
 vm.runInContext(src['assets/offers.js'].replace(/\}\)\(\);\s*$/,'window.__test={goServer,setTypedCode};})();'),ctx);
 const u=ctx.window.__test;u.setTypedCode(typed);u.goServer({setAttribute(){},removeAttribute(){},textContent:''});
 if(shouldRedirect){const timer=new Promise((_,rej)=>setTimeout(()=>rej(Error('mock checkout not redirected: '+note.textContent)),1000));assert.equal(await Promise.race([done,timer]),'https://checkout.stripe.com/c/pay/mock');}
 else {assert.equal(redirected,undefined);assert.match(note.textContent,/review/i);}
 return {events,receipt:session.get('lirunelle_pending_receipt_v1'),note};
}
(async()=>{
 let pair=await checkout([hebrew,initials]);let request=requests.at(-1),form=sent.at(-1);
 assert.equal(request.lines[0].name,exact);assert.equal(request.lines[0].hebrewReviewed,'hebrew-v1');assert.equal(request.catalog_capability,'mynsu-live-v1');assert.equal(request.couples_capability,'couples-v1');assert.equal(request.expected_amount_cents,13165);
 assert.equal(form.get('metadata[receipt_v]'),'3');assert.match(form.get('metadata[discount]'),/^COUPLES/);assert(form.get('metadata[piece_1]').startsWith(exact+', '));assert.match(form.get('metadata[piece_1]'),/NN-CL-HEB/);assert.match(form.get('metadata[piece_2]'),/LI-DY10-D001159/);assert(form.get('custom_text[submit][message]').includes(exact));assert.doesNotMatch(form.get('custom_text[submit][message]'),/Jeweliful|MYNSU|catalog font/);
 assert.equal(form.get('metadata[marketing_source]'),'instagram');assert.equal(form.get('metadata[marketing_campaign]'),'valentines');assert.equal(form.get('metadata[marketing_content]'),null);assert.equal(form.get('payment_intent_data[metadata][marketing_campaign]'),'valentines');
 assert.deepEqual(pair.events,[['checkout_start',{value:131.65,items:2}]]);let proof=JSON.parse(pair.receipt);assert.equal(proof.id,sid);assert.match(proof.proof,/^[a-f0-9]{64}$/);assert.equal(proof.items,2);assert(!JSON.stringify(proof).includes(exact));
 let mixed=await checkout([hebrew,gem],'GIFT25');request=requests.at(-1);form=sent.at(-1);assert.equal(request.expected_amount_cents,14075);assert.equal(form.get('line_items[1][price_data][unit_amount]'),'5900');assert.match(form.get('metadata[piece_2]'),/MYNSU 10027 1ct/);assert.doesNotMatch(form.get('custom_text[submit][message]'),/MYNSU|Jeweliful/);assert.deepEqual(mixed.events,[['checkout_start',{value:140.75,items:2}]]);
 const before=requests.length;await checkout([{...hebrew,hebrewReviewed:''},initials],'',false);assert.equal(requests.length,before);
 console.log('PASS storefront-to-Worker Hebrew+initials pair and gem mixed checkout: exact labels, both capability gates, private metadata, consent-filtered campaign fields and receipt proof, stale Hebrew blocked before fetch. No live Stripe call.');
})().catch(e=>{console.error(e);process.exitCode=1});
