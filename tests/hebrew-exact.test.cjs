const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const sources=process.argv[2]?JSON.parse(process.argv[2]):Object.fromEntries(['assets/hebrew-input.js','assets/offers.js','assets/pricing-config.js'].map(p=>[p,fs.readFileSync(path.resolve(__dirname,'..',p),'utf8')]));
function node(tag){return {tag,value:'',children:[],attrs:{},listeners:{},setAttribute(k,v){this.attrs[k]=v},getAttribute(k){return this.attrs[k]||null},removeAttribute(k){delete this.attrs[k]},appendChild(n){this.children.push(n);n.parentNode=this;return n},insertBefore(n){return this.appendChild(n)},addEventListener(k,fn){(this.listeners[k]??=[]).push(fn)},fire(k){for(const fn of this.listeners[k]||[])fn({target:this})},dispatchEvent(e){this.fire(e.type)}}}
const head=node('head'),parent=node('div'),source=parent.appendChild(node('input'));source.id='name';source.attrs.maxlength='10';
const values={style:'hebrew-name',font:'font-1',metal:'gold-plated',chainStyle:'cable',chainLength:'18'};
const doc={head,createElement:node,getElementById(){return null},readyState:'loading',addEventListener(){},querySelector(sel){return sel==='[data-product-options]'?{querySelector(q){const match=/data-option="([^"]+)"/.exec(q);return match?{value:values[match[1]]||''}:null}}:null}};
const ctx={window:{},document:doc,location:{pathname:'/cart.html'},localStorage:{getItem(){return null},setItem(){}},console,setInterval(){},Event};
vm.createContext(ctx);vm.runInContext(sources['assets/hebrew-input.js'],ctx);vm.runInContext(sources['assets/pricing-config.js'],ctx);ctx.window.PROMO_CONFIG={};
vm.runInContext(sources['assets/offers.js'].replace(/\}\)\(\);\s*$/,'window.__test={readProductOptions,cleanOptions,validHebrewOptions};})();'),ctx);
const H=ctx.window.LirunelleHebrew,O=ctx.window.__test,exact='דניאל אברהם',geresh='ג׳ורג׳ ג׳ונתן';
let latest='';const translator=H.attachTranslator(source,{onChange(v){latest=v;values.name=v}});
assert.equal(source.getAttribute('maxlength'),null);const heb=translator.hebrewInput;
source.value=exact;source.fire('input');assert.equal(heb.value,exact);assert.equal(latest,exact);assert.equal(heb.attrs['aria-invalid'],'false');
const selected=O.readProductOptions();assert.equal(selected.name,exact);assert.equal(selected.hebrewReviewed,H.revision);assert.equal(O.cleanOptions(selected).name,exact);assert(O.validHebrewOptions(O.cleanOptions(selected)));
for(const bad of [geresh,'אבגדהוזחטיכ','דניאל  אברהם','דניאל\n','דניאל A']){heb.value=bad;heb.fire('input');assert.equal(heb.value,bad);assert.equal(latest,bad);assert.equal(heb.attrs['aria-invalid'],'true');assert.equal(O.readProductOptions().name,bad);assert.equal(O.validHebrewOptions(O.readProductOptions()),false)}
source.value='George Jonathan';source.fire('input');assert.equal(heb.value,geresh);assert.equal(heb.attrs['aria-invalid'],'true');
translator.setHebrew(exact);assert.equal(latest,exact);assert.equal(heb.attrs['aria-invalid'],'false');
console.log('PASS Hebrew source and editable field preserve exact 10 letters + space; unsupported geresh/oversized/mixed/extra whitespace unchanged and blocked; correct cart options and stale marker gate.');
