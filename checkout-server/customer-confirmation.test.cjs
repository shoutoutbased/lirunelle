/* Offline-only regression for Stripe's public confirmation and private routing.
 * The frozen digest covers every non-custom-text form field from the previous
 * approved Worker across all combinations/boundaries (no Stripe network). */
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),crypto=require('node:crypto');
const baseline=process.argv.includes('--baseline'),source=process.argv[2]||fs.readFileSync(__dirname+'/worker.js','utf8');
const start=Date.parse('2026-12-28T17:40:00Z'),end=Date.parse('2027-01-03T04:59:00Z');
let clock=start,forms=[];class FakeDate extends Date{static now(){return clock}}
const context={Date:FakeDate,URL,URLSearchParams,Request,Response,fetch:async(url,opts)=>{
 assert.equal(url,'https://api.stripe.com/v1/checkout/sessions');
 const f=new URLSearchParams(opts.body);forms.push(f);
 return new Response(JSON.stringify({url:'https://checkout.stripe.com/c/pay/mock',id:'cs_test_mock',currency:'usd',amount_total:Number(f.get('metadata[quoted_amount_cents]'))}),{status:200});
}};
vm.createContext(context);vm.runInContext(source.replace('export default {','globalThis.handler={')+'\nglobalThis.test={STYLE_PRICES,MYNSU,PRICING_VERSION,readLines,quote,createSession};',context);const sw=context.test;
const regular=[],gems=[],initials=[],name='דניאל אברהם',sampleGift='Private gift message';
for(const [style,prices] of Object.entries(sw.STYLE_PRICES)){
 if(style==='two-initial-disc')continue;
 for(const metal of ['gold-plated','rose-gold-plated','silver-plated',...(prices[1]===null?[]:['sterling-silver'])])for(const chain of ['cable','box','figaro','paperclip']){
  if(style==='name-birthstone'&&chain!=='cable')continue;
  const picture=['coin-keychain','vertical-bar-keychain','rectangle-keychain','heart-keychain','coin-pendant','vertical-bar-pendant','rectangle-pendant','heart-pendant'].includes(style);
  regular.push({qty:1,style,metal,chainStyle:chain,chainLength:'24',font:style==='name-necklace'?'font-2':'font-1',name:style==='hebrew-name'?name:picture?'':'Claire',hebrewReviewed:style==='hebrew-name'?'hebrew-v1':'',birthMonth:'7',design:picture?'picture':'',giftMessage:sampleGift});
 }
}
for(const metal of ['gold-plated','rose-gold-plated','silver-plated','sterling-silver'])for(const length of ['14','16','18','20','22','24'])initials.push({qty:1,style:'two-initial-disc',metal,chainStyle:'cable',chainLength:length,font:'font-7',firstInitial:'A',secondInitial:'J',name:'AJ',giftMessage:sampleGift});
for(const [style,g] of Object.entries(sw.MYNSU))for(const carat of g.carats?Object.keys(g.carats):[''])gems.push({qty:1,style,metal:g.metal,chainStyle:'cable',chainLength:'16',font:'',name:'',carat});
assert.equal(regular.length,244);assert.equal(initials.length,24);assert.equal(gems.length,8);
const he=regular.find(x=>x.style==='hebrew-name'),en=regular.find(x=>x.style==='name-necklace'),longHeb={...he,name:'א ב ג ד ה ו ז ח ט י'},longEnglish={...en,name:'ABCDEFGHIJK'},picture=regular.find(x=>x.style==='coin-keychain');
const mixes=[[he,gems[5]],[he,initials[0],gems[5],picture],Array.from({length:9},()=>({...longHeb,metal:'sterling-silver',chainStyle:'paperclip'})),Array.from({length:9},()=>({...longEnglish,metal:'sterling-silver',chainStyle:'paperclip'})),Array.from({length:9},()=>({...initials[0],metal:'sterling-silver'})),Array.from({length:9},()=>gems[1]),[{...gems[5],qty:2},{...he,qty:3},{...initials[0],qty:4}]];
const hash=crypto.createHash('sha256');
function verifyPublic(f,raw){
 const pub=f.get('custom_text[submit][message]');assert(pub.startsWith('Your order: '));assert(pub.length<=1200);
 const lines=pub.split('\n');assert.equal(lines.length,raw.length);
 assert.doesNotMatch(pub,/Jeweliful|MYNSU |order from|catalog font|NN-CL-HEB|NNB-ENG-SC|LI-DY10-D001159|Private gift message|\b(?:10464|11947|10461|11961|10463|10027)\b|guaranteed|Valentine|delivery date/i);
 for(const [i,l] of raw.entries()){
  assert(lines[i].startsWith((i+1)+'. ')||lines[i].startsWith('Your order: '+(i+1)+'. '));
  if(l.style==='hebrew-name')assert(lines[i].includes('Name: '+l.name));
  if(l.style==='two-initial-disc'){assert(lines[i].includes('First initial: A'));assert(lines[i].includes('Second initial: J'));}
  if(l.style.startsWith('mynsu-')){assert(lines[i].includes(sw.MYNSU[l.style].name));if(l.carat)assert(lines[i].includes(l.carat+' ct equivalent moissanite'));assert(lines[i].includes('adjustable 16–17.7 in'));}
  if(l.style==='name-necklace')assert(lines[i].includes('Name: '+l.name));
  if(l.design==='picture')assert(lines[i].includes('Picture engraving'));
  if(l.qty>1)assert(lines[i].endsWith('x'+l.qty));
 }
 for(const [k,v] of f){if(k==='custom_text[submit][message]'||k.startsWith('metadata['))continue;assert.doesNotMatch(v,/Jeweliful|order from MYNSU|catalog font|NN-CL-HEB|LI-DY10-D001159/);}
}
(async()=>{
 for(const t of [start-1,start,end-1,end]){clock=t;for(const lines of [...regular,...initials,...gems].map(x=>[x]).concat(mixes))for(const code of ['', 'GIFT25']){
  const q=sw.quote(sw.readLines(lines).lines,code,clock);
  const res=await sw.createSession({STRIPE_KEY:'mock'},{lines,code,pricing_version:sw.PRICING_VERSION,catalog_capability:'mynsu-live-v1',expected_amount_cents:q.amount_cents});
  assert.equal(res.amount_cents,q.amount_cents);const f=forms.at(-1);
  if(!baseline)verifyPublic(f,lines);
  // #66 intentionally adds the verified-receipt metadata marker. Require it,
  // then omit only that known new field from the historical private-form digest.
  assert.equal(f.get('metadata[receipt_v]'),'3');f.delete('metadata[receipt_v]');
  assert.equal(f.get('metadata[pricing_version]'),sw.PRICING_VERSION);f.set('metadata[pricing_version]','2027-flash-v6'); // normalize only the intentional contract version bump
  f.delete('custom_text[submit][message]');hash.update(f.toString()+'\n');
 }}
 const digest=hash.digest('hex');if(baseline){console.log(digest);return;}
 assert.equal(digest,'4849cdeecdbb03a5429fce9ef36aa7cae68fd0c42fbbdcb22c47d2c66ead279f');
 console.log('PASS',forms.length,'mock checkouts: public confirmation excludes routing, exact personalization retained, all private metadata/amounts byte-for-byte stable');
})().catch(e=>{console.error(e);process.exitCode=1});
