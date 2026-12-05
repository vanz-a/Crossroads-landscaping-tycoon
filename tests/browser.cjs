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
    console.log('PASS',width+'x'+height,theme,'WebGL, graphics, diagnostics, save, collection garage');passed++;
   }finally{await browser.close()}
  }
  console.log('BROWSER:',passed,'passed');
 }finally{server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
