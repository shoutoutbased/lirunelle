/* Offline route regression: execute actual site.js collection renderer. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=process.argv[2]?JSON.parse(process.argv[2]):{site:fs.readFileSync(__dirname+'/../assets/site.js','utf8'),pricing:fs.readFileSync(__dirname+'/../assets/pricing-config.js','utf8')};
const catalogSource=src.catalog||fs.readFileSync(__dirname+'/../assets/catalog-names.js','utf8');
function run(search,now='2027-01-01T12:00:00Z',gemEnabled=true){
 const labels={women:{textContent:"Women's"},men:{textContent:"Men's"}}, node=(attrs={})=>({hidden:false,innerHTML:'',textContent:'',attrs,style:{setProperty(){}},getAttribute(k){return this.attrs[k]},setAttribute(k,v){this.attrs[k]=v},querySelector(){return null}});
 const grids=['women','men'].map(s=>node({'data-style-grid':s})),sections=['women','men'].map(s=>({...node({'data-style-section':s}),querySelector(sel){return sel==='.eyebrow'?labels[s]:null}})),links=['women','men'].map(s=>node({'data-section-link':s})),bar=node(),note=node(),callbacks=[];
 const lookup={'[data-style-grid]':grids,'[data-style-section]':sections,'[data-section-link]':links,'[data-style-filter]':[bar],'[data-collection-delivery]':[note]};
 const doc={documentElement:node(),readyState:'loading',querySelectorAll(s){return lookup[s]||[]},querySelector(s){return lookup[s]?.[0]||null},addEventListener(e,f){if(e==='DOMContentLoaded')callbacks.push(f)}};
 let normalized=null;class D extends Date{static now(){return Date.parse(now)}}
 const ctx={window:{},document:doc,location:{search,pathname:'/collection.html',hash:'#styles'},history:{state:{x:1},replaceState(state,title,url){assert.equal(state.x,1);normalized=url}},URLSearchParams,Date:D,setInterval(){},console};
 vm.createContext(ctx);vm.runInContext(src.pricing,ctx);vm.runInContext(catalogSource,ctx);if(!gemEnabled)ctx.window.PRICING.mynsu.live=false;
 vm.runInContext(src.site,ctx);callbacks.forEach(f=>f());
 const shown=sections.findIndex(s=>!s.hidden);assert.equal(sections.filter(s=>!s.hidden).length,1);
 const html=grids[shown].innerHTML,cardCount=(html.match(/class="style-card/g)||[]).length,gemCount=(html.match(/href="index\.html\?piece=mynsu-/g)||[]).length;
 return {shown,html,cardCount,gemCount,bar:bar.innerHTML,note:note.textContent,normalized,labels,links,pricing:ctx.window.PRICING,catalog:ctx.window.LirunelleCatalog};
}
for(const query of ['?for=men&show=moissanite','?show=moissanite','?show=moissanite&for=women','?for=men&show=moissanite&utm_source=test']){
 const x=run(query);assert.equal(x.gemCount,6);assert.equal(x.cardCount,6);assert.equal(x.shown,0);assert.equal(x.labels.women.textContent,'Ready-to-ship moissanite');assert.match(x.note,/7–11 business days/);assert.doesNotMatch(x.note,/January 24|personalized jewelry only/i);
 assert.match(x.bar,/href="collection.html\?show=moissanite" aria-current="page">Moissanite/); assert(x.links.every(l=>!l.attrs['aria-current']));
 if(query.includes('for=')){assert(x.normalized.startsWith('/collection.html?show=moissanite'));assert(x.normalized.endsWith('#styles'));assert(!x.normalized.includes('for='));if(query.includes('utm_source'))assert(x.normalized.includes('utm_source=test'))}else assert.equal(x.normalized,null);
 for(const price of ['$99','$109','$94','$104','$114','From $59'])assert(x.html.includes(price));
}
for(const query of ['?for=men','?for=men&show=necklaces','?for=women&show=keychains','?for=women&show=hearts']){
 const x=run(query);const men=query.includes('for=men');assert.equal(x.gemCount,0);assert(x.cardCount>0);assert.equal(x.shown,men?1:0);assert(x.bar.includes('href="collection.html?show=moissanite">Moissanite'));assert(x.bar.includes('for='+(men?'men':'women')+'&show=necklaces'));assert.equal(x.normalized,null);assert.equal(x.links[men?1:0].attrs['aria-current'],'page');
}
for(const query of ['','?show=necklaces','?for=women&show=necklaces']){
 const x=run(query);assert.equal(x.gemCount,6);assert.equal(x.cardCount,query.includes('necklaces')?20:24);assert.match(x.note,/For personalized jewelry only: Order by January 24/);assert.match(x.note,/Ready-to-ship moissanite has separate delivery estimates/);
}
assert.match(run('?show=necklaces','2027-01-26T12:00:00Z').note,/For personalized jewelry only: New orders may arrive after Valentine[’']s Day/i);
assert.doesNotMatch(run('?show=necklaces','2027-02-16T12:00:00Z').note,/Valentine/);
const disabled=run('?for=men&show=moissanite','2027-01-01T12:00:00Z',false);assert.equal(disabled.cardCount,18);assert.equal(disabled.gemCount,0);assert.doesNotMatch(disabled.bar,/>Moissanite</);assert.equal(disabled.normalized,null);
console.log('PASS 4 canonical/legacy gem routes, 4 gendered filters, 3 mixed routes, deadline boundary and disabled catalog; 6 genuine gem cards and exact prices');

// Editorial badges are labels, not popularity statistics; keep approved catalog counts.
const all=run("");assert.equal((all.html.match(/aria-label="Featured editorial pick"/g)||[]).length,5);assert.doesNotMatch(all.html,/bestseller|sold today|initial-heart|moon-birthstone/i);
const gems=run("?show=moissanite");assert.equal((gems.html.match(/aria-label="Featured editorial pick"/g)||[]).length,2);

/* A display rename cannot alter SKU, order payload, or purchase price.
   Test the actual renderer with every card id, not only a screenshot. */
