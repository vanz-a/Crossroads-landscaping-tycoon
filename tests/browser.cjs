// Real Chromium/WebGL smoke tests with isolated local storage. Never touch a player's save.
// npm ci && npx playwright install chromium && npm run test:browser
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {chromium}=require('playwright');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'));
const three=fs.readFileSync(path.join(path.dirname(require.resolve('three')),'three.min.js'));
const server=http.createServer((req,res)=>{res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(html)});
const configs=[
 [390,844,'light',true],[390,844,'dark',true],
 [844,390,'light',true],[844,390,'dark',true],
 [1280,800,'light',false],[1280,800,'dark',false]
];
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const url='http://127.0.0.1:'+server.address().port+'/';
 let passed=0;
 try{
  for(const [width,height,theme,mobile] of configs){
   const flags=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'];
   if(process.env.PLAYWRIGHT_SINGLE_PROCESS)flags.push('--single-process');
   const browser=await chromium.launch({headless:true,args:flags,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{})});
   try{
    const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile,colorScheme:theme});
    await context.route('https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.min.js',r=>r.fulfill({contentType:'application/javascript',body:three}));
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
    assert.deepEqual(errors,[]);
    console.log('PASS',width+'x'+height,theme,'WebGL, graphics, diagnostics, save');passed++;
   }finally{await browser.close()}
  }
  console.log('BROWSER:',passed,'passed');
 }finally{server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
