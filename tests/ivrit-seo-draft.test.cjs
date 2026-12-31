/* Run from the repo root: node --test tests/ivrit-seo-draft.test.cjs */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const s=fs.readFileSync('ivrit-hebrew-name-necklace.html','utf8');
test('draft is separately canonical, noindexed and not linked from sitemap',()=>{
 const url='https://lirunelle.com/ivrit-hebrew-name-necklace.html';
 assert(s.includes('<link rel="canonical" href="'+url+'">'));
 assert(s.includes('<meta property="og:url" content="'+url+'">'));
 assert(s.includes('<meta name="robots" content="noindex,follow">'));
 assert(!fs.readFileSync('sitemap.xml','utf8').includes(url));
 assert.equal((s.match(/<h1\b/g)||[]).length,1);
});
test('existing designer owns personalization and price',()=>{
 assert.match(s,/href="product-engraved\.html\?style=hebrew-name" data-ivrit-personalize/);
 assert.match(s,/href="product-engraved-men\.html\?style=hebrew-name"/);
 assert(!/<(form|iframe)\b/i.test(s));
 assert(!/\$\d|utm_|workers\.dev|buy\.stripe/.test(s));
 assert(fs.existsSync('assets/styled/hebrew-name.jpg'));
 assert(fs.existsSync('product-engraved.html'));
 assert(fs.existsSync('product-engraved-men.html'));
});