const cards=[...all.html.matchAll(/<a class="style-card[^"]*" href="([^"]+)" data-fulfillment-style="([^"]+)" data-fulfillment-name="([^"]+)">([\s\S]*?)<\/a>/g)];
assert.equal(cards.length,24);
assert.equal(new Set(cards.map(m=>m[2])).size,24);
assert.equal(new Set(cards.map(m=>all.catalog.name(m[2]))).size,24);
for(const [,href,id,canonical,body] of cards){
  assert.equal(canonical,all.pricing.styleNames[id]);
  assert.notEqual(all.catalog.name(id),canonical);
  assert(body.includes('<h3>'+all.catalog.name(id)+'</h3>'));
  assert.match(body,/<span class="catalog-photo"><img /);
  const details=body.match(/<div class="card-body">([\s\S]*?)<\/div>/)[1];
  assert.match(details,/^<h3>[^<]+<\/h3><p class="price">[^<]+<\/p>$/);
  assert.doesNotMatch(details,/sterling|moissanite|Ready-to-ship|Excluded|supplier/i);
  assert.equal(href, all.pricing.isMynsu(id) ? 'index.html?piece='+id+'#create' : 'product-engraved.html?style='+id);
  assert(body.includes('assets/styled/sm/'+id+'.jpg'));
  assert(details.includes('$'+all.pricing.fromPrice(id)));
}
const skus={'mynsu-truelove':'10464','mynsu-inseparabile':'11947','mynsu-endear':'10461','mynsu-heaven':'11961','mynsu-lullaby':'10463','mynsu-romantic-token':'10027'};
for(const [id,sku] of Object.entries(skus)){assert.equal(all.pricing.mynsu.pieces[id].sku,sku);assert(all.html.includes('catalog-gem" href="index.html?piece='+id+'#create"'));}
assert.match(all.note,/Lab-created moissanite, not diamond; excluded from promotions/);
assert.equal((gems.html.match(/2 ct shown/g)||[]).length,1);
assert.match(gems.html,/mynsu-romantic-token[^]*?2 ct shown/);
assert.equal(all.catalog.name('__proto__','Unknown'),'Unknown');
const initialHtml=fs.readFileSync(__dirname+'/../collection.html','utf8');
const staticCards=[...initialHtml.matchAll(/href="product-engraved(?:-men)?\.html\?style=([^"]+)" data-fulfillment-style="([^"]+)" data-fulfillment-name="([^"]+)">[\s\S]*?<h3>([^<]+)<\/h3>/g)];
assert.equal(staticCards.length,36);
for(const [,id,embedded,canonical,display] of staticCards){assert.equal(id,embedded);assert.equal(canonical,all.pricing.styleNames[id]);assert.equal(display,all.catalog.name(id));}
console.log('PASS 24 unique branded aliases, 36 static links, exact canonical product identities/SKUs, concise cards, genuine editorial badges, original photos, current prices and 2 ct reference label');
