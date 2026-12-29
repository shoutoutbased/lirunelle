const assert=require('assert/strict'), vm=require('vm');
const fs=require('node:fs');
const source={html:fs.readFileSync(__dirname+'/../upload.html','utf8'),js:fs.readFileSync(__dirname+'/../assets/site.js','utf8')};
const exactCopy='Attach your picture in your email app before sending. Your file is not uploaded here. This is a quote request, not an order.';
assert.ok(source.html.indexOf(exactCopy)>0);
assert.ok(source.html.indexOf(exactCopy)<source.html.indexOf('data-upload-submit'));
assert.ok(source.html.includes('href="mailto:josh@launchharbor.co">josh@launchharbor.co</a>'));
assert.ok(source.html.includes('aria-describedby="picture-quote-instructions" disabled>Open email draft</button>'));
function makeNode(start={}){
  const listeners={}; const classes=new Set();
  return Object.assign({hidden:false,textContent:'',value:'',disabled:false,src:null,
  classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),contains:k=>classes.has(k)},
  addEventListener:(k,fn)=>(listeners[k]??=[]).push(fn),
  emit:(k,e={})=>{const event={preventDefault(){event.prevented=true;},...e}; (listeners[k]||[]).forEach(fn=>fn(event));return event;},
  removeAttribute(k){delete this[k]},hasAttribute(k){return k==='data-upload-form'},
  querySelector(){return null;}},start)
}
function run({throwStorage=false, configEmail="josh@launchharbor.co"}={}){
const input=makeNode({files:[]}), emptyBox=makeNode(), fileBox=makeNode({hidden:true}), preview=makeNode(), name=makeNode(), size=makeNode(), error=makeNode({hidden:true}), submit=makeNode({disabled:true}), remove=makeNode(), note=makeNode(), after=makeNode({hidden:true});
const drop=makeNode({querySelector:(sel)=>({'[data-dropzone-empty]':emptyBox,'[data-dropzone-file]':fileBox,'[data-upload-preview]':preview,'[data-upload-name]':name,'[data-upload-size]':size,'[data-upload-remove]':remove})[sel]});
const form=makeNode({querySelector:(sel)=>({'[data-form-note]':after,'[data-upload-input]':input,'#upload-note':note})[sel]});
const map=new Map([['lirunelle_upload_name','legacy.png'],['other','untouched']]);let allocated=[],revoked=[];
const location={href:'https://fixture.test/upload.html'};
const ctx={document:{querySelector:(sel)=>({'[data-upload-input]':input,'[data-dropzone]':drop,'[data-upload-error]':error,'[data-upload-submit]':submit})[sel],querySelectorAll:sel=>sel==='form[data-draft-form]'?[form]:[]},window:{PRICING:{checkout:{orderEmail:configEmail}}},location,
localStorage:{removeItem(k){if(throwStorage)throw Error("storage unavailable");map.delete(k)},setItem(){throw Error("Unexpected storage write")}},
URL:{createObjectURL(file){const u='blob:test'+allocated.length;allocated.push([u,file]);return u},revokeObjectURL(u){revoked.push(u)}},
DataTransfer:class{constructor(){this.files=[];this.items={add:f=>this.files.push(f)}}}};
const upload=source.js.slice(source.js.indexOf('    // Picture quote:'),source.js.indexOf('    // Style chosen on the picker'));
const draft=source.js.slice(source.js.indexOf('    // Draft forms never submit anywhere'),source.js.lastIndexOf('  });\n})();'));
vm.runInNewContext(upload+'\n'+draft,ctx);
if(!throwStorage)assert.equal(map.has('lirunelle_upload_name'),false); assert.equal(map.get('other'),'untouched');
assert.equal(submit.disabled,true);
const file={name:'synthetic-private-name.png',type:'image/png',size:100};
input.files=[file];input.emit('change');assert.equal(submit.disabled,false);assert.equal(name.textContent,file.name);assert.equal(size.textContent,'1 KB');assert.equal(fileBox.hidden,false);assert.equal(emptyBox.hidden,true);assert.equal(preview.src,'blob:test0');
if(!throwStorage)assert.equal(map.has('lirunelle_upload_name'),false);
note.value='Synthetic note & more?';assert.equal(form.emit('submit').prevented,true);assert.equal(after.hidden,false);
if(configEmail==='josh@launchharbor.co'){const u=new URL(location.href);assert.equal(u.protocol,'mailto:');assert.equal(u.pathname,configEmail);assert.equal(u.searchParams.get('subject'),'Picture engraving quote');let body=u.searchParams.get('body');assert.ok(body.includes('I’d like a quote'));assert.ok(body.includes('Synthetic note & more?'));assert.ok(!/attach|synthetic-private-name/i.test(body));}
else assert.equal(location.href,'https://fixture.test/upload.html');
const second={name:'new.webp',type:'image/webp',size:2024};assert.equal(drop.emit('drop',{dataTransfer:{files:[second]}}).prevented,true);assert.equal(name.textContent,'new.webp');assert.equal(size.textContent,'2 KB');assert.equal(preview.src,'blob:test1');assert.equal(revoked[0],'blob:test0');
remove.emit('click');assert.equal(submit.disabled,true);assert.equal(name.textContent,'');assert.equal(size.textContent,'');assert.equal(preview.src,undefined);assert.equal(revoked[1],'blob:test1');
input.files=[{name:'bad.txt',type:'text/plain',size:23}];input.emit('change');assert.equal(submit.disabled,true);assert.equal(error.hidden,false);assert.match(error.textContent,/not a picture/);
input.files=[{name:'large.png',type:'image/png',size:11*1024*1024}];input.emit('change');assert.equal(submit.disabled,true);assert.equal(error.hidden,false);assert.match(error.textContent,/up to 10 MB/);
input.files=[];input.emit('change');assert.equal(submit.disabled,true);assert.equal(error.hidden,true);
}
run();run({throwStorage:true});run({configEmail:'invalid'});
new vm.Script(source.js);
console.log('PASS: exact script syntax, static HTML, mocked DOM change/drop/remove/invalid/oversize/mailto, neutral body, query value encoding, legacy storage cleanup (preserving unrelated storage), fallback when storage unavailable, invalid configured email prevented. No network or mail app opened.');

