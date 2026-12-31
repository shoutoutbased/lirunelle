const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
function node(tag){
  let txt='';
  return {tag,value:'',children:[],attrs:{},listeners:{},get textContent(){return txt},set textContent(v){txt=String(v);this.children=[]},setAttribute(k,v){this.attrs[k]=v},getAttribute(k){return this.attrs[k]||null},removeAttribute(k){delete this.attrs[k]},appendChild(n){this.children.push(n);n.parentNode=this;return n},insertBefore(n){return this.appendChild(n)},addEventListener(k,fn){(this.listeners[k]??=[]).push(fn)},fire(k){for(const fn of this.listeners[k]||[])fn({target:this})},dispatchEvent(e){this.fire(e.type)}};
}
const parent=node('div'),source=parent.appendChild(node('input'));source.id='engrave';const ctx={window:{},document:{head:node('head'),createElement:node,getElementById(){return null}},Event};vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,'../assets/hebrew-input.js'),'utf8'),ctx);
const H=ctx.window.LirunelleHebrew;let exact='';let calls=0;
const t=H.attachTranslator(source,{onChange(v){exact=v;calls++}}),h=t.hebrewInput,help=parent.children.find(n=>n.className==='hebrew-translate').children.find(n=>n.className==='hebrew-translate-help');
assert.equal(h.attrs['aria-describedby'],help.id);
function input(s){source.value=s;source.fire('input')}
for(const [english,raw] of [['Jessica','ג׳סיקה'],['Joshua','ג׳ושוע'],['Charlie',H.transliterate('Charlie')]]){
 input(english);assert.equal(h.value,raw);assert.equal(exact,raw);assert.equal(H.valid(raw),false);assert.equal(h.attrs['aria-invalid'],'true');
 assert.match(help.textContent,/Our suggested spelling includes a punctuation mark/);assert.match(help.textContent,/unchanged/);assert.match(help.textContent,/edit it above/);
 assert.equal(help.children.length,1);assert.equal(help.children[0].href,'/contact.html');assert.equal(help.children[0].textContent,'Ask us about Hebrew spelling');assert.equal(help.children[0].className,'hebrew-spelling-help');
 assert.equal(help.children[0].listeners.click,undefined);
}
input('Daniel');assert.equal(h.value,'דניאל');assert.equal(exact,'דניאל');assert(H.valid(exact));assert.equal(h.attrs['aria-invalid'],'false');assert.equal(help.children.length,0);
input('Joshua');h.value='יהושע';h.fire('input');assert.equal(exact,'יהושע');assert(H.valid(exact));assert.equal(help.children.length,0);
t.setHebrew('דניאל אברהם');assert.equal(exact,'דניאל אברהם');assert(H.valid(exact));assert.equal(H.letters(exact),10);
for(const raw of ['ג׳ון','דניאל  אברהם','אבגדהוזחטיכ','דניאל A','דניאל\n']){t.setHebrew(raw);assert.equal(exact,raw);assert.equal(h.value,raw);assert(!H.valid(raw));assert.equal(h.attrs['aria-invalid'],'true');assert(!help.textContent.includes('Our suggested spelling'));assert.equal(help.children[0].href,'/contact.html');}
assert.ok(calls>=10);console.log('PASS blocked English suggestions preserve exact Hebrew; explicit accessible help; user edits and valid control recover; invalid punctuation and lengths remain blocked.');
