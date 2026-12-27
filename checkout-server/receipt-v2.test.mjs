import test from "node:test";
import assert from "node:assert/strict";
import worker from "./worker.js";
import {sanitizeAttribution} from "../assets/attribution-rules.js";
const env={STRIPE_KEY:"mock", RECEIPT_STATUS_SECRET:"mock-test-secret-not-real-32-chars!", RECEIPT_LIMITER:{limit:async()=>({success:true})}};
const sid="cs_test_example1234567890";
const origin="https://lirunelle.com";
const req=(p,b)=>new Request("https://worker.test"+p,{method:"POST",headers:{Origin:origin,"Content-Type":"application/json"},body:JSON.stringify(b)});
let sent,reads=0,paid=false,badTotal=false;
const orig=globalThis.fetch;
test("proof is checked before Stripe lookup, paid result has no personal info, tags sanitized and pricing stays current",async()=>{
 try {
  globalThis.fetch=async(url,opt)=>{
   if (String(url).endsWith("/checkout/sessions") && opt.method==="POST") {
    sent=new URLSearchParams(opt.body);return Response.json({id:sid,url:"https://checkout.stripe.com/c/pay/mock",currency:"usd",amount_total:Number(sent.get("metadata[quoted_amount_cents]"))});
   }
   if (String(url).endsWith("/"+sid)) {
    reads++;return Response.json({id:sid,created:Math.floor(Date.now()/1000),mode:"payment",status:paid?"complete":"open",payment_status:paid?"paid":"unpaid",currency:"usd",amount_total:badTotal?10:Number(sent.get("metadata[quoted_amount_cents]")),metadata:{receipt_v:sent.get("metadata[receipt_v]"),quoted_amount_cents:sent.get("metadata[quoted_amount_cents]")},customer_details:{email:"private@example.test"}});
   }
   throw Error("unexpected Stripe call");
  };
  // The initials launch price is invariant throughout the flash and after.
  const payload={lines:[{qty:1,style:"two-initial-disc",metal:"sterling-silver",chainStyle:"cable",chainLength:"24",font:"font-7",firstInitial:"A",secondInitial:"J"}],code:"",pricing_version:"2027-flash-v5",expected_amount_cents:5300,attribution:{source:"instagram",medium:"organic_social",campaign:"valentines",content:"evil@example.test",secret:"private"}};
  const response=await worker.fetch(req("/checkout",payload),env); let result=await response.json();
  assert.equal(response.status,200,JSON.stringify(result));assert.equal(result.amount_cents,5300);assert.match(result.receipt_proof,/^[a-f0-9]{64}$/);
  assert.equal(sent.get("metadata[marketing_campaign]"),"valentines");assert.equal(sent.get("metadata[marketing_content]"),null);
  assert.equal(sent.get("payment_intent_data[metadata][marketing_medium]"),"organic_social");
  assert.equal(sent.get("metadata[receipt_v]"),"2");
  assert.deepEqual(sanitizeAttribution(payload.attribution),{source:"instagram",medium:"organic_social",campaign:"valentines"});
  let check=async(body,e=env)=>(await worker.fetch(req("/purchase-status",body),e)).json();
  assert.deepEqual(await check({session_id:sid,proof:"a".repeat(64)}),{status:"invalid"});assert.equal(reads,0);
  assert.deepEqual(await check({session_id:sid,proof:result.receipt_proof},{STRIPE_KEY:"mock"}),{status:"unavailable"});assert.equal(reads,0);
  assert.deepEqual(await check({session_id:sid,proof:result.receipt_proof},{...env,RECEIPT_LIMITER:{limit:async()=>({success:false})}}),{status:"rate_limited"});assert.equal(reads,0);
  assert.deepEqual(await check({session_id:sid,proof:result.receipt_proof}),{status:"pending"});
  paid=true;badTotal=true;assert.deepEqual(await check({session_id:sid,proof:result.receipt_proof}),{status:"pending"});
  badTotal=false;assert.deepEqual(await check({session_id:sid,proof:result.receipt_proof}),{status:"paid",amount_cents:5300,currency:"USD"});
  const old=await worker.fetch(req("/checkout",{...payload,attribution:null}),{STRIPE_KEY:"mock"});const oldBody=await old.json();assert.equal(old.status,200);assert.equal(oldBody.receipt_proof,undefined);assert.equal(sent.get("metadata[receipt_v]"),null);
 }finally{globalThis.fetch=orig;}
});
