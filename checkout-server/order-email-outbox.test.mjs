import test from "node:test";import assert from "node:assert/strict";import {DatabaseSync} from "node:sqlite";import {readFileSync} from "node:fs";import {createHmac} from "node:crypto";import {queuePaidOrder,dispatchOrderMail} from "./order-email-outbox.mjs";
const now=Date.now(),secret="whsec_fixture",email="fixture@example.com";
const session={id:"cs_live_fixture123",livemode:true,status:"complete",payment_status:"paid",mode:"payment",currency:"usd",amount_total:5350,created:Math.floor(now/1000),metadata:{receipt_v:"3",quoted_amount_cents:"5350",piece_1:"private vendor detail"},customer_details:{email}};
const lines={has_more:false,data:[{currency:"usd",amount_total:5350,quantity:1,description:"Name necklace, gold plated"}]};
function harness(){
 const sql=new DatabaseSync(":memory:");sql.exec(readFileSync(new URL("./email-outbox.sql",import.meta.url),"utf8"));
 const bind={prepare(q){return {bind(...values){return {async first(){return sql.prepare(q).get(...values)||null;},async run(){return {meta:{changes:Number(sql.prepare(q).run(...values).changes)}};}};}};}};
 const env={ORDER_CONFIRMATION_ENABLED:"true",EMAIL_LIFECYCLE_ENABLED:"true",ORDER_MAIL_DB:bind,ORDER_WEBHOOK_SECRET:secret,RESEND_API_KEY:"mock",LIRUNELLE_EMAIL_FROM:"Lirunelle <orders@orders.lirunelle.com>",ORDER_CONFIRMATIONS_START_MS:String(now-3600000),ORDER_MAIL_KEY_SECRET:"a1".repeat(32),ORDER_MAIL_ENCRYPTION_SECRET:"b2".repeat(32),STRIPE_KEY:"mock"};
 const read=(s=session,l=lines)=>async u=>new Response(JSON.stringify(u.includes("line_items")?l:s),{status:200});
 function event(s=session,id="evt_fixture1",type="checkout.session.completed",created=Math.floor(now/1000)){return {id,type,livemode:true,created,data:{object:s}};}
 function queue(e=event(),timestamp=now,readStripe=read()){const raw=JSON.stringify(e),t=Math.floor(timestamp/1000),signature="t="+t+",v1="+createHmac("sha256",secret).update(t+"."+raw).digest("hex");return queuePaidOrder({raw,signature,env,nowMs:timestamp,fetchImpl:readStripe});}
 return {sql,env,read,event,queue};
}
test("paid event enqueues without any thanks page visit; duplicate and later event dedupe durably",async()=>{
 const h=harness();assert.deepEqual(await h.queue(),{status:"queued"});
 assert.equal(h.sql.prepare("SELECT * FROM order_mail").all().length,1);const row=h.sql.prepare("SELECT * FROM order_mail").get();assert.doesNotMatch(row.encrypted_payload,/fixture@example.com|private vendor detail/);assert.doesNotMatch(row.mail_key,/cs_live/);
 assert.deepEqual(await h.queue(h.event(session,"evt_fixture2","checkout.session.async_payment_succeeded")),{status:"already_queued"});
 const calls=[];const send=async x=>{calls.push(x);assert.equal(x.to,email);assert.doesNotMatch(x.mail.text,/private vendor detail/);return {accepted:true,providerId:"provider-1"};};
 assert.deepEqual(await dispatchOrderMail({env:h.env,nowMs:now,send}),{status:"accepted"});
 const accepted=h.sql.prepare("SELECT * FROM order_mail").get();assert.equal(accepted.encrypted_payload,null);assert.equal(accepted.provider_id,"provider-1");
 assert.deepEqual(await h.queue(h.event(session,"evt_fixture3"),now+3*86400000),{status:"already_queued"});
 assert.deepEqual(await dispatchOrderMail({env:h.env,nowMs:now+3*86400000,send}),{status:"empty"});assert.equal(calls.length,1);
});
test("unpaid/expired, mismatched authoritative amount, past activation, private line details and missing recipient blocked",async()=>{
 const h=harness();
 assert.equal((await h.queue(h.event({...session,payment_status:"unpaid"}))).status,"ignored");
 assert.equal((await h.queue(h.event({...session,status:"expired"}))).status,"ignored");
 assert.equal((await h.queue(h.event(),now,h.read({...session,amount_total:1}))).status,"ignored");
 assert.equal((await h.queue(h.event(session,"evt_old","checkout.session.completed",Math.floor((now-7200000)/1000)))).status,"ignored");
 assert.equal((await h.queue(h.event(),now,h.read(session,{data:[{...lines.data[0],description:"Jeweliful catalog font 1"}]}))).status,"review");
 assert.equal((await h.queue(h.event(),now,h.read({...session,customer_details:{}}))).status,"recipient_missing");
 assert.equal(h.sql.prepare("SELECT count(*) AS n FROM order_mail").get().n,0);
});
test("temporary timeout retries exact same recipient body and idempotency key",async()=>{
 const h=harness();await h.queue();const calls=[];
 const send=async x=>{calls.push({to:x.to,mail:x.mail,key:x.idempotencyKey});if(calls.length===1)throw Error("ambiguous timeout");return {accepted:true,providerId:"provider-id"};};
 assert.equal((await dispatchOrderMail({env:h.env,nowMs:now,send})).status,"retry_pending");
 assert.equal((await dispatchOrderMail({env:h.env,nowMs:now+1000,send})).status,"empty");
 assert.equal((await dispatchOrderMail({env:h.env,nowMs:now+120000,send})).status,"accepted");
 assert.deepEqual(calls[0],calls[1]);
});
test("ambiguous attempts beyond provider cache become review instead of sending again",async()=>{
 const h=harness();await h.queue();let count=0;const send=async()=>{count++;throw Error("ambiguous");};
 await dispatchOrderMail({env:h.env,nowMs:now,send});assert.equal((await dispatchOrderMail({env:h.env,nowMs:now+24*3600000,send})).status,"empty");
 assert.equal(h.sql.prepare("SELECT state FROM order_mail").get().state,"review");assert.equal(count,1);
});
test("one concurrent claim only; disabled flag prevents queue or dispatch",async()=>{
 const h=harness();h.env.ORDER_CONFIRMATION_ENABLED="false";await assert.rejects(h.queue());await assert.rejects(dispatchOrderMail({env:h.env,send:async()=>assert.fail("unexpected send")}));h.env.ORDER_CONFIRMATION_ENABLED="true";await h.queue();let calls=0;
 const send=async()=>{calls++;await new Promise(r=>setTimeout(r,20));return {accepted:true,providerId:"one"};};
 const results=await Promise.all([dispatchOrderMail({env:h.env,nowMs:now,send}),dispatchOrderMail({env:h.env,nowMs:now,send})]);assert.deepEqual(results.map(r=>r.status).sort(),["accepted","empty"]);assert.equal(calls,1);
});
