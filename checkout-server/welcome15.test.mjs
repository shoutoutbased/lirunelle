import test from "node:test";
import assert from "node:assert/strict";
import {candidate,reserveWelcome} from "./welcome15.mjs";
const policy={enabled:true,percent:15,contributionFloorCents:2000,adReserveCents:1000};
const q={lines:[{style:"name-necklace",regularUnitCents:10700,qty:1,welcomeEligible:true}],existingQuote:{amountCents:10700,code:""},costs:{verified:true,landedCents:3500,feeReserveCents:350},quoteId:"mock-quote",expiresAtMs:100};
test("all discount decisions are authoritative and never stack",()=>{
 assert.equal(candidate(q).reason,"paused");
 assert.equal(candidate(q,policy).amountCents,9095);
 assert.equal(candidate({...q,existingQuote:{amountCents:5350,code:"FLASH50"}},policy).amountCents,5350);
 assert.equal(candidate({...q,existingQuote:{amountCents:8025,code:"GIFT25"}},policy).amountCents,8025);
 for(const [n,code,price] of [[2,"MULTI15",18190],[3,"MULTI20",25680]])assert.equal(candidate({...q,lines:[{...q.lines[0],qty:n}],existingQuote:{amountCents:price,code}},policy).offer,code);
 const initials={style:"two-initial-disc",regularUnitCents:4300,qty:1,welcomeEligible:true};
 assert.equal(candidate({...q,lines:[initials],existingQuote:{amountCents:4300,code:""}},policy).reason,"excluded");
 assert.equal(candidate({...q,lines:[...q.lines,initials],existingQuote:{amountCents:15000,code:""}},policy).amountCents,13395);
 assert.equal(candidate({...q,costs:{...q.costs,verified:false}},policy).reason,"margin_unverified");
 assert.equal(candidate({...q,costs:{...q.costs,landedCents:6500}},policy).reason,"margin_floor");
});
test("only verified unique first-order reservation can claim better offer",async()=>{
 let reserved=false;
 const base={quote:q,policy,verifiedCode:"mock-code",now:1,identity:{verifyIssuedCode:async()=>({verified:true,memberKey:"opaque"})},ledger:{reserveFirstOrder:async()=>{if(reserved)return{granted:false};reserved=true;return{granted:true,token:"signed-fixture"};}}};
 assert.equal((await reserveWelcome({...base,identity:{verifyIssuedCode:async()=>({verified:false})}})).eligible,false);
 assert.equal((await reserveWelcome({...base,now:101})).eligible,false);
 assert.equal((await reserveWelcome({...base,ledger:{reserveFirstOrder:async()=>{throw Error("outage")}}})).amountCents,10700);
 const results=await Promise.all([reserveWelcome(base),reserveWelcome(base)]);
 assert.equal(results.filter(x=>x.eligible).length,1);
 assert.equal(results.filter(x=>x.eligible)[0].amountCents,9095);
});
