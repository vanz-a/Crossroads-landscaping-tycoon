// Reproduce an existing iPhone web install using a query-insensitive cached shell.
// Chromium verifies the HTTP and service worker paths. iOS controls the final preview.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f));
const server=require('./server.cjs')();
const touch='assets/cloverwick-lt-v1-180.png',manifestFile='cloverwick-lt-v1.webmanifest';
const manifest=JSON.parse(read(manifestFile));
for (const path of ['manifest.webmanifest','crossroads-vanza.webmanifest']) assert.deepEqual(manifest,JSON.parse(read(path)));
assert.equal(manifest.name,'Cloverwick Landscaping Tycoon');
assert.equal(manifest.short_name,'Cloverwick LT');
assert(read(touch).equals(read('apple-touch-icon.png')));
assert(read(touch).equals(read('assets/crossroads-vanza-180.png')));
for(const k of ['id','start_url','scope'])assert.equal(manifest[k],'./');
assert.equal(manifest.display,'standalone');
assert(read(touch).equals(read('assets/apple-touch-icon.png')));
for(const item of manifest.icons){
  const png=read(item.src);
  assert(item.src.startsWith('assets/cloverwick-lt-v1-'));
  assert.equal(png.readUInt32BE(16)+'x'+png.readUInt32BE(20),item.sizes);
  assert(read('sw.js').toString().includes("'./"+item.src+"'"));
}
const getInstallInfo=async p=>p.evaluate(async()=>{
  const icon=document.querySelector('link[rel=apple-touch-icon]'),url=document.querySelector('link[rel=manifest]').href;
  const img=new Image();img.src=icon.href;await img.decode();

  const label=document.querySelector('meta[name=apple-mobile-web-app-title]').content;
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await (await fetch(icon.href)).arrayBuffer()))).join(',');
  const m=await (await fetch(url)).json();
  return {href:icon.href,declared:icon.getAttribute('sizes'),size:[img.naturalWidth,img.naturalHeight],label,digest,url,m,launch:new URL(m.start_url,url).href};
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url='http://127.0.0.1:'+server.address().port+'/crossroads/';
 let b;
 try{
  const args=['--no-sandbox','--disable-dev-shm-usage'];
  if(process.env.PLAYWRIGHT_SINGLE_PROCESS)args.push('--single-process');
  b=await chromium.launch({args,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{})});
  const c=await b.newContext({viewport:{width:393,height:793},isMobile:true,hasTouch:true});
  const p=await c.newPage();
  const verify=async()=>{
    const info=await getInstallInfo(p);
    assert.equal(info.href,url+touch);assert.equal(info.declared,'180x180');assert.deepEqual(info.size,[180,180]);
    assert.equal(info.label,manifest.short_name);
    assert.equal(info.digest,[...require('node:crypto').createHash('sha256').update(read(touch)).digest()].join(','),'Resolved icon differs from the shipped Cloverwick icon');
    assert.equal(info.url,url+manifestFile);assert.deepEqual(info.m,manifest);assert.equal(info.launch,url);
  };
  await p.goto(url+'install.html');await verify();
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.equal(await p.evaluate(()=>localStorage.length),0);
  if(process.env.INSTALL_PREVIEW)await p.screenshot({path:process.env.INSTALL_PREVIEW});
  console.log('PASS clean install preview, VANZ-A artwork, sizes, regular app launch target');
  // Simulate a worker from before the artwork update. Only the original paths are intercepted.
  await p.evaluate(async()=>{
   const worker=await navigator.serviceWorker.register('./sw.js');await navigator.serviceWorker.ready;
   if(!navigator.serviceWorker.controller)await new Promise(r=>navigator.serviceWorker.addEventListener('controllerchange',r,{once:true}));
   localStorage.setItem('crossroads-snapshot-v1','preserved-test-company');
   const cache=await caches.open((await caches.keys()).find(k=>k.startsWith('crossroads-shell-')));
   await cache.put('./',new Response('<title>Old mower</title><link rel="apple-touch-icon" href="./assets/apple-touch-icon.png">',{headers:{'Content-Type':'text/html'}}));
   await cache.put('./assets/apple-touch-icon.png',new Response('old mower'));
   await cache.put('./manifest.webmanifest',new Response('{}'));
   for(const req of await cache.keys())if(req.url.includes('cloverwick-lt-v1'))await cache.delete(req);
  });
  await p.goto(url+'?v=new');assert.equal(await p.title(),'Old mower');
  assert.equal(await p.evaluate(async()=>await (await fetch('./assets/apple-touch-icon.png?v=new')).text()),'old mower');
  await p.goto(url+'install.html');await verify();
  assert.equal(await p.evaluate(()=>localStorage.getItem('crossroads-snapshot-v1')),'preserved-test-company');
  assert.equal(await p.locator('main img').evaluate(n=>n.src),url+touch);
  console.log('PASS install path bypasses stale game, icon and manifest without modifying the company');
  await p.addInitScript(()=>Object.defineProperty(navigator,'standalone',{value:true}));
  await p.goto(url+'install.html',{waitUntil:'commit'});await p.waitForURL(url);assert.equal(await p.title(),'Old mower');
  console.log('PASS standalone fallback returns to regular game URL');
  await c.setOffline(true);
  await p.goto(url+'install.html?v=cloverwick-lt-v1',{waitUntil:'commit'});
  await p.waitForURL(url);assert.equal(await p.title(),'Old mower');
  assert.equal(await p.evaluate(()=>localStorage.getItem('crossroads-snapshot-v1')),'preserved-test-company');
  console.log('PASS legacy Home Screen install link redirects offline and preserves progress');
 }finally{await b?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
