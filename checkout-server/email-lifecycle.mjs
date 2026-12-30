// Staged email infrastructure. NOT imported by production worker.
// No provider calls without explicit enabled flag and verified sending configuration.
const SITE = "https://lirunelle.com";
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const text = (s, max=180) => {
  if (typeof s !== "string" || !s.trim() || s.length>max || /[\x00-\x1f\x7f]/.test(s)) throw Error("invalid_text");
  return s.trim();
};
export function emailAddress(v) {
  if (typeof v!=="string") throw Error("invalid_email");
  const e=v.trim().toLowerCase();
  if(e.length>254 || !/^[^\s@<>]+@[^\s@<>.]+(?:\.[^\s@<>.]+)+$/.test(e)||/[\x00-\x1f\x7f,;]/.test(e))throw Error("invalid_email");
  return e;
}
function url(v,host,pathPrefix) {
  const u=new URL(v);
  if(u.protocol!=="https:" || u.hostname!==host || u.username || u.password || u.port || u.hash || (pathPrefix&&!u.pathname.startsWith(pathPrefix)))throw Error("invalid_link");
  return u.href;
}
function orderRef(v) {
  if(typeof v!=="string"||!/^[A-Z0-9-]{6,40}$/.test(v))throw Error("invalid_order_reference");
  return v;
}
function amount(v) {
  if(!Number.isSafeInteger(v)||v<1)throw Error("invalid_amount");
  return new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(v/100);
}
function detailLines(items) {
  if(!Array.isArray(items)||!items.length||items.length>20)throw Error("invalid_items");
  return items.map(x=>{
    if(!Number.isSafeInteger(x.qty)||x.qty<1||x.qty>20)throw Error("invalid_quantity");
    // Supply public brand-facing descriptions only, never supplier SKU/internal notes.
    const title=text(x.title,200);
    return x.qty+" × "+title;
  });
}
function message({subject,lines,cta,footer=[]}) {
  const t=[...lines,cta&&cta.label+": "+cta.url,...footer].filter(Boolean).join("\n\n");
  const p=lines.map(x=>"<p style=\"margin:0 0 16px\">"+esc(x)+"</p>").join("");
  const b=cta?'<p style="margin:24px 0"><a style="background:#22201d;color:white;padding:13px 22px;text-decoration:none;display:inline-block" href="'+esc(cta.url)+'">'+esc(cta.label)+'</a></p>':"";
  const foot=footer.map(x=>"<p style=\"font-size:12px;color:#635c54\">"+esc(x)+"</p>").join("");
  return {subject,text:t,html:'<!doctype html><html><body style="background:#f7f4ef;color:#241e19;font:16px/1.6 Arial,sans-serif"><div style="max-width:580px;margin:auto;background:white;padding:30px"><h1 style="font:32px Georgia,serif;letter-spacing:.08em">LIRUNELLE</h1>'+p+b+foot+'<p style="font-size:12px"><a href="https://lirunelle.com/contact.html">Contact Lirunelle</a></p></div></body></html>'};
}
function marketing({consented,unsubscribeUrl,mailingAddress}) {
  if(consented!==true)throw Error("no_marketing_consent");
  const unsub=url(unsubscribeUrl,"lirunelle.com","/unsubscribe");
  const address=text(mailingAddress,300);
  return {footer:["You requested email updates from Lirunelle.","Unsubscribe: "+unsub,address],headers:{"List-Unsubscribe":"<"+unsub+">","List-Unsubscribe-Post":"List-Unsubscribe=One-Click"}};
}
export function welcomeEmail({code,expiresAt,consented,unsubscribeUrl,mailingAddress}) {
  if(typeof code!=="string"||!/^WELCOME10-[A-Z0-9]{16,32}$/.test(code))throw Error("invalid_issued_code");
  const exp=new Date(expiresAt);
  if(!Number.isFinite(exp.getTime())||exp.getTime()<=Date.now())throw Error("invalid_expiry");
  const m=marketing({consented,unsubscribeUrl,mailingAddress});
  const expiry=new Intl.DateTimeFormat("en-US",{dateStyle:"medium",timeZone:"America/New_York"}).format(exp);
  return {...message({subject:"Your Lirunelle welcome gift: 10% off",lines:["Something personal, just for you.","Your welcome code is "+code+".","Use it at checkout for 10% off eligible regular-price pieces on your first order. This offer cannot be combined with another discount; if an active offer saves you more, the better offer applies.","Your code is valid through "+expiry+" (Eastern time), subject to the terms shown at checkout."],cta:{label:"Find your piece",url:SITE+"/"},footer:m.footer}),headers:m.headers};
}
export function orderConfirmation({reference,amountCents,items}) {
  const ref=orderRef(reference), total=amount(amountCents), products=detailLines(items);
  return message({subject:"Your Lirunelle order is confirmed | "+ref,lines:["Thank you for choosing Lirunelle. We've received your payment and confirmed your order.","Order "+ref,...products,"Total paid: "+total,"Personalized pieces are made to order. Ready-to-ship pieces can arrive separately. We'll email you when tracking is available."],cta:{label:"Questions about your order?",url:SITE+"/contact.html"}});
}
export function cartReminder({consented,unsubscribeUrl,mailingAddress,restoreUrl}) {
  const m=marketing({consented,unsubscribeUrl,mailingAddress});
  // The restoration endpoint must resolve an opaque signed token; never put PII/cart details in links.
  const restore=url(restoreUrl,"lirunelle.com","/restore-cart");
  const u=new URL(restore);
  if([...u.searchParams.keys()].some(k=>k!=="token") || !/^[A-Za-z0-9_-]{24,200}$/.test(u.searchParams.get("token")||""))throw Error("invalid_restore_token");
  return {...message({subject:"Still thinking about your Lirunelle piece?",lines:["Your saved cart is waiting when you're ready.","Come back to review your design and current pricing. Nothing has been charged."],cta:{label:"Review your cart",url:restore},footer:m.footer}),headers:m.headers};
}
export function shippingEmail({reference,carrier,trackingNumber,trackingUrl,allowedCarrierHosts}) {
  const ref=orderRef(reference), c=text(carrier,50), n=text(trackingNumber,80);
  const host=new URL(trackingUrl).hostname;
  if(!Array.isArray(allowedCarrierHosts)||!allowedCarrierHosts.includes(host))throw Error("unverified_carrier_host");
  return message({subject:"Your Lirunelle shipment is on its way | "+ref,lines:["Good news: a shipment for order "+ref+" has been handed off to "+c+".","Tracking number: "+n,"If your order contains multiple pieces, you may receive separate shipment emails."],cta:{label:"Track your shipment",url:url(trackingUrl,host)}});
}
const bytes = s=>new TextEncoder().encode(s);
const hex = a=>Array.from(new Uint8Array(a),x=>x.toString(16).padStart(2,"0")).join("");
function same(a,b) {
  if(typeof a!=="string"||typeof b!=="string"||a.length!==b.length)return false;
  let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0;
}
async function hmac(secret,msg) {
  const k=await crypto.subtle.importKey("raw",bytes(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  return hex(await crypto.subtle.sign("HMAC",k,bytes(msg)));
}
export function newWelcomeCode() {
  return "WELCOME10-"+hex(crypto.getRandomValues(new Uint8Array(12))).toUpperCase();
}
export async function welcomeCodeDigest(code,secret) {
  if(!/^WELCOME10-[A-Z0-9]{16,32}$/.test(code)||typeof secret!=="string"||secret.length<32)throw Error("invalid_code_digest");
  return hmac(secret,"welcome10:"+code);
}
export async function verifyStripeEvent(raw,signature,secret,nowMs=Date.now()) {
  if(typeof raw!=="string"||raw.length>262144||typeof signature!=="string"||signature.length>4096||typeof secret!=="string"||!secret.startsWith("whsec_"))throw Error("invalid_signature");
  const parts=signature.split(",").map(x=>x.trim().split("="));
  const ts=parts.filter(x=>x[0]==="t");
  if(ts.length!==1||!/^\d{10}$/.test(ts[0][1]))throw Error("invalid_signature");
  const t=Number(ts[0][1]);
  if(Math.abs(nowMs-t*1000)>300000)throw Error("expired_signature");
  const digest=await hmac(secret,t+"."+raw);
  if(!parts.some(x=>x[0]==="v1"&&same(x[1],digest)))throw Error("invalid_signature");
  const event=JSON.parse(raw);
  if(!event||typeof event.id!=="string"||!/^evt_[A-Za-z0-9]+$/.test(event.id))throw Error("invalid_event");
  return event;
}
export function paidOrderCandidate(event) {
  if(!["checkout.session.completed","checkout.session.async_payment_succeeded"].includes(event?.type))return null;
  const s=event.data?.object;
  if(!s||s.mode!=="payment"||s.status!=="complete"||s.payment_status!=="paid"||s.currency!=="usd"||!/^cs_(live|test)_[A-Za-z0-9_-]+$/.test(s.id||"")||
  !Number.isSafeInteger(s.amount_total)||s.amount_total<=0||String(s.amount_total)!==s.metadata?.quoted_amount_cents)return null;
  if(event.livemode!==true||!s.id.startsWith("cs_live_"))return null;
  return {sessionId:s.id,eventId:event.id,amountCents:s.amount_total};
}
// Sender must be called by a durable outbox only after authoritative event verification.
// A provider acceptance ID means queued/accepted, not delivered to the inbox.
export async function sendViaResend({env,to,mail,idempotencyKey,fetchImpl=fetch}) {
  if(env?.EMAIL_LIFECYCLE_ENABLED!=="true"||!env.RESEND_API_KEY||!/^Lirunelle <[a-z0-9.-]+@(?:orders|mail)\.lirunelle\.com>$/.test(env.LIRUNELLE_EMAIL_FROM||""))throw Error("email_sender_disabled");
  const recipient=emailAddress(to);
  if(typeof idempotencyKey!=="string"||!/^[A-Za-z0-9/_-]{8,200}$/.test(idempotencyKey))throw Error("invalid_idempotency_key");
  if(!mail?.subject||!mail?.html||!mail?.text)throw Error("invalid_template");
  const body={from:env.LIRUNELLE_EMAIL_FROM,to:[recipient],subject:text(mail.subject,180),html:mail.html,text:mail.text};
  if(env.LIRUNELLE_REPLY_TO)body.reply_to=emailAddress(env.LIRUNELLE_REPLY_TO);
  if(mail.headers)body.headers=mail.headers;
  const res=await fetchImpl("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+env.RESEND_API_KEY,"Content-Type":"application/json","Idempotency-Key":idempotencyKey},body:JSON.stringify(body)});
  if(!res.ok)throw Error("email_provider_rejected_"+res.status);
  const data=await res.json();
  if(typeof data?.id!=="string"||!data.id)throw Error("missing_provider_acceptance");
  return {accepted:true,providerId:data.id};
}
