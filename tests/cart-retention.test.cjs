/* Execute the actual cart handlers and rendering against a minimal DOM/storage fixture. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=process.argv[2]?JSON.parse(process.argv[2]):Object.fromEntries(['assets/offers.js','assets/pricing-config.js','assets/promo-config.js','assets/hebrew-input.js'].map(p=>[p,fs.readFileSync(__dirname+'/../'+p,'utf8')]));
const start=Date.parse('2026-12-28T17:40:00Z'),end=Date.parse('2027-01-03T04:59:00Z');
const name={name:'Demo',style:'name-necklace',metal:'gold-plated',chainStyle:'cable',chainLength:'18',font:'font-2'};
const init={style:'two-initial-disc',metal:'gold-plated',chainStyle:'cable',chainLength:'18',font:'font-7',firstInitial:'A',secondInitial:'B'};
const gem={style:'mynsu-romantic-token',metal:'sterling-silver',chainStyle:'cable',chainLength:'16',carat:'1'};
function fixture(lines,time=end,verified=true,typed='',asked=false){
 let focus='',clock=time,calls=[],store=new Map([['lirunelle_cart_v1',JSON.stringify({engraved:lines.reduce((n,l)=>n+l.qty,0),lines})]]), session=new Map(asked?[['lirunelle_last_piece_prompt_v1','1']]:[]),listeners={};
 const node=()=>({hidden:false,innerHTML:'',attrs:{},getAttribute(k){return this.attrs[k]||null},setAttribute(k,v){this.attrs[k]=v},focus(){focus='panel'}});
 const items=node(),box=node(),ups=node(),summary=null;
 const doc={readyState:'loading',querySelector(s){if(s==='[data-cart-retention]')return box;if(s==='[data-cart-upsells]')return ups;if(s.includes('data-retention-focus'))return {focus(){focus='panel'}};if(s.startsWith('[data-remove-line')||s.startsWith('[data-line='))return {focus(){focus='remove'}};return null},querySelectorAll(s){return s==='.cart-item'?[{parentNode:items}]:[]},addEventListener(e,f){(listeners[e]??=[]).push(f)}};
 const localStorage={getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},sessionStorage={getItem:k=>session.get(k)||null,setItem:(k,v)=>session.set(k,v)};
 class D extends Date{static now(){return clock}}
 const ctx={window:{addEventListener(){}},document:doc,location:{pathname:'/cart.html'},localStorage,sessionStorage,Date:D,setInterval(){},console,fetch(){calls.push('fetch');throw Error('Unexpected network call')}};
 vm.createContext(ctx);vm.runInContext(src['assets/pricing-config.js'],ctx);vm.runInContext(src['assets/promo-config.js'],ctx);vm.runInContext(src['assets/hebrew-input.js'],ctx);ctx.window.PRICING.saleVerified=verified;
 vm.runInContext(src['assets/offers.js'].replace(/\}\)\(\);\s*$/,'window.__test={cart,cartDeal,quoteCompanion,retention,renderAll,setTypedCode};})();'),ctx);
 const u=ctx.window.__test;u.setTypedCode(typed);for(const fn of listeners.DOMContentLoaded||[])fn();
 function click(selector,attrs){const target={closest(s){return s===selector?{getAttribute:k=>attrs[k]}:null}};for(const fn of listeners.click||[])fn({target})}
 function action(a){click('[data-retention-action]',{'data-retention-action':a})}
 function remove(){click('[data-remove-line]',{'data-remove-line':'0'})}
 function qty(d){click('[data-line]',{'data-line':'0','data-d':String(d)})}
 function escape(){let prevented=false;for(const fn of listeners.keydown||[])fn({key:'Escape',target:{closest:s=>s==='[data-cart-retention]'?box:null},preventDefault(){prevented=true}});return prevented}
 return {u,box,items,ups,action,remove,qty,escape,get count(){return u.cart().engraved},get saved(){return JSON.parse(store.get('lirunelle_cart_v1'))},get focus(){return focus},calls,clock(t){clock=t;u.renderAll()},verify(v){ctx.window.PRICING.saleVerified=v;u.renderAll()}};
}
const row=(o,qty=1)=>({qty,options:o});
let x=fixture([row(name)]);assert.equal(x.count,1);assert(x.box.hidden);x.remove();assert.equal(x.count,1);assert.match(x.box.innerHTML,/Remove your last piece/);assert(x.box.innerHTML.includes('>Remove<')&&x.box.innerHTML.includes('>Keep it<'));assert.equal(x.focus,'panel');
x.action('keep');assert.equal(x.count,1);assert.match(x.box.innerHTML,/Make it a pair/);assert.match(x.box.innerHTML,/\$181\.90 for both/);assert.match(x.box.innerHTML,/15% off both eligible pieces/);assert.match(x.box.innerHTML,/\$150\.00 for both/);assert.match(x.box.innerHTML,/No pair discount on this combination/);assert.match(x.box.innerHTML,/product-engraved.html\?style=two-initial-disc/);assert.equal(x.saved.lines.length,1);assert.equal(x.saved.lines[0].options.name,'Demo');
x.remove();assert.equal(x.count,0);assert.match(x.box.innerHTML,/Undo removal/);x.action('undo');assert.equal(x.count,1);assert.equal(x.saved.lines[0].options.name,'Demo');assert.match(x.box.innerHTML,/Make it a pair/);x.action('dismiss');assert(x.box.hidden);x.remove();assert.equal(x.count,0);x.action('dismiss');assert(x.box.hidden);assert.equal(x.calls.length,0);
let y=fixture([row(name,2)]);y.qty(-1);assert.equal(y.count,1);assert(y.box.hidden);y.qty(-1);assert.equal(y.count,1);assert.match(y.box.innerHTML,/Remove your last piece/);assert(y.escape());assert.equal(y.count,1);assert(y.box.hidden);assert.equal(y.focus,'remove');y.qty(-1);assert.equal(y.count,0);assert.match(y.box.innerHTML,/Undo removal/);
let z=fixture([row(name)],start);z.remove();z.action('keep');assert.match(z.box.innerHTML,/\$107\.00 for both/);assert.match(z.box.innerHTML,/no extra couples discount/);assert.doesNotMatch(z.box.innerHTML,/15% off both/);z.clock(end);assert.match(z.box.innerHTML,/\$181\.90 for both/);z.u.setTypedCode('GIFT25');z.u.renderAll();assert.match(z.box.innerHTML,/\$160\.50 for both/);assert.doesNotMatch(z.box.innerHTML,/GIFT25|15% off both/);z.verify(false);assert.doesNotMatch(z.box.innerHTML,/\$[0-9]/);z.verify(true);assert.match(z.box.innerHTML,/\$160\.50 for both/);
for(const o of [init,gem]){let a=fixture([row(o)],end);a.remove();a.action('keep');assert.match(a.box.innerHTML,/No pair discount on this combination/);assert.doesNotMatch(a.box.innerHTML,/15% off both/);assert.match(a.box.innerHTML,/excluded from (?:standard )?promotions|matching-pair offer applies only/);assert.equal(a.count,1)}
let prem=fixture([row({...name,metal:'sterling-silver',chainStyle:'paperclip'})],start);prem.remove();prem.action('keep');assert.match(prem.box.innerHTML,/\$192\.40 for both/);assert.match(prem.box.innerHTML,/\$149\.20 for both/);assert.equal(prem.count,1);
let seen=fixture([row(name)],end,true,'',true);seen.remove();assert.equal(seen.count,0);assert.match(seen.box.innerHTML,/Undo removal/);
let heb={...name,style:'hebrew-name',name:'דניאל אברהם',font:'font-1',hebrewReviewed:'hebrew-v1'};let hh=fixture([row(heb)],end);hh.remove();hh.action('keep');assert.equal(hh.count,1);assert.match(hh.box.innerHTML,/\$183\.60 for both/);hh.remove();hh.action('undo');assert.equal(hh.saved.lines[0].options.name,heb.name);assert.equal(hh.saved.lines[0].options.hebrewReviewed,'hebrew-v1');
let stale=fixture([row({...heb,hebrewReviewed:''})],end);stale.remove();stale.action('keep');assert.match(stale.box.innerHTML,/Review your Hebrew spelling/);assert.doesNotMatch(stale.box.innerHTML,/\$[0-9]|Design the second piece/);
console.log('PASS last-item remove/keep/escape/undo/dismiss, no repeated coercion, exact cart data, actual flash/multi/GIFT25 and excluded-product examples, fail-closed unverified pricing, no network');

let example=fixture([row({...name,metal:"sterling-silver",chainStyle:"paperclip"})],end);example.remove();example.action("keep");assert.match(example.box.innerHTML,/Second piece example: 925 sterling silver · paperclip chain/);assert.match(example.box.innerHTML,/Second piece example: 925 sterling silver · cable chain/);assert.match(example.box.innerHTML,/select the stated metal and chain/);assert.equal(example.u.cart().lines.length,1);
