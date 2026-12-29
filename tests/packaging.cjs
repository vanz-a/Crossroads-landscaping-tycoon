const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const manifest=JSON.parse(read('manifest.webmanifest')),config=JSON.parse(read('capacitor.config.json'));
let tests=0;
function pass(n){tests++;console.log('PASS',n)}
assert.equal(manifest.display,'standalone');assert.equal(manifest.short_name,'Cloverwick LT');assert.equal(manifest.orientation,'any');assert.equal(manifest.scope,'./');pass('Install manifest and subdirectory scope');
for(const item of manifest.icons){const b=fs.readFileSync(path.join(root,item.src)),s=item.sizes.split('x').map(Number);assert.equal(b.readUInt32BE(16),s[0]);assert.equal(b.readUInt32BE(20),s[1])}pass('PNG install icons match manifest');
const checkIcon=(f,size,opaque=false)=>{const b=fs.readFileSync(path.join(root,f));assert.equal(b.subarray(0,8).toString('hex'),'89504e470d0a1a0a');assert.equal(b.readUInt32BE(16),size,f);assert.equal(b.readUInt32BE(20),size,f);if(opaque)assert.equal(b[25],2,f+' must be opaque RGB');return b};
checkIcon('assets/apple-touch-icon.png',180,true);const storeIcon=checkIcon('store/app-icon-1024.png',1024,true);assert(storeIcon.equals(checkIcon('ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png',1024,true)));
for(const [density,launcher,foreground] of [['mdpi',48,108],['hdpi',72,162],['xhdpi',96,216],['xxhdpi',144,324],['xxxhdpi',192,432]]){const base='android/app/src/main/res/mipmap-'+density+'/';checkIcon(base+'ic_launcher.png',launcher);checkIcon(base+'ic_launcher_round.png',launcher);checkIcon(base+'ic_launcher_foreground.png',foreground)}
pass('iPhone, Android and App Store icon assets have the expected dimensions');

