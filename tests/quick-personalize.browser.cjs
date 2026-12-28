/* Run with Playwright installed and optional CHROMIUM_PATH/CHROMIUM_ARGS.
   Every browser request is locally intercepted; no production Stripe call. */
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const root = path.join(__dirname, "..");
const health = {"ok":true,"key":true,"prices":true,"pricing":"per-style","server_time_ms":1798486170379,"mynsuLive":true,"catalog_capability":"mynsu-live-v1","initials_live":true,"couples_capability":"couples-v1","couples_active":true,"pricing_version":"2027-valentine-v7","manual_promo":true,"intro_active":true,"intro_ends_at":"2027-01-03T04:59:00.000Z","legacy_ends_at":"2027-01-04T05:00:00.000Z","flash_starts_at":"2026-12-28T17:40:00.000Z","flash_ends_at":"2027-01-03T04:59:00.000Z","sale_code":"FLASH50","necklace_percent":50,"keychain_percent":40,"premium_sterling_percent":35};
const fixture = "https://lirunelle.test";
(async()=>{
  const browser = await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH || undefined,args:JSON.parse(process.env.CHROMIUM_ARGS || "[]")});
  let checkoutRequests=0;
  try {
    for (const width of [320,390]) {
      const context=await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
      await context.route("**/*",async route=>{
        const u=new URL(route.request().url());
        if(u.hostname.endsWith(".workers.dev") && u.pathname==="/health") return route.fulfill({json:health,headers:{"access-control-allow-origin":"*"}});
        if(u.hostname!== "lirunelle.test"){if(u.pathname==="/checkout")checkoutRequests++;return route.abort();}
        const file=path.join(root,decodeURIComponent(u.pathname));
        if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.fulfill({status:404,body:"missing"});
        return route.fulfill({path:file});
      });
      const page=await context.newPage();
      const step=(k)=>page.locator('[data-step="'+k+'"]');
      const next=(k)=>page.locator('[data-step-continue="'+k+'"]');
      const pick=(key,value)=>page.locator('[data-choice="'+key+'"][data-value="'+value+'"]');
      const visible=async sel=>assert(await page.locator(sel).isVisible(),sel);
      const cart=async()=>page.evaluate(()=>JSON.parse(localStorage.getItem("lirunelle_cart_v1")));
      const clear=async()=>page.evaluate(()=>localStorage.clear());
      async function start(style,men=false){
        await page.goto(fixture+"/product-engraved"+(men?"-men":"")+".html?style="+style);
        await page.waitForFunction(()=>window.PRICING.saleVerified===true);
        await visible(".quick-personalize");
        assert(await page.locator("[data-quick-review]").isDisabled());
        assert.equal(await page.locator("[data-option=metal]").inputValue(),"");
        assert.equal(await page.locator("[data-option=chainStyle]").inputValue(),"");
        const bounds=await page.locator(".quick-personalize").boundingBox();
        assert(bounds.x>=0&&bounds.x+bounds.width<=width+1,JSON.stringify(bounds));
      }
      async function buy(expected){
        await visible("[data-buy-row]");
        await page.locator("[data-add-to-cart]").click();
        await page.waitForURL("**/cart.html");
        await page.waitForFunction(()=>window.PRICING.saleVerified===true);
        const c=await cart();assert.equal(c.lines.length,1);for(const [k,v] of Object.entries(expected))assert.equal(c.lines[0].options[k],v,k);
        await visible("[data-checkout-main]");
        assert(!(await page.locator("[data-checkout-main]").isDisabled()));
        await clear();
      }
      await start("name-necklace",width===320);
      assert.match(await page.locator("[data-quick-options]").innerText(),/Gold plated brass · 18 inches cable · Font 2 · No gift message/);
      assert.match(await page.locator("[data-quick-price]").innerText(),/\$53\.50/);
      await page.locator("#engrave").fill("Avery");
      await page.locator("[data-quick-review]").click();
      assert.match(await page.locator("[data-choice-summary]").innerText(),/Avery/);
      assert.equal(await page.locator("[data-option=font]").inputValue(),"font-2");
      assert.match(await page.locator("[data-bar-price]").innerText(),/\$53\.50/);
      await buy({style:"name-necklace",name:"Avery",metal:"gold-plated",font:"font-2",chainStyle:"cable",chainLength:"18"});
      await start("name-necklace");
      await page.locator("#engrave").fill("Avery");
      await page.locator("[data-quick-review]").click();
      await page.locator('[data-change-step="metal"]').click();
      await pick("metal","sterling-silver").click();
      assert(await step("metal").isVisible());
      await next("metal").click();
      await page.locator('[data-change-step="font"]').click();await pick("font","font-11").click();await next("font").click();
      await page.locator('[data-change-step="chainLength"]').click();await pick("chainLength","20").click();await next("chainLength").click();
      await page.locator('[data-change-step="giftMessage"]').click();await page.locator("#gift-message").fill("With love");await next("giftMessage").click();
      assert.match(await page.locator("[data-bar-price]").innerText(),/\$63\.50/);
      await buy({style:"name-necklace",name:"Avery",metal:"sterling-silver",font:"font-11",chainLength:"20",chainStyle:"cable",giftMessage:"With love"});
      await start("hebrew-name",width===390);
      await page.locator("#engrave-hebrew").fill("אבגדהוזחטיכ");
      assert(await page.locator("[data-quick-review]").isDisabled());
      await page.locator("#engrave-hebrew").fill("דניאל אברהם");
      assert.equal(await page.locator("#engrave-hebrew").inputValue(),"דניאל אברהם");
      await page.locator("[data-quick-review]").click();
      assert.match(await page.locator("[data-choice-summary]").innerText(),/דניאל אברהם/);
      assert.match(await page.locator("[data-bar-price]").innerText(),/\$54\.50/);
      await buy({style:"hebrew-name",name:"דניאל אברהם",hebrewReviewed:"hebrew-v1",metal:"gold-plated",font:"font-1",chainLength:"18",chainStyle:"cable"});
      await start("name-necklace");
      await page.locator("#engrave").fill("Avery");await next("name").click();assert(await step("font").isVisible());
      await pick("font","font-2").click();await next("font").click();
      await pick("metal","gold-plated").click();await next("metal").click();
      await pick("chainStyle","figaro").click();await next("chainStyle").click();
      await pick("chainLength","16").click();await next("chainLength").click();await next("giftMessage").click();
      await page.locator('[data-change-step="name"]').click();
      assert(!(await page.locator(".quick-personalize").isVisible()));
      assert.equal(await page.locator("[data-option=chainStyle]").inputValue(),"figaro");
      await next("name").click();
      await buy({style:"name-necklace",name:"Avery",chainStyle:"figaro",chainLength:"16"});
      await page.goto(fixture+"/product-engraved.html?style=heart");assert.equal(await page.locator(".quick-personalize").count(),0);
      await context.close();
      console.log("PASS "+width+"px: actual product entry, default Muse, edited Muse, exact Ivrit, full premium-chain path, cart values and authorized checkout display, no shortcut on Heart");
    }
    assert.equal(checkoutRequests,0);
    console.log("PASS zero checkout requests; no real network/payment.");
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
