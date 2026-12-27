
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import {sanitizeAttribution} from "../assets/attribution-rules.js";
const src=fs.readFileSync(new URL("../assets/checkout-attribution.js",import.meta.url),"utf8").replace(/^import[^\n]+\n/,"");
function scenario({gpc=false,existing={}}={}){
 const memory=new Map(Object.entries(existing)), buttons=[],els=[];
 const document={readyState:"complete",body:{appendChild(node){els.push(node);}},createElement(tag){return {tag,style:{},setAttribute(){},appendChild(node){if(node.tag==="button")buttons.push(node);},addEventListener(type,handler){this.click=handler;},remove(){}};},querySelector(){return null;}};
 const storage={getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
 const ctx={document,window:{},location:{search:"?utm_source=instagram&utm_medium=organic_social&utm_campaign=valentines&utm_content=not-allowed"},navigator:{globalPrivacyControl:gpc},sessionStorage:storage,localStorage:{getItem:()=>'<cart>'},URLSearchParams,Date,JSON,sanitizeAttribution};
 vm.createContext(ctx); vm.runInContext(src,ctx);
 return {memory,buttons,api:ctx.window.LirunelleAttribution};
}
test("no campaign storage until explicit consent, reject and GPC block metadata",()=>{
 let fresh=scenario();assert.equal(fresh.api.checkoutAttribution(),null);assert.equal(fresh.memory.size,0);assert.equal(fresh.buttons.length,2);
 fresh.buttons[0].click();assert.deepEqual(JSON.parse(JSON.stringify(fresh.api.checkoutAttribution())),{source:"instagram",medium:"organic_social",campaign:"valentines"});
 let declined=scenario();declined.buttons[1].click();assert.equal(declined.api.checkoutAttribution(),null);assert.equal(declined.memory.has("lirunelle_campaign_v1"),false);
 let blocked=scenario({gpc:true,existing:Object.fromEntries(fresh.memory)});assert.equal(blocked.buttons.length,0);assert.equal(blocked.api.checkoutAttribution(),null);
 fresh.api.rememberReceipt("cs_test_mock123456789", "a".repeat(64));assert.equal(JSON.parse(fresh.memory.get("lirunelle_pending_receipt_v1")).cartSnapshot,"<cart>");
});
