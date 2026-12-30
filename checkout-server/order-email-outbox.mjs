// Staged, not imported or enabled by the production Worker.
// Dedicated D1 storage; never log/pay/fulfill from this module. No public routes.
import {emailAddress,orderConfirmation,verifyStripeEvent,paidOrderCandidate,sendViaResend} from "./email-lifecycle.mjs";
const encoder=new TextEncoder(), decoder=new TextDecoder();
const hex=a=>Array.from(new Uint8Array(a),x=>x.toString(16).padStart(2,"0")).join("");
const fromHex=s=>Uint8Array.from(s.match(/../g)||[],x=>parseInt(x,16));
const TWENTY_THREE_HOURS=23*3600000, LEASE=120000;
function assertKey(s){if(typeof s!=="string"||!/^[0-9a-f]{64}$/i.test(s))throw Error("missing_outbox_secret"); return fromHex(s);}
async function jobKey(id,secret){
  const k=await crypto.subtle.importKey("raw",assertKey(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  return hex(await crypto.subtle.sign("HMAC",k,encoder.encode("order-confirmation:"+id)));
}
async function payloadKey(secret){
  return crypto.subtle.importKey("raw",assertKey(secret),{name:"AES-GCM"},false,["encrypt","decrypt"]);
}
async function seal(value,secret,key){
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const ciphertext=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:encoder.encode(key)},await payloadKey(secret),encoder.encode(JSON.stringify(value)));
  return hex(iv)+":"+hex(ciphertext);
}
async function unseal(value,secret,key){
  const [iv,ciphertext]=String(value||"").split(":");
  if(!/^[a-f0-9]{24}$/.test(iv)||!/^([a-f0-9]{2})+$/.test(ciphertext||""))throw Error("invalid_envelope");
  return JSON.parse(decoder.decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:fromHex(iv),additionalData:encoder.encode(key)},await payloadKey(secret),fromHex(ciphertext))));
}
function storageConfig(env){
  if(!env?.ORDER_MAIL_DB)throw Error("storage_disabled");
  assertKey(env.ORDER_MAIL_KEY_SECRET);assertKey(env.ORDER_MAIL_ENCRYPTION_SECRET);
  if(env.ORDER_MAIL_KEY_SECRET===env.ORDER_MAIL_ENCRYPTION_SECRET)throw Error("secret_separation");
}
function config(env){
  if(env?.ORDER_CONFIRMATION_ENABLED!=="true" || env.EMAIL_LIFECYCLE_ENABLED!=="true" || !env.ORDER_MAIL_DB||!env.ORDER_WEBHOOK_SECRET||
     !env.RESEND_API_KEY||!env.LIRUNELLE_EMAIL_FROM||!Number.isSafeInteger(Number(env.ORDER_CONFIRMATIONS_START_MS))||Number(env.ORDER_CONFIRMATIONS_START_MS)<=0)throw Error("confirmation_disabled");
  storageConfig(env);
}
async function getStripe(path,env,fetchImpl){
  if(!env.STRIPE_KEY)throw Error("stripe_read_disabled");
  const r=await fetchImpl("https://api.stripe.com/v1/"+path,{method:"GET",headers:{Authorization:"Bearer "+env.STRIPE_KEY}});
  if(!r.ok)throw Error("stripe_read_failed");
  return r.json();
}
// Fetch Stripe's authoritative live receipt and line items independent of thanks.html.
// The signed event merely identifies a candidate. Its creation time blocks historical replay;
// a checkout opened before activation may legitimately complete after activation.
export async function queuePaidOrder({raw,signature,env,nowMs=Date.now(),fetchImpl=fetch}){
  config(env);
  const event=await verifyStripeEvent(raw,signature,env.ORDER_WEBHOOK_SECRET,nowMs);
  const candidate=paidOrderCandidate(event);
  if(!candidate||!Number.isSafeInteger(event.created)||event.created*1000<Number(env.ORDER_CONFIRMATIONS_START_MS))return {status:"ignored"};
  const id=encodeURIComponent(candidate.sessionId);
  const session=await getStripe("checkout/sessions/"+id,env,fetchImpl);
  if(session.id!==candidate.sessionId||session.livemode!==true||session.status!=="complete"||session.mode!=="payment"||
     session.payment_status!=="paid"||session.currency!=="usd"||session.metadata?.receipt_v!=="3"||
     session.amount_total!==candidate.amountCents||String(session.amount_total)!==session.metadata?.quoted_amount_cents||
     !Number.isSafeInteger(session.created)||session.created>event.created)return {status:"ignored"};
  let to;
  try{to=emailAddress(session.customer_details?.email||session.customer_email);}catch{return {status:"recipient_missing"};}
  const key=await jobKey(session.id,env.ORDER_MAIL_KEY_SECRET);
  const existing=await env.ORDER_MAIL_DB.prepare("SELECT state FROM order_mail WHERE mail_key=?").bind(key).first();
  if(existing)return {status:"already_queued"};
  const lineList=await getStripe("checkout/sessions/"+id+"/line_items?limit=100",env,fetchImpl);
  if(!Array.isArray(lineList.data)||!lineList.data.length||lineList.has_more)return {status:"review"};
  if(lineList.data.some(x=>x.currency!=="usd"||!Number.isSafeInteger(x.amount_total)||x.amount_total<0||!Number.isSafeInteger(x.quantity)||x.quantity<1||
      typeof x.description!=="string"||/(?:Jeweliful|catalog font|order from MYNSU|NN-CL-HEB|LI-DY10)/i.test(x.description))||
      lineList.data.reduce((s,x)=>s+x.amount_total,0)!==session.amount_total)return {status:"review"};
  // Only public line item descriptions. Product data snapshot is not client-controlled.
  const reference="LR-"+key.substring(0,24).toUpperCase();
  const mail=orderConfirmation({reference,amountCents:session.amount_total,items:lineList.data.map(x=>({qty:x.quantity,title:x.description}))});
  const envelope=await seal({to,mail},env.ORDER_MAIL_ENCRYPTION_SECRET,key);
  // Keep the minimal encrypted session pointer for authenticated order support even after purging the message.
  const sealedSession=await seal({sessionId:session.id,amountCents:session.amount_total},env.ORDER_MAIL_ENCRYPTION_SECRET,key+":session");
  const r=await env.ORDER_MAIL_DB.prepare("INSERT INTO order_mail(mail_key,public_reference,encrypted_session,encrypted_payload,state,created_ms,next_attempt_ms) VALUES(?,?,?,?,'pending',?,?) ON CONFLICT(mail_key) DO NOTHING").bind(key,reference,sealedSession,envelope,nowMs,nowMs).run();
  return {status:r.meta?.changes?"queued":"already_queued"};
}
// PRIVATE support lookup. Do not expose this function through a public endpoint. The caller
// must authorize the support operator before querying, and verify customer identity before disclosing details.
export async function lookupOrderReference({env,reference}){
  storageConfig(env);
  if(typeof reference!=="string"||!/^LR-[A-F0-9]{24}$/.test(reference))return null;
  const row=await env.ORDER_MAIL_DB.prepare("SELECT mail_key,encrypted_session,state FROM order_mail WHERE public_reference=?").bind(reference).first();
  if(!row)return null;
  const order=await unseal(row.encrypted_session,env.ORDER_MAIL_ENCRYPTION_SECRET,row.mail_key+":session");
  if(await jobKey(order.sessionId,env.ORDER_MAIL_KEY_SECRET)!==row.mail_key)throw Error("order_reference_mismatch");
  return {sessionId:order.sessionId,state:row.state};
}
async function isStillPaid(order,env,fetchImpl){
  const session=await getStripe("checkout/sessions/"+encodeURIComponent(order.sessionId)+"?expand%5B%5D=payment_intent.latest_charge",env,fetchImpl);
  const pi=session.payment_intent, charge=pi?.latest_charge;
  return session.id===order.sessionId&&session.livemode===true&&session.status==="complete"&&session.mode==="payment"&&
    session.payment_status==="paid"&&session.currency==="usd"&&session.amount_total===order.amountCents&&
    session.metadata?.receipt_v==="3"&&session.metadata?.quoted_amount_cents===String(order.amountCents)&&
    pi?.livemode===true&&pi.status==="succeeded"&&pi.currency==="usd"&&pi.amount_received===order.amountCents&&
    charge?.livemode===true&&charge.status==="succeeded"&&charge.paid===true&&charge.currency==="usd"&&
    charge.amount===order.amountCents&&charge.amount_refunded===0&&charge.refunded===false&&charge.disputed===false;
}
// Claim in one atomic statement; expired leases allow crash recovery. The provider
// deduplicates the identical request for 24h; our retry deadline is deliberately shorter.
export async function dispatchOrderMail({env,nowMs=Date.now(),send=sendViaResend,fetchImpl=fetch}){
  config(env);const db=env.ORDER_MAIL_DB;
  await db.prepare("UPDATE order_mail SET state='review',lease_token=NULL,lease_until_ms=NULL WHERE state IN ('pending','sending') AND first_attempt_ms IS NOT NULL AND first_attempt_ms<=? AND (lease_until_ms IS NULL OR lease_until_ms<=?)").bind(nowMs-TWENTY_THREE_HOURS,nowMs).run();
  const token=hex(crypto.getRandomValues(new Uint8Array(16)));
  const job=await db.prepare("UPDATE order_mail SET state='sending',lease_token=?,lease_until_ms=?,first_attempt_ms=COALESCE(first_attempt_ms,?),last_attempt_ms=?,attempts=attempts+1 WHERE mail_key=(SELECT mail_key FROM order_mail WHERE ((state='pending' AND next_attempt_ms<=?) OR (state='sending' AND lease_until_ms<=?)) AND (first_attempt_ms IS NULL OR first_attempt_ms>?) ORDER BY created_ms LIMIT 1) RETURNING mail_key,encrypted_session,encrypted_payload,first_attempt_ms,attempts").bind(token,nowMs+LEASE,nowMs,nowMs,nowMs,nowMs,nowMs-TWENTY_THREE_HOURS).first();
  if(!job)return {status:"empty"};
  let payload,order;
  try{
    payload=await unseal(job.encrypted_payload,env.ORDER_MAIL_ENCRYPTION_SECRET,job.mail_key);
    order=await unseal(job.encrypted_session,env.ORDER_MAIL_ENCRYPTION_SECRET,job.mail_key+":session");
    if(await jobKey(order.sessionId,env.ORDER_MAIL_KEY_SECRET)!==job.mail_key)throw Error("order_reference_mismatch");
  }
  catch{await db.prepare("UPDATE order_mail SET state='review',lease_token=NULL,lease_until_ms=NULL WHERE mail_key=? AND lease_token=?").bind(job.mail_key,token).run();return {status:"review"};}
  let result;
  try{
    // Re-read immediately before provider submission. A canceled, refunded (even partially),
    // disputed, mismatched, or unprovable payment goes to manual review instead of sending stale totals.
    if(!await isStillPaid(order,env,fetchImpl)){
      await db.prepare("UPDATE order_mail SET state='review',lease_token=NULL,lease_until_ms=NULL WHERE mail_key=? AND lease_token=?").bind(job.mail_key,token).run();
      return {status:"review"};
    }
    result=await send({env,to:payload.to,mail:payload.mail,idempotencyKey:"order-confirmation/"+job.mail_key});
    if(!result?.accepted||!result.providerId)throw Error("not_accepted");
  }
  catch{
    const retry=Math.min(3600000,30000*(2**Math.min(7,job.attempts)));
    // The next run will move an uncertain delivery beyond the retry horizon to review.
    await db.prepare("UPDATE order_mail SET state='pending',next_attempt_ms=?,lease_token=NULL,lease_until_ms=NULL WHERE mail_key=? AND lease_token=?").bind(nowMs+retry,job.mail_key,token).run();
    return {status:"retry_pending"};
  }
  // Record provider acceptance before any delivery claim. Purge recipient/message body
  // after acceptance; leave logical key and provider ID so delayed replays cannot send.
  const r=await db.prepare("UPDATE order_mail SET state='accepted',provider_id=?,encrypted_payload=NULL,lease_token=NULL,lease_until_ms=NULL WHERE mail_key=? AND state='sending' AND lease_token=?").bind(result.providerId,job.mail_key,token).run();
  return {status:r.meta?.changes?"accepted":"reconcile"};
}
