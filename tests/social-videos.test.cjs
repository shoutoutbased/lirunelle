const fs=require('node:fs'),assert=require('node:assert/strict');
const source=fs.readFileSync(__dirname+'/../assets/videos.js','utf8');
function run(items){
 const listeners={},section={hidden:false},observers=[];
 function node(tag){return {tag,tagName:tag.toUpperCase(),className:'',children:[],attributes:{},listeners:{},hidden:false,disabled:false,appendChild(n){this.children.push(n);return n},setAttribute(k,v){this.attributes[k]=v},addEventListener(k,v){this.listeners[k]=v},classList:{classes:[],add(k){this.classes.push(k)}},contentWindow:{},querySelector(selector){if(selector==='.'+this.className)return this;for(const child of this.children){const found=child.querySelector(selector);if(found)return found}return null},click(){if(!this.disabled&&this.listeners.click)this.listeners.click()}}}
 const grid=node('div');grid.closest=()=>section;
 class IntersectionObserver {
  constructor(callback,options){this.callback=callback;this.options=options;this.targets=new Set();observers.push(this)}
  observe(target){this.targets.add(target)}
  unobserve(target){this.targets.delete(target)}
  disconnect(){this.targets.clear()}
 }
 const doc={querySelectorAll(selector){return selector==='.worn-card'?grid.children:[grid]},createElement:node};
 const w={IntersectionObserver,addEventListener(k,v){listeners[k]=v}};
 const code=items===undefined?source:source.replace(/var VIDEOS = \[[\s\S]*?\];/,'var VIDEOS = '+JSON.stringify(items)+';');new Function('document','window','URL','IntersectionObserver',code)(doc,w,URL,IntersectionObserver);
 function scrollIntoView(){for(const observer of observers)observer.callback([...observer.targets].map(target=>({target,isIntersecting:true})))}
 return {grid,section,listeners,scrollIntoView};
}
const base={platform:'tiktok',postUrl:'https://www.tiktok.com/@lirunelle/video/1234567890123456789?tracking=secret',label:'One necklace',productUrl:'/product-engraved.html?style=two-initial-disc',productLabel:'the initials necklace',publicVerified:true,embedVerified:true};
let empty=run([]);assert(empty.section.hidden&&empty.grid.children.length===0);
for(const i of [{...base,publicVerified:false},{...base,postUrl:'https://www.instagram.com/share/UnresolvedExample',platform:'instagram'},{...base,postUrl:'https://www.tiktok.com.evil.test/@a/video/1234567890123456789'},{...base,productUrl:'https://evil.test/product-engraved.html'},{...base,productUrl:'/memory-box.html'},{...base,productLabel:''}]){let r=run([i]);assert(r.section.hidden&&r.grid.children.length===0)}
const other={platform:'instagram',postUrl:'https://www.instagram.com/reel/AbCd1234/',label:'Brand clip',productUrl:'/index.html?piece=soulmate#create',productLabel:'Soulmate',publicVerified:true,embedVerified:true,embedUrl:'https://www.instagram.com/reel/AbCd1234/embed/'};
let good=run([base,other]);assert(!good.section.hidden&&good.grid.children.length===2);let [a,b]=good.grid.children;
assert.equal(a.children.at(-1).textContent,'Shop the initials necklace');assert.equal(b.children.at(-1).textContent,'Shop Soulmate');
good.scrollIntoView();
for(const c of [a,b])assert.equal(c.children[0].children.length,1,'Scrolling must not insert an iframe before a visitor clicks');
assert.equal(a.children[2].href,'https://www.tiktok.com/@lirunelle/video/1234567890123456789');
let tile=a.children[0],preview=tile.children[0],btn=preview.children[0].children[2];assert.equal(tile.children.length,1);
btn.listeners.click();assert.equal(tile.children[1].src,'https://www.tiktok.com/player/v1/1234567890123456789?autoplay=0&controls=1&rel=0');assert(a.children[2].href&&a.children[3].href);
btn.listeners.click();assert.equal(tile.children.length,2);
let frame=tile.children[1];good.listeners.message({origin:'https://evil.test',source:frame.contentWindow,data:{'x-tiktok-player':true,type:'onPlayerError'}});assert(!frame.hidden);
good.listeners.message({origin:'https://www.tiktok.com',source:frame.contentWindow,data:{'x-tiktok-player':true,type:'onPlayerError'}});assert(frame.hidden&&a.children[1].textContent.includes('unavailable'));
assert(!preview.hidden&&preview.children[0].children.at(-1).href===a.children[2].href&&a.children[3].href);
let bt=b.children[0],bb=bt.children[0].children[0].children[2];bb.listeners.click();assert.equal(bt.children[1].src,other.embedUrl);
assert.equal(bt.children.length,2);
bt.children[1].listeners.error();
assert(bt.children[1].hidden&&!bt.children[0].hidden&&!b.children[1].hidden);
assert.equal(bt.children[0].children[0].children.at(-1).href,other.postUrl);
assert.equal(b.children[2].href,other.postUrl);assert.equal(b.children[3].href,other.productUrl);
bt.children[1].listeners.error();assert.equal(bt.children[0].children[0].children.length,4,'Repeated errors must not duplicate fallback');
for(const entry of [{...other,embedUrl:'https://www.instagram.com/reel/Different/embed/'},{...base,embedVerified:false}]){let no=run([entry]);assert.equal(no.grid.children[0].children[0].children[0].children[0].children[2].tag,'a')}
const selected=run();assert.equal(selected.grid.children.length,3);
selected.scrollIntoView();
for(const [index,cell] of selected.grid.children.entries()){
 assert.equal(cell.children[0].children.length,1);
 assert.equal(cell.children[2].href,['https://www.instagram.com/reel/DhYkMN0hg74/','https://www.instagram.com/reel/DhYdlBdB7BJ/','https://www.instagram.com/reel/DhYnKythpIa/'][index]);
 assert.equal(cell.children[3].href,['/product-engraved.html?style=hebrew-name','/product-engraved.html?style=heart','/product-engraved.html?style=hebrew-name'][index]);
}
assert(/var VIDEOS = \[[\s\S]*?\];/.test(source));
console.log('PASS empty state, 6 invalid configs, distinct CTA, canonical URL, observer scroll regression, click-only player, duplicate guard, error origin validation, same-post Instagram iframe, blocked-player CTA fallback, link-only fallback');
