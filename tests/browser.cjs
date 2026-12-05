// Real Chromium/WebGL smoke tests with isolated local storage. Never touch a player's save.
// npm ci && npx playwright install chromium && npm run test:browser
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {chromium}=require('playwright');
const server=require('./server.cjs')();
const configs=[
 [390,844,'light',true],[390,844,'dark',true],
 [844,390,'light',true],[844,390,'dark',true],
 [1280,800,'light',false],[1280,800,'dark',false],[768,1024,'light',true],[1024,768,'dark',true]
];
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const url='http://127.0.0.1:'+server.address().port+'/crossroads/';
 let passed=0;
 try{
  for(const [width,height,theme,mobile] of configs){
   const flags=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'];
   if(process.env.PLAYWRIGHT_SINGLE_PROCESS)flags.push('--single-process');
   const browser=await chromium.launch({headless:true,args:flags,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{})});
   try{
    const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile,colorScheme:theme});
    const page=await context.newPage(),errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    await page.goto(url,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>document.querySelector('#loadingScreen').hidden);
    await page.waitForFunction(()=>document.querySelector('#renderStatus').textContent.includes('WebGL 3D active'));
    await page.locator('#tutorialSkip').evaluate(n=>n.click());
    await page.locator('[data-panel="3"]').evaluate(n=>n.click());
    const gearCards=page.locator('#equipmentShop .catalog-item');
    assert.equal(await gearCards.count(),15);
    assert.equal(await page.locator('#equipmentShop svg[data-preview]').count(),15);
    assert.equal(await page.locator('#equipmentShop [data-equipped="true"]').count(),1);
    assert(await page.locator('#equipmentShop').evaluate(n=>n.scrollWidth<=n.clientWidth+1));
    assert.match(await page.locator('[data-item="tractor"]').textContent(),/Unlocks at Lv 20/);
    if(process.env.CATALOG_SCREENSHOTS&&width===390)await page.screenshot({path:'/tmp/catalog-gear-'+theme+'.png'});
    await page.locator('[data-gear="self"]').click();
    assert.equal(await page.locator('[data-gear="self"]').textContent(),'Equipped');
    await page.locator('[data-gear="push"]').click();
    assert.equal(await page.locator('[data-gear="self"]').textContent(),'Equip');
    await page.locator('[data-gear="self"]').click();
    await page.locator('#equipmentManageLabel').click();
    assert(await page.locator('[data-up="speed"]').isVisible());
    assert(await page.locator('#refuel').isVisible());
    await page.locator('#gearSell').click();
    assert.equal(await page.locator('[data-gear="self"]').textContent(),'$500');
    assert.equal(await page.locator('[data-gear="push"]').textContent(),'Equipped');
    await page.locator('[data-panel="2"]').evaluate(n=>n.click());
    assert.equal(await page.locator('#transport .catalog-item').count(),6);
    assert.equal(await page.locator('#transport svg[data-preview]').count(),6);
    assert(await page.locator('#transport').evaluate(n=>n.scrollWidth<=n.clientWidth+1));
    if(process.env.CATALOG_SCREENSHOTS&&width===390){await page.locator('#transport').evaluate(n=>n.scrollIntoView());await page.screenshot({path:'/tmp/catalog-transport-'+theme+'.png'})}
    await page.locator('[data-panel="4"]').evaluate(n=>n.click());
    await page.locator('#reportProblem').evaluate(n=>n.open=true);
    await page.locator('#reportNotes').fill('QA diagnostic');
    await page.locator('#previewReport').click();
    const report=await page.locator('#reportPreview').inputValue();
    const version=await page.locator('.brand p').textContent();assert(version.startsWith('V'));assert(report.includes('Version: '+version.split(' · ')[0].slice(1)));
    assert.match(report,new RegExp('Appearance: '+(theme==='dark'?'Dark':'Light')));
    assert.match(report,/QA diagnostic/);
    for(const mode of ['low','medium','high','auto']){await page.locator('#quality').selectOption(mode);await page.waitForTimeout(150)}
    await page.locator('#batterySaver').check();
    await page.locator('#performanceMonitor').check();
    assert.match(await page.locator('#performanceInfo').textContent(),/Target 30 FPS/);
    await page.locator('#saveRecovery').evaluate(n=>n.open=true);
    await page.locator('#saveNow').click();
    const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('crossroads-snapshot-v1')));
    assert.equal(saved.ui.batterySaver,true);
    assert.equal(saved.ui.performanceMonitor,true);
    await page.locator('#visitHQCompany').evaluate(n=>n.click());
    await page.locator('#garageDoor').click();
    await page.waitForFunction(()=>document.querySelector('#hqLocation').textContent==='Vehicle collection garage');
    assert.match(await page.locator('#garageCollection').textContent(),/Collection 2\/21/);
    await page.locator('#garageCollection').click();
    assert.equal(await page.locator('#garageList article').count(),21);
    assert.equal(await page.locator('#garageList article[data-owned="true"]').count(),2);
    assert(await page.locator('#garageOverlay').isVisible());
    if(process.env.GARAGE_SCREENSHOTS&&width===390)await page.screenshot({path:'/tmp/garage-list-'+theme+'.png'});
    await page.locator('#garageClose').click();
    if(process.env.GARAGE_SCREENSHOTS&&width===390)await page.screenshot({path:'/tmp/garage-interior-'+theme+'.png'});
    await page.keyboard.down('ArrowUp');await page.waitForTimeout(350);await page.keyboard.up('ArrowUp');
    await page.locator('#garageDoor').click();
    assert.match(await page.locator('#hqLocation').textContent(),/Grounds/);
    if(process.env.GARAGE_SCREENSHOTS&&width===1280)await page.screenshot({path:'/tmp/garage-exterior-'+theme+'.png'});
    await page.locator('#hqDoor').click();
    assert.match(await page.locator('#hqLocation').textContent(),/Interior/);
    await page.locator('#hqReturn').click();
    assert(await page.locator('#hqTravelBar').isHidden());
    assert.match(await page.locator('#renderStatus').textContent(),/WebGL 3D active/);
    assert.deepEqual(errors,[]);
    console.log('PASS',width+'x'+height,theme,'WebGL, graphics, diagnostics, save, illustrated shops, collection garage');passed++;
    if(width===390){
     {
      const fresh={speed:1,width:1,efficiency:1,durability:1,fuel:100,wear:0},base={size:'Small',w:400,h:260,time:110,tags:'drive walk hill pool trees garden fence',hill:true,seed:1,visits:0,revenue:0,acquired:'2026-11-01',fixedPrice:true};
      const fixture={schema:1,company:{money:50000,savedAt:Date.now(),jobs:100,xp:6000,workers:0,contracts:1,hq:0,welcomed:true,tutorial:{step:7},portfolio:[{...base,id:1,surname:'WaterTest',service:'water',pay:200},{...base,id:2,surname:'SnowTest',service:'snow',pay:120}]},equipment:{selected:'irrigation',owned:{push:{...fresh},irrigation:{...fresh},snow:{...fresh},plow:{...fresh}}},ui:{quality:'low'}};
      await page.addInitScript(f=>{localStorage.clear();localStorage.setItem('crossroads-snapshot-v1',JSON.stringify(f))},fixture);
      const sp=page,seasonErrors=[];sp.on('pageerror',e=>seasonErrors.push(e.message));sp.on('dialog',d=>d.accept());
      await sp.reload({waitUntil:'domcontentloaded'});await sp.waitForFunction(()=>document.querySelector('#loadingScreen').hidden&&document.querySelector('#renderStatus').textContent.includes('WebGL 3D active'));
      await sp.waitForFunction(()=>document.querySelector('#surfaceLegend').dataset.service==='water'&&document.querySelector('#touchMow').textContent==='WATER');
      assert(await sp.locator('#surfaceLegend').isVisible());assert.equal(await sp.locator('#surfaceDoneLabel').textContent(),'Watered');
      // Use real keyboard movement and work input; no production debug hooks.
      const clearSome=async()=>{await sp.keyboard.down('Space');await sp.keyboard.down('ArrowRight');try{await sp.waitForFunction(()=>parseInt(document.querySelector('#percent').textContent)>=3,{},{timeout:15000})}finally{await sp.keyboard.up('ArrowRight');await sp.keyboard.up('Space')}};
      await clearSome();assert.match(await sp.locator('#progressLabel').textContent(),/irrigated/);
      if(process.env.SURFACE_SCREENSHOTS)await sp.screenshot({path:'/tmp/irrigation-'+theme+'.png'});
      await sp.locator('[data-panel="0"]').evaluate(n=>n.click());await sp.locator('#jobOffers .offer').filter({hasText:'SnowTest'}).click();
      await sp.waitForFunction(()=>document.querySelector('#surfaceLegend').dataset.service==='snow'&&document.querySelector('#touchMow').textContent==='CLEAR');
      assert.match(await sp.locator('#jobDesc').textContent(),/Flat concrete/);assert.equal(await sp.locator('#surfaceDoneLabel').textContent(),'Cleared concrete');await clearSome();
      if(process.env.SURFACE_SCREENSHOTS)await sp.screenshot({path:'/tmp/snow-'+theme+'.png'});
      assert.match(await sp.locator('#renderStatus').textContent(),/WebGL 3D active/);assert.deepEqual(seasonErrors,[]);
      console.log('PASS',width+'x'+height,theme,'real irrigation and snow clearing');passed++;
     }
    }

   }finally{await browser.close()}
  }
  console.log('BROWSER:',passed,'passed');
 }finally{server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
