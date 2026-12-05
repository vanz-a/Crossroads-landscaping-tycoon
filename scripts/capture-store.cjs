const {chromium}=require('playwright'),server=require('../tests/server.cjs')(),fs=require('node:fs');
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const b=await chromium.launch({args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',...(process.env.PLAYWRIGHT_SINGLE_PROCESS?['--single-process']:[])],...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{})});try{
const url='http://127.0.0.1:'+server.address().port+'/crossroads/';
const c=await b.newContext({viewport:{width:430,height:932},deviceScaleFactor:3,isMobile:true,hasTouch:true,colorScheme:'light'}),p=await c.newPage();
await p.goto(url);await p.waitForFunction(()=>document.querySelector('#loadingScreen').hidden);await p.waitForFunction(()=>document.querySelector('#renderStatus').textContent.includes('WebGL 3D active'));
await p.locator('#tutorialSkip').evaluate(n=>n.click());await p.waitForTimeout(500);
await p.screenshot({path:'store/gameplay-phone.jpg',type:'jpeg',quality:83});
await p.locator('[data-panel="2"]').evaluate(n=>n.click());await p.waitForTimeout(300);await p.screenshot({path:'store/company-phone.jpg',type:'jpeg',quality:83});
await p.emulateMedia({colorScheme:'dark'});await p.locator('[data-panel="4"]').evaluate(n=>n.click());await p.locator('#appDistribution').evaluate(n=>{n.open=true;n.scrollIntoView()});await p.waitForTimeout(300);await p.screenshot({path:'store/settings-dark-phone.jpg',type:'jpeg',quality:83});
}finally{await b.close();server.close()}})().catch(e=>{console.error(e);server.close();process.exitCode=1})
