const fs=require('node:fs'),assert=require('node:assert/strict');
const source=fs.readFileSync(__dirname+'/../assets/videos.js','utf8');
function run(items){
 const listeners={},section={hidden:false};
 function node(tag){return {tag,className:'',children:[],attributes:{},listeners:{},hidden:false,disabled:false,appendChild(n){this.children.push(n);return n},setAttribute(k,v){this.attributes[k]=v},addEventListener(k,v){this.listeners[k]=v},classList:{classes:[],add(k){this.classes.push(k)}},contentWindow:{}}}
 const grid=node('div');grid.closest=()=>section;
 const doc={querySelectorAll(){return [grid]},createElement:node};const w={addEventListener(k,v){listeners[k]=v}};
 const code=source.replace(/var VIDEOS = \[[\s\S]*?\];/,'var VIDEOS = '+JSON.stringify(items)+';');new Function('document','window','URL',code)(doc,w,URL);
 return {grid,section,listeners};
}
const base={platform:'tiktok',postUrl:'https://www.tiktok.com/@lirunelle/video/1234567890123456789?tracking=secret',label:'One necklace',productUrl:'/product-engraved.html?style=two-initial-disc',productLabel:'the initials necklace',publicVerified:true,embedVerified:true};
let empty=run([]);assert(empty.section.hidden&&empty.grid.children.length===0);
for(const i of [{...base,publicVerified:false},{...base,postUrl:'https://www.instagram.com/share/UnresolvedExample',platform:'instagram'},{...base,postUrl:'https://www.tiktok.com.evil.test/@a/video/1234567890123456789'},{...base,productUrl:'https://evil.test/product-engraved.html'},{...base,productUrl:'/memory-box.html'},{...base,productLabel:''}]){let r=run([i]);assert(r.section.hidden&&r.grid.children.length===0)}
const other={platform:'instagram',postUrl:'https://www.instagram.com/reel/AbCd1234/',label:'Brand clip',productUrl:'/index.html?piece=soulmate#create',productLabel:'Soulmate',publicVerified:true,embedVerified:true,embedUrl:'https://www.instagram.com/reel/AbCd1234/embed/'};
let good=run([base,other]);assert(!good.section.hidden&&good.grid.children.length===2);let [a,b]=good.grid.children;
assert.equal(a.children.at(-1).textContent,'Shop the initials necklace');assert.equal(b.children.at(-1).textContent,'Shop Soulmate');
assert.equal(a.children[2].href,'https://www.tiktok.com/@lirunelle/video/1234567890123456789');
let tile=a.children[0],preview=tile.children[0],btn=preview.children[0].children[2];assert.equal(tile.children.length,1);
btn.listeners.click();assert.equal(tile.children[1].src,'https://www.tiktok.com/player/v1/1234567890123456789?autoplay=0&controls=1&rel=0');assert(a.children[2].href&&a.children[3].href);
btn.listeners.click();assert.equal(tile.children.length,2);
let frame=tile.children[1];good.listeners.message({origin:'https://evil.test',source:frame.contentWindow,data:{'x-tiktok-player':true,type:'onPlayerError'}});assert(!frame.hidden);
good.listeners.message({origin:'https://www.tiktok.com',source:frame.contentWindow,data:{'x-tiktok-player':true,type:'onPlayerError'}});assert(frame.hidden&&a.children[1].textContent.includes('unavailable'));
let bt=b.children[0],bb=bt.children[0].children[0].children[2];bb.listeners.click();assert.equal(bt.children[1].src,other.embedUrl);
for(const entry of [{...other,embedUrl:'https://www.instagram.com/reel/Different/embed/'},{...base,embedVerified:false}]){let no=run([entry]);assert.equal(no.grid.children[0].children[0].children[0].children[0].children[2].tag,'a')}
assert(/var VIDEOS = \[[\s\S]*?\];/.test(source));
console.log('PASS empty state, 6 invalid configs, distinct CTA, canonical URL, click-only player, duplicate guard, error origin validation, same-post Instagram iframe, link-only fallback');