assert.equal(config.appName,'Cloverwick LT');assert.match(read('ios/App/App/Info.plist'),/<key>CFBundleDisplayName<\/key>\s*<string>Cloverwick LT<\/string>/);
assert.match(read('android/app/src/main/res/values/strings.xml'),/name="app_name">Cloverwick LT</);
assert.equal(config.webDir,'www');assert(!config.server.url);assert.equal(config.appId,'com.vanza.crossroadslandscaping');pass('Native config uses local bundle and stable app ID');
assert.match(read('android/app/build.gradle'),/versionName "2.0.0-rc.1"/);assert.match(read('ios/App/App.xcodeproj/project.pbxproj'),/MARKETING_VERSION = 2.0.0;/);assert.match(read('ios/App/App/PrivacyInfo.xcprivacy'),/C617.1/);pass('Native versions and privacy configuration');
const source=read('index.html');assert.equal(read('ad-test.html'),source);pass('Direct online QA entry matches current game source');assert(!source.includes('cdn.jsdelivr.net'));assert(fs.readFileSync('assets/three-0.160.1.min.js').equals(fs.readFileSync(require.resolve('three').replace('three.cjs','three.min.js'))));pass('Pinned local rendering library byte-identical');
const gameVersion=source.match(/const GAME_VERSION='([^']+)'/)[1],cacheVersion=read('sw.js').match(/const CACHE_VERSION = '([^']+)'/)[1];assert.equal(cacheVersion,gameVersion,'Service-worker cache must match game version');const brandLabel='V'+gameVersion+' · VANZ-A';assert(source.includes(brandLabel));
let revision=1;
const server=require('./server.cjs')((file,body)=>{
 if(revision===2&&file==='sw.js')return Buffer.from(body.toString().replace("CACHE_VERSION = '"+cacheVersion+"'","CACHE_VERSION = '"+cacheVersion+"-test-update'"));
 if(revision===2&&file==='index.html')return Buffer.from(body.toString().replace(brandLabel,'Test update ready'));
 return body;
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url='http://127.0.0.1:'+server.address().port+'/crossroads/';
 const args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'];if(process.env.PLAYWRIGHT_SINGLE_PROCESS)args.push('--single-process');
 const b=await chromium.launch({args,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{})});
 try{
 const c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,acceptDownloads:true}),p=await c.newPage(),errors=[],external=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(url)&&!r.url().startsWith('blob:'))external.push(r.url())});
 const ready=async()=>{await p.waitForFunction(()=>document.querySelector('#loadingScreen').hidden);await p.waitForFunction(()=>document.querySelector('#renderStatus').textContent.includes('WebGL 3D active'))};
 await p.goto(url);await ready();await p.waitForFunction(()=>navigator.serviceWorker.controller);
 await p.locator('#tutorialSkip').evaluate(n=>n.click());await p.locator('[data-panel="4"]').evaluate(n=>n.click());
 await p.locator('#appDistribution').evaluate(n=>n.open=true);await p.waitForFunction(()=>document.querySelector('#appStatus').textContent.includes('Ready for offline play'));
 const cached=await p.evaluate(async version=>{await navigator.serviceWorker.ready;return (await (await caches.open('crossroads-shell-'+version+'-streets-save1')).keys()).map(x=>x.url)},cacheVersion);assert(cached.some(x=>x.endsWith('three-0.160.1.min.js')));assert(cached.some(x=>x.endsWith('vanz-a-logo.webp')));pass('Real service worker precaches offline game and 3D renderer');
 for(const path of ['manifest.webmanifest','crossroads-vanza.webmanifest','apple-touch-icon.png','cloverwick-lt-v1.webmanifest',...manifest.icons.map(i=>i.src),'assets/icon-192.png','assets/icon-512.png','assets/icon-maskable-512.png','assets/apple-touch-icon.png'])assert(cached.some(x=>x.endsWith('/'+path)),path+' is missing from offline shell');
 const appleHref=await p.locator('link[rel="apple-touch-icon"]').getAttribute('href');assert.equal(appleHref,'./assets/cloverwick-lt-v1-180.png');const iconInfo=await p.evaluate(async()=>{const img=new Image();img.src=document.querySelector('link[rel="apple-touch-icon"]').href;await img.decode();return [img.naturalWidth,img.naturalHeight]});assert.deepEqual(iconInfo,[180,180]);pass('Distinct iPhone icon path resolves and all install assets are cached');

 await p.locator('#saveRecovery').evaluate(n=>n.open=true);await p.locator('#saveNow').evaluate(n=>n.click());
 let save=await p.evaluate(()=>JSON.parse(localStorage.getItem('crossroads-snapshot-v1')));assert(save.company);
 await c.setOffline(true);await p.reload({waitUntil:'domcontentloaded'});await p.locator('#studioSplash img').evaluate(n=>n.decode());assert(await p.locator('#studioSplash img').evaluate(n=>n.naturalWidth===900));await ready();pass('Approved developer brand artwork loads fully offline');
 const offlineIcon=await p.evaluate(async()=>{const img=new Image();img.src=document.querySelector('link[rel=apple-touch-icon]').href;await img.decode();const m=await (await fetch(document.querySelector('link[rel=manifest]').href)).json();return [img.naturalWidth,m.icons[0].src]});assert.deepEqual(offlineIcon,[180,'assets/cloverwick-lt-v1-180.png']);pass('New iPhone artwork and manifest resolve while offline');
 let offlineSave=await p.evaluate(()=>JSON.parse(localStorage.getItem('crossroads-snapshot-v1')));assert.equal(offlineSave.company.money,save.company.money);pass('Offline reload retains progress and WebGL');
 const visuals=await p.evaluate(async()=>{
   const srcs=['cloverwick-tools.webp','cloverwick-park.webp','cloverwick-portrait.webp'];
   const icons=await Promise.all(srcs.map(async name=>{const i=new Image();i.src='./assets/'+name;await i.decode();return i.naturalWidth>0}));
   const get=id=>document.getElementById(id);
   const sheet=getComputedStyle(document.querySelector('.nav-icon')).backgroundImage;
   const checklist=await fetch('./iphone-test.html');
   return [icons.every(Boolean),sheet.includes('cloverwick-tools.webp'),get('hudPercent').textContent===get('percent').textContent,
     get('hudTimer').textContent===get('timer').textContent,get('hudPay').textContent===get('payout').textContent,
     get('bannerAd').hidden,checklist.ok && (await checklist.text()).includes('iPhone playtest')];
 });
 assert(visuals.every(Boolean),JSON.stringify(visuals));pass('RC1 offline title art, menu icons, live job details and playtest checklist');
 await p.locator('[data-panel="4"]').evaluate(n=>n.click());await p.locator('#saveRecovery').evaluate(n=>n.open=true);
 let download=p.waitForEvent('download');await p.locator('#exportSave').evaluate(n=>n.click());let d=await download;assert(d.suggestedFilename().endsWith('.json'));assert.equal(JSON.parse(fs.readFileSync(await d.path(),'utf8')).company.money,save.company.money);pass('Real offline save export');
 await c.setOffline(false);revision=2;
 await p.locator('#appDistribution').evaluate(n=>n.open=true);await p.locator('#checkAppUpdate').evaluate(n=>n.click());await p.waitForFunction(()=>!document.querySelector('#applyAppUpdate').hidden);
 assert.equal(await p.locator('.brand p').textContent(),brandLabel);
 await p.waitForTimeout(500);assert.equal(await p.locator('.brand p').textContent(),brandLabel);pass('Update waits without interrupting gameplay');
 // Simulate denied storage on the live page, then restore it and retry.
 await p.evaluate(()=>{window.originalSet=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw Error('QA denied')}});
 await p.locator('#applyAppUpdate').evaluate(n=>n.click());assert.match(await p.locator('#appStatus').textContent(),/postponed/);
 await p.evaluate(()=>{Storage.prototype.setItem=window.originalSet});pass('Failed save blocks applying update');
 await p.locator('#applyAppUpdate').evaluate(n=>n.click());await p.waitForFunction(()=>document.querySelector('.brand p').textContent.includes('Test update ready'));await ready();
 assert.equal((await p.evaluate(()=>JSON.parse(localStorage.getItem('crossroads-snapshot-v1')))).company.money,save.company.money);pass('Explicit safe update reloads and preserves save');
 await c.setOffline(true);await p.reload();await ready();assert.match(await p.locator('.brand p').textContent(),/Test update ready/);pass('Updated game is also playable offline');
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);pass('No runtime errors or third-party network requests');
 // Verify a separate QA company survives actual reload after a real gameplay change.
 await c.setOffline(false);const q=await c.newPage();
 // Keep both navigations at one instant. Offline pay uses Date.now(), while
 // employees can cut a seed-bearing tile as soon as gameplay resumes.
 // Leave splash timers and the regular game running normally.
 await q.addInitScript(now=>{Date.now=()=>now;window.requestAnimationFrame=()=>1},Date.now());
 const qaReady=()=>q.waitForFunction(()=>document.querySelector('#loadingScreen').hidden,null,{polling:50});
 const qaCompany=()=>q.evaluate(()=>JSON.parse(localStorage.getItem('crossroads-adtest-snapshot-v1')).company);
 await q.goto(url+'?adTest=1');await qaReady();
 await q.locator('#tutorialSkip').evaluate(n=>n.click());await q.locator('[data-panel="2"]').evaluate(n=>n.click());await q.locator('#hire').evaluate(n=>n.click());
 const actual=await qaCompany();assert.equal(actual.ads.qa,true);assert.equal(actual.workers,1);
 assert.equal(actual.crew.length,1);assert.equal(actual.crew[0].job,actual.activeJob.contractId);
 await q.reload();await qaReady();
 assert.match(await q.locator('#companyStats').textContent(),/Workers 1\b/);
 assert.equal(await q.locator('#seedCount').textContent(),String(actual.cosmetics.seeds));
 // Force a write from the restored in-memory company, then compare every field.
 await q.locator('#saveNow').evaluate(n=>n.click());
 assert.equal(await q.locator('#saveWarning').evaluate(n=>n.hidden),true);
 assert.deepEqual(await qaCompany(),actual,'QA company changed on zero-time reload');
 const prior=await q.evaluate(()=>JSON.parse(localStorage.getItem('crossroads-snapshot-v1')));assert.equal(prior.company.money,save.company.money);await q.close();pass('QA company keeps progress on real reload and regular company stays isolated');
 // Exercise native branch with a simulated bridge (actual OS shares still require device testing).
 const n=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});await n.addInitScript(()=>{window.nativeCalls=[];window.Capacitor={isNativePlatform:()=>true,Plugins:{Filesystem:{writeFile:async o=>{nativeCalls.push(o);return {uri:'file:///cache/'+o.path}}},Share:{share:async o=>{nativeCalls.push(o);return {activityType:'test'}}}}}});
 const np=await n.newPage();await np.goto(url);await np.waitForFunction(()=>document.querySelector('#loadingScreen').hidden);
 assert.match(await np.locator('#appStatus').textContent(),/Installed native app/);assert(await np.locator('#checkAppUpdate').evaluate(n=>n.hidden));assert.equal(await np.locator('#appDistribution a').getAttribute('target'),'_self');pass('Native mode uses bundled assets and does not register a service worker');
 await np.locator('#exportSave').evaluate(n=>n.click());await np.waitForFunction(()=>window.nativeCalls.length===2);
 const calls=await np.evaluate(()=>window.nativeCalls);assert.equal(calls[0].directory,'CACHE');assert.equal(JSON.parse(calls[0].data).schema,1);assert.deepEqual(calls[1].files,['file:///cache/'+calls[0].path]);pass('Native save export routes data to private cache and system share bridge');
 require('node:child_process').execFileSync(process.execPath,[path.join(__dirname,'install-icon.cjs')],{stdio:'inherit'});
 console.log('PACKAGING:',tests,'passed');
 }finally{await b.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
