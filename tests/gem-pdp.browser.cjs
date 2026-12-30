/* Playwright fixture only: no real checkout, Stripe or supplier requests.
   Run: CHROMIUM_PATH=/path/to/chromium node tests/gem-pdp.browser.cjs */
const {chromium}=require("playwright"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const root=path.join(__dirname,".."),origin="https://lirunelle.test",products=[["devotion-heart","mynsu-truelove",99],["amity-heart","mynsu-endear",94],["luna-crescent","mynsu-lullaby",114]];
let sandbox={window:{}};vm.runInNewContext(fs.readFileSync(path.join(root,"assets/pricing-config.js"),"utf8"),sandbox);
const P=sandbox.window.PRICING,co=P.checkout,start=Date.parse(co.flashStartsAt),end=Date.parse(co.flashEndsAt);
const active={ok:true,key:true,server_time_ms:start+1000,mynsuLive:true,catalog_capability:P.mynsu.capability,initials_live:true,couples_capability:co.couplesCapability,couples_active:start+1000>=Date.parse(co.couplesStartsAt),pricing_version:co.pricingVersion,manual_promo:true,intro_active:true,intro_ends_at:new Date(end).toISOString(),legacy_ends_at:co.introEndsAt,flash_starts_at:new Date(start).toISOString(),flash_ends_at:new Date(end).toISOString(),sale_code:"FLASH50",necklace_percent:50,keychain_percent:40,premium_sterling_percent:35};
const expired={...active,server_time_ms:end+1000,intro_active:false,intro_ends_at:null,sale_code:"",necklace_percent:0,keychain_percent:0,premium_sterling_percent:0,couples_active:end+1000>=Date.parse(co.couplesStartsAt)};
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:JSON.parse(process.env.CHROMIUM_ARGS||"[]")});
 let checkout=0;
 try{
 for(const width of [320,390]){
 const context=await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 let mode=active;
 await context.route("**/*",async route=>{
 const u=new URL(route.request().url());
 if(u.pathname==="/checkout"){checkout++;return route.abort();}
 if(u.hostname.endsWith(".workers.dev")&&u.pathname==="/health")return route.fulfill({json:mode,headers:{"access-control-allow-origin":"*"}});
 if(u.origin!==origin)return route.abort();
 const file=path.join(root,decodeURIComponent(u.pathname));if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.fulfill({status:404,body:"missing"});return route.fulfill({path:file});
 });
 const page=await context.newPage();
 for(const phase of [active,expired]){
 mode=phase;
 for(const [slug,style,price] of products){
 assert.equal(P.fromPrice(style),price);
 assert.equal(P.discountPercent(style,phase.sale_code),0);
 await page.goto(origin+"/"+slug+".html");
 await page.waitForFunction(()=>window.PRICING.saleVerified===true);
 assert.equal(await page.locator("link[rel=canonical]").getAttribute("href"),"https://lirunelle.com/"+slug+".html");
 const schema=JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
 assert.equal(schema.offers.price,price.toFixed(2));assert.equal(schema.offers.availability,undefined);
 assert.equal(await page.locator("[data-gem-display-price]").innerText(),"$"+price);
 assert(await page.locator(".gem-photo img").evaluate(img=>img.complete&&img.naturalWidth===1000));
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 const button=page.locator("[data-add-to-cart]");assert(!(await button.isDisabled()));
 await button.click();await page.waitForURL("**/cart.html");await page.waitForFunction(()=>window.PRICING.saleVerified===true);
 const c=await page.evaluate(()=>JSON.parse(localStorage.getItem("lirunelle_cart_v1")));
 assert.equal(c.lines.length,1);assert.equal(c.lines[0].qty,1);
 const o=c.lines[0].options;assert.equal(o.style,style);assert.equal(o.metal,"sterling-silver");assert.equal(o.name,"");assert.equal(o.carat,"");
 assert(!(await page.locator("[data-checkout-main]").isDisabled()));
 assert.match(await page.locator("main").innerText(),new RegExp("\\$"+price+"\\.00"));
 await page.evaluate(()=>localStorage.clear());
 }
 }
 mode={...active,pricing_version:"mismatch"};
 await page.goto(origin+"/devotion-heart.html");await page.waitForFunction(()=>window.PRICING.saleHealthFailed===true);
 assert(await page.locator("[data-add-to-cart]").isDisabled());
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem("lirunelle_cart_v1"))?.lines?.length||0),0);
 await context.close();
 }
 assert.equal(checkout,0);
 console.log("PASS: three fixed gem PDPs, 320/390, before and after offer expiry, exact cart and healthy checkout button; mismatched health disables Add; zero checkout requests.");
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
