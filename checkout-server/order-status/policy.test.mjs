import assert from "node:assert/strict";
import {publicStage,verifiedPayment,trackingLink} from "./policy.mjs";
for(const [args,stage] of [
[["paid",2,0,0,0,0],"payment_confirmed"],[["paid",2,1,0,0,0],"partially_sent_to_workshop"],[["paid",2,2,0,0,0],"sent_to_workshop"],
[["paid",2,2,1,0,0],"partially_in_production"],[["paid",2,2,2,0,0],"in_production"],[["paid",2,2,2,1,0],"partially_shipped"],
[["paid",2,2,2,2,1],"shipped"],[["paid",2,2,2,2,2],"delivered"],[["hold",2,2,2,0,0],"hold"],[["refunded",2,2,2,2,2],"refunded"],
[["unpaid",2,0,0,0,0],"unconfirmed"]])assert.equal(publicStage(...args),stage);
assert.throws(()=>publicStage("paid",2,1,1,2,0),/invalid_coverage/);
assert.throws(()=>publicStage("paid",2,2,2,0,1),/invalid_coverage/);
const expected={sessionId:"mock-session",amountCents:9700,livemode:false};
const paid={id:"mock-session",mode:"payment",status:"complete",payment_status:"paid",currency:"usd",amount_total:9700,livemode:false};
assert(verifiedPayment(paid,expected));for(const changes of [{payment_status:"unpaid"},{status:"open"},{id:"another-session"},{amount_total:1},{livemode:true},{currency:"eur"}])assert(!verifiedPayment({...paid,...changes},expected));
assert.match(trackingLink("usps","MOCK12345678"),/^https:\/\/tools\.usps\.com\//);assert.equal(trackingLink("evil","MOCK12345678"),null);assert.equal(trackingLink("toString","MOCK12345678"),null);assert.equal(trackingLink("ups","<script>"),null);
console.log("PASS actual evidence-only stage/partial shipment rules, payment gating, and carrier link allowlist. No network or live records.");
