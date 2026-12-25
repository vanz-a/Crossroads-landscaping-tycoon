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
    const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile,colorScheme:theme,serviceWorkers:'block'});
    const page=await context.newPage(),errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    // Capture the actual title transition, even when a busy runner delays polling.
    await page.addInitScript(()=>{
      window.brandStages=[];
      const observe=()=>{const n=document.getElementById('loadingScreen');if(!n)return false;const stage=n.dataset.stage;
        if(!n.hidden&&!window.brandStages.some(x=>x.stage===stage)){
          const panel=document.getElementById(stage==='studio'?'studioSplash':'crossroadsLoading');if(!panel)return false;const r=panel.getBoundingClientRect();
          window.brandStages.push({stage,at:performance.now(),visible:!panel.hidden&&r.width>0&&r.height>0,fits:r.top>=-1&&r.bottom<=innerHeight+1&&r.left>=-1&&r.right<=innerWidth+1});
        }
        if(n.hidden&&!window.brandStages.some(x=>x.stage==='done'))window.brandStages.push({stage:'done',at:performance.now()});
        return true;
      };
      new MutationObserver(observe).observe(document,{subtree:true,attributes:true,childList:true});
    });
    await page.goto(url,{waitUntil:'domcontentloaded'});
    assert(await page.locator('#studioSplash img').evaluate(n=>n.complete&&n.naturalWidth===900||!n.complete));
    await page.locator('#studioSplash img').evaluate(n=>n.decode());
    if(process.env.BRANDING_SCREENSHOTS&&width===390)await page.screenshot({path:'/tmp/studio-'+theme+'.png'});
    await page.waitForFunction(()=>document.querySelector('#loadingScreen').dataset.stage==='game');
    assert(await page.locator('#studioSplash').isHidden());
    assert.equal(await page.locator('#loadingPercent').textContent(),'100%');
    if(process.env.BRANDING_SCREENSHOTS&&width===390&&await page.locator('#crossroadsLoading').isVisible())await page.screenshot({path:'/tmp/crossroads-title-'+theme+'.png'});
    await page.waitForFunction(()=>document.querySelector('#loadingScreen').hidden);
    const stages=await page.evaluate(()=>window.brandStages);
    assert.deepEqual(stages.map(x=>x.stage),['studio','game','done']);
    assert(stages[0].visible&&stages[0].fits&&stages[1].visible&&stages[1].fits);assert(stages[2].at-stages[1].at>=1300,'Cloverwick title must remain visible for at least 1.3 seconds');
    console.log('PASS',width+'x'+height,theme,'studio and Cloverwick startup sequence');passed++;

    await page.waitForFunction(()=>document.querySelector('#loadingScreen').hidden);
    await page.waitForFunction(()=>document.querySelector('#renderStatus').textContent.includes('WebGL 3D active'));
    // Layout fixture only: reward behavior is independently covered by game.cjs and ads.cjs.
    const offerFit=await page.evaluate(()=>{
      const get=id=>document.getElementById(id),overlay=get('testAdOverlay'),dialog=overlay.querySelector('.test-ad-dialog');
      const ids=['testAdTitle','testAdMessage','testAdCashBefore','testAdCashAfter','testAdSeedsBefore','testAdSeedsAfter','testAdComplete','testAdCancel'];
      const values=['Double your rewards?','Henderson Residence completed. Watch an optional ad to double this contract’s net earnings and collected seeds.','$350','$700','4','8','Watch optional ad','Continue without bonus'];
      const saved=ids.map(id=>get(id).textContent);ids.forEach((id,i)=>get(id).textContent=values[i]);
      const details=get('testAdOfferDetails'),badge=get('testAdCompleteBadge');overlay.hidden=false;details.hidden=false;badge.hidden=false;
      const r=dialog.getBoundingClientRect(),a=get('testAdComplete'),c=get('testAdCancel');
      const result={fits:r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight,overflow:dialog.scrollWidth>dialog.clientWidth+1,details:details.getBoundingClientRect().width>0,buttons:a.getBoundingClientRect().height>=44&&c.getBoundingClientRect().height>=44,distinct:getComputedStyle(a).backgroundColor!==getComputedStyle(c).backgroundColor};
      ids.forEach((id,i)=>get(id).textContent=saved[i]);overlay.hidden=true;details.hidden=true;badge.hidden=true;
      return result;
    });
    assert(offerFit.fits&&!offerFit.overflow&&offerFit.details&&offerFit.buttons&&offerFit.distinct,JSON.stringify(offerFit));
    console.log('PASS',width+'x'+height,theme,'contract reward popup fits with clear actions');passed++;
    if(width===390){
      const regular=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,colorScheme:theme,serviceWorkers:'block'});
      try{
        await regular.route(url,async route=>{const response=await route.fetch(),html=await response.text(),tail='startLoop();if(document.hidden)pauseGame();';assert(html.includes(tail));await route.fulfill({response,body:html.replace(tail,()=>`window.__activeJobForCI=()=>captureActiveJob();window.__cutForCI=()=>{for(const g of state.grass.filter(g=>!g.cut).slice(0,20))cutGrass(g);state.player.x=180;state.player.y=150;state.time=42;};`+tail)})});
        const p=await regular.newPage();await p.goto(url);await p.waitForFunction(()=>document.querySelector('#loadingScreen').hidden);
        await p.locator('#personalName').evaluate(n=>{n.value='Persistence Test Company'});await p.locator('#saveName').evaluate(n=>n.click());
        await p.evaluate(()=>window.__cutForCI());await p.locator('#saveNow').evaluate(n=>n.click());
        const saved=await p.evaluate(()=>JSON.parse(localStorage.getItem('crossroads-snapshot-v1')));
        assert.equal(saved.company.personal.name,'Persistence Test Company');assert.equal(saved.company.activeJob.cut.length,20);assert.equal(saved.company.activeJob.player.x,180);
        const a=saved.company.activeJob,customer=saved.company.portfolio.find(c=>c.id===a.contractId);
        const detail='#'+a.contractId+' '+customer.surname+' · 20/'+a.tileCount+' tiles · '+a.jobSeeds+' seeds';
        assert((await p.locator('#manualDetail').textContent()).startsWith(detail));
        assert.match(await p.locator('#manualTitle').textContent(),/^Saved at /);
        assert.equal(await p.locator('#saveWarning').evaluate(n=>n.hidden),true);
        await p.close();
        const r=await regular.newPage();await r.goto(url);await r.waitForFunction(()=>document.querySelector('#loadingScreen').hidden);
        const reopened=await r.evaluate(()=>JSON.parse(localStorage.getItem('crossroads-snapshot-v1')));
        assert.equal(reopened.company.personal.name,saved.company.personal.name);assert.equal(reopened.company.money,saved.company.money);assert.equal(reopened.company.cosmetics.seeds,saved.company.cosmetics.seeds);assert.deepEqual(reopened.company.activeJob.cut,saved.company.activeJob.cut);const restoredJob=await r.evaluate(()=>window.__activeJobForCI());assert.deepEqual(restoredJob.cut,saved.company.activeJob.cut);assert.equal(restoredJob.contractId,saved.company.activeJob.contractId);assert.equal(restoredJob.player.x,180);assert(Math.abs(restoredJob.time-saved.company.activeJob.time)<8);
        await r.locator('#tutorialSkip').evaluate(n=>n.click());
        await r.locator('[data-panel="4"]').evaluate(n=>n.click());await r.locator('#saveRecovery').evaluate(n=>n.open=true);
        assert.equal(await r.locator('#launchTitle').textContent(),'On launch · Lawn restored');
        assert((await r.locator('#launchDetail').textContent()).startsWith(detail));
        assert.match(await r.locator('#launchOrigin').textContent(),/^Primary save/);
        assert(await r.locator('#launchReceipt').isVisible());
        assert(await r.locator('#exportStoredSave').isHidden());assert(await r.locator('#manualReceipt').isHidden());
        assert(await r.locator('#launchReceipt').evaluate(n=>n.scrollWidth<=n.clientWidth&&n.getBoundingClientRect().right<=innerWidth));
        await r.locator('#previewReport').evaluate(n=>n.click());const report=await r.locator('#reportPreview').inputValue();
        assert(report.includes('Launch restore: Lawn restored (Primary)'));assert(!report.includes('Persistence Test Company'));assert(!report.includes(detail));
        console.log('PASS',theme,'verified manual save and mobile restart details match without adding player data to reports');passed++;
        await r.close();const storagePage=await regular.newPage();await storagePage.route(url+'storage-check',route=>route.fulfill({body:'<html></html>',contentType:'text/html'}));await storagePage.goto(url+'storage-check');
        await storagePage.evaluate(()=>localStorage.removeItem('crossroads-snapshot-v1'));await storagePage.close();
        const recovery=await regular.newPage();await recovery.goto(url);await recovery.waitForFunction(()=>document.querySelector('#loadingScreen').hidden);
        assert.equal(await recovery.evaluate(()=>JSON.parse(localStorage.getItem('crossroads-snapshot-v1')).company.personal.name),'Persistence Test Company');assert.match(await recovery.locator('#saveStatus').textContent(),/checkpoint/);
        assert.equal(await recovery.locator('#launchTitle').textContent(),'On launch · Lawn restored');
        assert.match(await recovery.locator('#launchOrigin').textContent(),/^Checkpoint save/);
        console.log('PASS',theme,'regular company and active lawn persist across page reopen and checkpoint recovery');passed++;
      }finally{await regular.close()}
    }
    // Real browser storage APIs with a simulated tight checkpoint capacity.
    // The limit is synthetic, not a claim about the iPhone's actual quota.
    if(width===390&&theme==='dark'){
      const tight=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,colorScheme:theme,serviceWorkers:'block'});
      try{
        await tight.addInitScript(()=>{
          const key='crossroads-snapshot-v1',cp=key+'-checkpoint',backup='crossroads-backups-v1',set=Storage.prototype.setItem;
          if(!localStorage.getItem('quota-fixture-installed')){
            const now=Date.now(),visitLog=Array.from({length:5000},(_,i)=>({number:i+1,at:new Date(now-i*15000).toISOString(),earned:120}));
            const fixture={schema:1,company:{money:12345,savedAt:now,welcomed:true,tutorial:{step:7},portfolio:[{id:1,surname:'QuotaTest',size:'Small',w:400,h:260,pay:120,time:110,tags:'drive',seed:42,visits:5000,revenue:600000,service:'mow',visitLog}]}};
            set.call(localStorage,key,JSON.stringify(fixture));set.call(localStorage,'quota-fixture-installed','1');
          }
          Storage.prototype.setItem=function(k,v){if(this===localStorage&&(k===cp||k===backup)&&String(v).length>100000)throw new DOMException('Simulated storage quota','QuotaExceededError');return set.call(this,k,v)};
        });
        await tight.route(url,async route=>{const response=await route.fetch(),html=await response.text(),tail='startLoop();if(document.hidden)pauseGame();';assert(html.includes(tail));await route.fulfill({response,body:html.replace(tail,()=>`window.__readStoredForCI=()=>readRecoveryCopy(saveKey);window.__finishLargeContractForCI=()=>{for(const g of state.grass)cutGrass(g);simulateFrame(performance.now());return {open:!el('testAdOverlay').hidden,rows:el('contractList').querySelectorAll('.history-visit').length};};`+tail)})});
        const p=await tight.newPage();await p.goto(url);await p.waitForFunction(()=>document.querySelector('#loadingScreen').hidden);
        await p.waitForFunction(()=>{document.querySelector('#previewReport').click();return /Checkpoint format: packed \(background\)|Checkpoint format: packed \(primary\)/.test(document.querySelector('#reportPreview').value)&&/^CRC[PS]1:/.test(localStorage.getItem('crossroads-snapshot-v1-checkpoint')||'')&&document.querySelector('#saveWarning').hidden});
        await p.locator('#saveNow').evaluate(n=>n.click());
        const stored=await p.evaluate(()=>({raw:localStorage.getItem('crossroads-snapshot-v1'),cp:localStorage.getItem('crossroads-snapshot-v1-checkpoint'),backup:localStorage.getItem('crossroads-backups-v1')}));
        assert.equal((await p.evaluate(()=>window.__readStoredForCI())).company.portfolio[0].visitLog.length,5000);assert(/^CRC[PS]1:/.test(stored.cp));assert(stored.backup.startsWith('CRCP1:'));assert(await p.locator('#saveWarning').evaluate(n=>n.hidden));
        await p.close();const blank=await tight.newPage();await blank.route(url+'storage-check',r=>r.fulfill({body:'<html></html>',contentType:'text/html'}));await blank.goto(url+'storage-check');await blank.evaluate(()=>localStorage.removeItem('crossroads-snapshot-v1'));await blank.close();
        const r=await tight.newPage();await r.goto(url);await r.waitForFunction(()=>document.querySelector('#loadingScreen').hidden);
        const recovered=await r.evaluate(()=>window.__readStoredForCI());assert.equal(recovered.company.money,12345);assert.equal(recovered.company.portfolio[0].visitLog.length,5000);await r.waitForFunction(()=>/^CRC[PS]1:/.test(localStorage.getItem('crossroads-snapshot-v1-checkpoint')||'')&&document.querySelector('#saveWarning').hidden);assert.match(await r.locator('#saveStatus').textContent(),/checkpoint/);assert(await r.locator('#saveWarning').evaluate(n=>n.hidden));
        console.log('PASS','dark mobile simulated quota, packed checkpoint recovery and complete history');passed++;
        const finish=await r.evaluate(()=>window.__finishLargeContractForCI());assert.deepEqual(finish,{open:true,rows:0});assert.equal(await r.evaluate(()=>window.__readStoredForCI().company.portfolio[0].visitLog.length),5001);
        await r.locator('#testAdCancel').click();await r.locator('#historyOpen').evaluate(n=>n.click());assert.equal(await r.locator('#contractList .history-visit').count(),0);
        await r.locator('#contractList details').first().evaluate(n=>n.open=true);await r.waitForFunction(()=>document.querySelectorAll('#contractList .history-visit').length===100);await r.locator('#contractList .history-more').first().click();assert.equal(await r.locator('#contractList .history-visit').count(),200);await r.locator('#historyClose').evaluate(n=>n.click());assert.equal(await r.locator('#contractList .history-visit').count(),0);
        console.log('PASS','large history completion opens reward in same simulation tick; visit history loads in pages');passed++;
      }finally{await tight.close();await page.bringToFront()}
    }
    // Reproduce a full primary (not just a full checkpoint), then force fresh page
    // initialization with an expanded employee/HQ lawn and a pending reward.
    if(width===390&&theme==='dark'){
      const compact=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,colorScheme:theme,serviceWorkers:'block'});
      try{
        await compact.addInitScript(()=>{
          const key='crossroads-snapshot-v1',set=Storage.prototype.setItem;
          if(!localStorage.getItem('compact-fixture')){
            const now=Date.now(),visitLog=Array.from({length:6000},(_,i)=>({number:i+1,at:new Date(now-i*15000).toISOString(),earned:120}));
            const fixture={schema:1,company:{money:12345,savedAt:now,jobs:10,xp:1000,workers:2,hq:1,hqVersion:2,welcomed:true,tutorial:{step:7},crew:Array.from({length:2},()=>({xp:0,speed:0,efficiency:0,handling:0,specialty:'all',manual:'999',job:null,gear:null,progress:0})),portfolio:[{id:1,surname:'Maple',size:'Small',w:400,h:260,pay:200,time:110,tags:'drive walk',hill:false,seed:42,fixedPrice:true,visits:6000,revenue:720000,service:'mow',visitLog}]}};
            set.call(localStorage,key,JSON.stringify(fixture));set.call(localStorage,'compact-fixture','1');
          }
          Storage.prototype.setItem=function(k,v){if(this===localStorage){let total=String(k).length+String(v).length;for(let i=0;i<this.length;i++){const n=this.key(i);if(n!==k)total+=n.length+this.getItem(n).length}if(total>240000)throw new DOMException('Simulated full storage','QuotaExceededError')}return set.call(this,k,v)};
        });
        await compact.route(url,async route=>{const response=await route.fetch(),html=await response.text(),tail='startLoop();if(document.hidden)pauseGame();';assert(html.includes(tail));await route.fulfill({response,body:html.replace(tail,()=>`window.__compactState=()=>readRecoveryCopy(saveKey);window.__compactPartial=()=>{for(const g of state.grass.filter(g=>!g.cut).slice(0,20))cutGrass(g);state.player.x=180;state.player.y=150;state.time=42;return captureActiveJob()};window.__compactFinish=()=>{for(const g of state.grass)cutGrass(g);simulateFrame(performance.now());return adOffer};`+tail)})});
        let p=await compact.newPage();await p.goto(url);await p.waitForFunction(()=>document.querySelector('#loadingScreen').hidden);
        assert(await p.evaluate(()=>localStorage.getItem('crossroads-snapshot-v1').startsWith('CRCS1:')));
        await p.evaluate(()=>window.__compactPartial());await p.locator('#saveNow').evaluate(n=>n.click());assert(await p.locator('#saveWarning').evaluate(n=>n.hidden));
        const saved=await p.evaluate(()=>window.__compactState());assert.equal(saved.company.activeJob.cut.length,20);assert(saved.company.activeJob.layout.w>400);assert.equal(saved.company.portfolio[0].visitLog.length,6000);
        await p.close();p=await compact.newPage();await p.goto(url);await p.waitForFunction(()=>document.querySelector('#loadingScreen').hidden);const reopened=await p.evaluate(()=>window.__compactState());
        assert.deepEqual(reopened.company.activeJob.cut,saved.company.activeJob.cut);assert.deepEqual(reopened.company.activeJob.layout,saved.company.activeJob.layout);assert.equal(await p.locator('#jobName').textContent(),'Maple Residence');
        await p.evaluate(()=>window.__compactFinish());await p.locator('#testAdOverlay').waitFor({state:'visible'});const pending=await p.evaluate(()=>window.__compactState());assert.equal(pending.company.adOffer.name,'Maple Residence');assert.equal(pending.company.portfolio[0].visitLog.length,6001);
        await p.close();p=await compact.newPage();await p.goto(url);await p.waitForFunction(()=>document.querySelector('#loadingScreen').hidden);await p.locator('#testAdOverlay').waitFor({state:'visible'});const unclaimed=await p.evaluate(()=>window.__compactState());assert.deepEqual(unclaimed.company.adOffer,pending.company.adOffer);assert.equal(unclaimed.company.money,pending.company.money);
        assert.equal(await p.locator('#launchTitle').textContent(),'On launch · Reward restored');
        assert.equal(await p.locator('#launchDetail').textContent(),'#1 Maple Residence · $'+pending.company.adOffer.net+' and '+pending.company.adOffer.seeds+' seeds pending');
        console.log('PASS','compressed pending reward has the same customer and exact amounts on restart');passed++;
        await p.locator('#testAdComplete').click();await p.locator('#testAdComplete').click();await p.locator('#testAdOverlay').waitFor({state:'hidden'});const claimed=await p.evaluate(()=>window.__compactState());assert.equal(claimed.company.money,pending.company.money+pending.company.adOffer.net);assert.equal(claimed.company.cosmetics.seeds,pending.company.cosmetics.seeds+pending.company.adOffer.seeds);assert.equal(claimed.company.adOffer,undefined);assert.equal(claimed.company.jobs,pending.company.jobs);assert(await p.locator('#saveWarning').evaluate(n=>n.hidden));
        await p.reload();await p.waitForFunction(()=>document.querySelector('#loadingScreen').hidden);assert(await p.locator('#testAdOverlay').evaluate(n=>n.hidden));assert.equal((await p.evaluate(()=>window.__compactState())).company.money,claimed.company.money);assert.equal((await p.evaluate(()=>window.__compactState())).company.portfolio[0].visitLog.length,6001);
        console.log('PASS','mobile full primary quota, compact manual save, expanded lawn/offer recovery and one-time claim');passed++;
      }finally{await compact.close();await page.bringToFront()}
    }
    // Reproduce the player's failure in the regular edition, with the genuine completion event.
    if(width===390){
      const regular=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,colorScheme:theme,serviceWorkers:'block'});
      try{
        const p=await regular.newPage();
        await p.addInitScript(()=>{if(!localStorage.getItem('crossroads-snapshot-v1'))localStorage.setItem('crossroads-snapshot-v1',JSON.stringify({schema:1,company:{money:500,savedAt:Date.now(),welcomed:true,tutorial:{step:7},ads:{qa:false,playSeconds:3600}}}))});
        await p.route(url+'?reward-preview=1',async route=>{const response=await route.fetch(),html=await response.text(),tail='startLoop();if(document.hidden)pauseGame();';assert(html.includes(tail));await route.fulfill({response,body:html.replace(tail,()=>`window.__finishContractForCI=()=>{if(!state.active)begin();if(giftOpen)begin();const before={money:state.money,seeds:cosmetics.seeds};for(const g of state.grass)cutGrass(g);return before};`+tail)})});
        await p.goto(url+'?reward-preview=1');await p.waitForFunction(()=>document.querySelector('#loadingScreen').hidden);
        const before=await p.evaluate(()=>window.__finishContractForCI());
        await p.locator('#testAdOverlay').waitFor({state:'visible'});assert.equal(await p.locator('#testAdTitle').textContent(),'Double your rewards?');
        const amount=async id=>Number((await p.locator('#'+id).textContent()).replace(/[^0-9]/g,''));
        const net=await amount('testAdCashBefore'),seeds=await amount('testAdSeedsBefore');assert(net>0);assert.equal(await amount('testAdCashAfter'),net*2);assert.equal(await amount('testAdSeedsAfter'),seeds*2);
        assert(await p.locator('.test-ad-dialog').evaluate(n=>{const r=n.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight}));
        await p.locator('#testAdComplete').click();await p.locator('#testAdComplete').click();await p.locator('#testAdOverlay').waitFor({state:'hidden'});
        assert.equal(await amount('money'),before.money+net*2);assert.equal(await amount('seedCount'),before.seeds+seeds*2);
        await p.evaluate(()=>window.__finishContractForCI());await p.locator('#testAdOverlay').waitFor({state:'visible'});const cash=await amount('money'),wallet=await amount('seedCount');await p.locator('#testAdCancel').click();assert.equal(await amount('money'),cash);assert.equal(await amount('seedCount'),wallet);
        const saved=await p.evaluate(()=>JSON.parse(localStorage.getItem('crossroads-snapshot-v1')));assert.equal(saved.company.money,cash);assert.equal(saved.company.cosmetics.seeds,wallet);assert.equal(saved.company.ads.qa,false);assert.equal(await p.evaluate(()=>localStorage.getItem('crossroads-adtest-snapshot-v1')),null);
        console.log('PASS',theme,'regular contract completion offers optional reward, correct totals and skip');passed++;
        if(theme==='dark'){
          await p.evaluate(()=>window.__finishContractForCI());await p.locator('#testAdOverlay').waitFor({state:'visible'});
          const pending=await p.evaluate(()=>JSON.parse(localStorage.getItem('crossroads-snapshot-v1')).company);assert(pending.adOffer);
          await p.locator('#testAdComplete').click();await p.reload();await p.waitForFunction(()=>document.querySelector('#loadingScreen').hidden);
          await p.locator('#testAdOverlay').waitFor({state:'visible'});assert.equal(await p.locator('#testAdTitle').textContent(),'Double your rewards?');
          assert.equal(await amount('money'),pending.money);assert.equal(await amount('seedCount'),pending.cosmetics.seeds);assert.equal(await amount('testAdCashBefore'),pending.adOffer.net);assert.equal(await amount('testAdSeedsBefore'),pending.adOffer.seeds);
          await p.locator('#testAdComplete').click();await p.locator('#testAdComplete').click();await p.locator('#testAdOverlay').waitFor({state:'hidden'});
          const claimed=await p.evaluate(()=>JSON.parse(localStorage.getItem('crossroads-snapshot-v1')).company);assert.equal(claimed.adOffer,undefined);assert.equal(claimed.money,pending.money+pending.adOffer.net);assert.equal(claimed.cosmetics.seeds,pending.cosmetics.seeds+pending.adOffer.seeds);assert.equal(claimed.jobs,pending.jobs);
          await p.reload();await p.waitForFunction(()=>document.querySelector('#loadingScreen').hidden);assert(await p.locator('#testAdOverlay').evaluate(n=>n.hidden));assert.equal(await amount('money'),claimed.money);
          console.log('PASS','dark mobile interrupted reward restores once and cannot replay');passed++;
        }
      }finally{await regular.close();await page.bringToFront()}
    }
    // Exercise the real completed-contract event on the separate QA URL, not just the popup markup.
    if(width===390){
      const qa=await context.newPage(),qaErrors=[];qa.on('pageerror',e=>qaErrors.push(e.message));
      try{
        await qa.addInitScript(()=>{if(location.pathname.endsWith('/ad-test.html'))localStorage.setItem('crossroads-adtest-snapshot-v1',JSON.stringify({schema:1,company:{money:500,savedAt:Date.now(),welcomed:true,tutorial:{step:7},ads:{qa:true}}}))});
        await qa.route('**/ad-test.html*',async route=>{
          const response=await route.fetch(),html=await response.text();
          const tail='startLoop();if(document.hidden)pauseGame();';
          assert(html.includes(tail));
          const instrumented=html.replace(tail,()=>`window.__finishContractForCI=()=>{if(!state.active)begin();if(giftOpen)begin();const before={money:state.money,seeds:cosmetics.seeds};for(const g of state.grass)cutGrass(g);return before};`+tail);
          await route.fulfill({response,body:instrumented});
        });
        await qa.goto(url+'ad-test.html?v=1.9.2.1');await qa.bringToFront();await qa.waitForFunction(()=>document.querySelector('#loadingScreen').hidden);
        assert.match(await qa.locator('#bannerAd').textContent(),/AD TEST.*2\.0\.0 RC1/);
        const before=await qa.evaluate(()=>window.__finishContractForCI());
        await qa.locator('#testAdOverlay').waitFor({state:'visible'});assert.equal(await qa.locator('#testAdTitle').textContent(),'Double your rewards?');
        const amount=async id=>Number((await qa.locator('#'+id).textContent()).replace(/[^0-9]/g,''));
        const net=await amount('testAdCashBefore'),seeds=await amount('testAdSeedsBefore');
        assert(net>0);assert.equal(await amount('testAdCashAfter'),net*2);assert.equal(await amount('testAdSeedsAfter'),seeds*2);
        assert.equal(await amount('money'),before.money+net);assert.equal(await amount('seedCount'),before.seeds+seeds);
        await qa.locator('#testAdComplete').click();assert.match(await qa.locator('#testAdTitle').textContent(),/Simulated rewarded/);
        await qa.locator('#testAdComplete').click();await qa.locator('#testAdOverlay').waitFor({state:'hidden'});
        assert.equal(await amount('money'),before.money+net*2);assert.equal(await amount('seedCount'),before.seeds+seeds*2);
        await qa.evaluate(()=>window.__finishContractForCI());await qa.locator('#testAdOverlay').waitFor({state:'visible'});
        const cash=await amount('money'),wallet=await amount('seedCount');await qa.locator('#testAdCancel').click();
        await qa.locator('#testAdOverlay').waitFor({state:'hidden'});assert.equal(await amount('money'),cash);assert.equal(await amount('seedCount'),wallet);
        assert.deepEqual(qaErrors,[]);console.log('PASS',theme,'actual contract completion opens QA reward popup; both actions work');passed++;
      }finally{await qa.close();await page.bringToFront()}
    }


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
    assert(await page.locator('#prestigeCompany').isVisible());assert(await page.locator('#prestigeCompany').isDisabled());assert.match(await page.locator('#prestigeCompanyStatus').textContent(),/Corporate HQ.*level 50/);
    assert.equal(await page.locator('#transport .catalog-item').count(),6);
    assert.equal(await page.locator('#transport svg[data-preview]').count(),6);
    assert(await page.locator('#transport').evaluate(n=>n.scrollWidth<=n.clientWidth+1));
    if(process.env.CATALOG_SCREENSHOTS&&width===390){await page.locator('#transport').evaluate(n=>n.scrollIntoView());await page.screenshot({path:'/tmp/catalog-transport-'+theme+'.png'})}
    await page.locator('[data-panel="4"]').evaluate(n=>n.click());
    await page.locator('#developerAbout').evaluate(n=>n.open=true);
    assert.match(await page.locator('#developerAbout').textContent(),/Developed by VANZ-A Game Design/);
    assert(await page.locator('#developerAbout img').evaluate(async n=>{await n.decode();return n.naturalWidth===900}));
    assert(await page.locator('#developerAbout').evaluate(n=>n.scrollWidth<=n.clientWidth+1));
    await page.locator('#developerAbout').evaluate(n=>n.open=false);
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
      const fixture={schema:1,company:{money:50000,savedAt:Date.now(),jobs:100,xp:6000,growth:{prestige:12},workers:0,contracts:2,hq:0,welcomed:true,tutorial:{step:7},cosmetics:{seeds:1000},portfolio:[{...base,id:1,surname:'WaterTest',service:'water',pay:200},{...base,id:2,surname:'SnowTest',service:'snow',pay:120},{...base,id:3,surname:'PlantTest',service:'plant',pay:100}]},equipment:{selected:'irrigation',owned:{push:{...fresh},irrigation:{...fresh},snow:{...fresh},plow:{...fresh},planter:{...fresh}}},ui:{quality:'low'}};
      await page.addInitScript(f=>{localStorage.clear();localStorage.setItem('crossroads-snapshot-v1',JSON.stringify(f))},fixture);
      // Test-only read access to the actual camera zoom, without changing shipping code.
      await page.route('**/crossroads/',async route=>{const response=await route.fetch();const body=(await response.text()).replace('(now-worldStart)/90000','((window.qaWeatherClock??now)-worldStart)/90000').replace(/\}\)\(\);\s*<\/script>\s*<\/body>/,()=> 'window.qaZoom=()=>immersiveZoom;window.qaRainPhase=phase=>{window.qaWeatherClock=worldStart+phase*90000+5;draw()};window.qaRain=()=>({weather:weather(),rainTarget,actual:rainGain?.gain.value??0,state:audio?.state,visible:!rainLayer.hidden,count:rainCount});})();</script></body>');await route.fulfill({response,body})});
      const sp=page,seasonErrors=[];sp.on('pageerror',e=>seasonErrors.push(e.message));sp.on('dialog',d=>d.accept());
      await sp.reload({waitUntil:'domcontentloaded'});await sp.waitForFunction(()=>document.querySelector('#loadingScreen').hidden&&document.querySelector('#renderStatus').textContent.includes('WebGL 3D active'));
      await sp.waitForFunction(()=>document.querySelector('#surfaceLegend').dataset.service==='water'&&document.querySelector('#touchMow').textContent==='WATER');
      assert(await sp.locator('#surfaceLegend').isVisible());assert.equal(await sp.locator('#surfaceDoneLabel').textContent(),'Watered');
      // Use real keyboard movement and work input; no production debug hooks.
      const clearSome=async()=>{await sp.keyboard.down('Space');await sp.keyboard.down('ArrowRight');try{await sp.waitForFunction(()=>parseInt(document.querySelector('#percent').textContent)>=3,{},{timeout:15000})}finally{await sp.keyboard.up('ArrowRight');await sp.keyboard.up('Space')}};
      await clearSome();assert.match(await sp.locator('#progressLabel').textContent(),/irrigated/);
      // Force the existing seasonal cycle to its rainy phase in this isolated fixture.
      // Read the actual canvas pixels and Web Audio gain (not just the weather text).
      await sp.evaluate(()=>window.qaRainPhase(2));
      const rainOn=async()=>{await sp.waitForFunction(()=>{const r=window.qaRain();return r.weather==='Rain'&&r.visible&&r.count>=34&&r.rainTarget>0&&r.actual>.005&&r.state==='running'});assert(await sp.locator('#rainLayer').isVisible());assert(await sp.locator('#rainLayer').evaluate(n=>{const c=n.getContext('2d'),d=c.getImageData(0,0,n.width,n.height).data;for(let i=3;i<d.length;i+=4)if(d[i]>0)return true;return false}))};
      const rainOff=async()=>{await sp.waitForFunction(()=>{const r=window.qaRain();return !r.visible&&r.count===0&&r.rainTarget===0&&r.actual===0});assert(await sp.locator('#rainLayer').isHidden())};
      await rainOn();if(process.env.RAIN_SCREENSHOTS)await sp.screenshot({path:'/tmp/rain-property-'+theme+'.png'});
      await sp.locator('[data-panel="2"]').evaluate(n=>n.click());await sp.locator('#visitHQCompany').evaluate(n=>n.click());await rainOn();
      if(process.env.RAIN_SCREENSHOTS)await sp.screenshot({path:'/tmp/rain-hq-'+theme+'.png'});
      await sp.locator('#hqDoor').click();await rainOff();await sp.locator('#hqDoor').click();await rainOn();await sp.locator('#garageDoor').click();await rainOff();await sp.locator('#garageDoor').click();await rainOn();await sp.locator('#hqReturn').click();await rainOn();
      await sp.evaluate(()=>{const n=document.querySelector('#environmentVol');n.value=0;n.dispatchEvent(new Event('input'))});await sp.waitForFunction(()=>{const r=window.qaRain();return r.visible&&r.rainTarget===0&&r.actual===0});
      await sp.evaluate(()=>{const n=document.querySelector('#environmentVol');n.value=25;n.dispatchEvent(new Event('input'))});await rainOn();
      await sp.evaluate(()=>window.qaRainPhase(3));await rainOff();assert.equal(await sp.evaluate(()=>window.qaRain().weather),'Clear');
      console.log('PASS',theme,'real rain pixels and synchronized Web Audio on properties, HQ and indoors');passed++;

      const cdp=await context.newCDPSession(sp),box=await sp.locator('#game3d').boundingBox(),x=box.x+box.width*.5,y=box.y+box.height*.36;
      const touch=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([id,x,y])=>({id,x,y}))});
      const tap=async()=>{await touch('touchStart',[[1,x,y]]);await touch('touchEnd',[])};
      const beforeZoom=await sp.evaluate(()=>window.qaZoom());await tap();await tap();await sp.waitForTimeout(350);
      assert.equal(await sp.evaluate(()=>window.qaZoom()),beforeZoom);assert.equal(await sp.evaluate(()=>visualViewport.scale),1);
      await touch('touchStart',[[1,x-28,y],[2,x+28,y]]);await touch('touchMove',[[1,x-52,y],[2,x+52,y]]);await touch('touchEnd',[]);
      assert(await sp.evaluate(()=>window.qaZoom())<beforeZoom);assert.equal(await sp.evaluate(()=>visualViewport.scale),1);
      await sp.locator('#fullToggle').click();await sp.waitForTimeout(200);
      const fullBox=await sp.locator('#game3d').boundingBox(),fx=fullBox.x+fullBox.width*.5,fy=fullBox.y+fullBox.height*.36,z=await sp.evaluate(()=>window.qaZoom());
      await touch('touchStart',[[1,fx-52,fy],[2,fx+52,fy]]);await touch('touchMove',[[1,fx-28,fy],[2,fx+28,fy]]);await touch('touchEnd',[]);
      assert(await sp.evaluate(()=>window.qaZoom())>z);await sp.locator('#fullToggle').click();
      console.log('PASS',theme,'real double tap and two-finger pinch in normal and fullscreen');passed++;
      if(process.env.SURFACE_SCREENSHOTS)await sp.screenshot({path:'/tmp/irrigation-'+theme+'.png'});
      await sp.locator('[data-panel="0"]').evaluate(n=>n.click());await sp.locator('#jobOffers .offer').filter({hasText:'SnowTest'}).click();
      await sp.waitForFunction(()=>document.querySelector('#surfaceLegend').dataset.service==='snow'&&document.querySelector('#touchMow').textContent==='CLEAR');
      assert.match(await sp.locator('#jobDesc').textContent(),/Flat concrete/);assert.equal(await sp.locator('#surfaceDoneLabel').textContent(),'Cleared concrete');await clearSome();
      if(process.env.SURFACE_SCREENSHOTS)await sp.screenshot({path:'/tmp/snow-'+theme+'.png'});
      assert.match(await sp.locator('#renderStatus').textContent(),/WebGL 3D active/);assert.deepEqual(seasonErrors,[]);
      console.log('PASS',width+'x'+height,theme,'real irrigation and snow clearing');passed++;
      await sp.locator('[data-panel="0"]').evaluate(n=>n.click());await sp.locator('#jobOffers .offer').filter({hasText:'PlantTest'}).click();
      await sp.waitForFunction(()=>document.querySelector('#surfaceLegend').dataset.service==='plant'&&document.querySelector('#touchMow').textContent==='PLANT');
      assert.equal(await sp.locator('#surfaceDoneLabel').textContent(),'Seeded');assert.equal(await sp.locator('#progressLabel').textContent(),'Area planted');
      await sp.locator('[data-panel="3"]').evaluate(n=>n.click());await sp.locator('#equipmentManageLabel').evaluate(n=>{n.parentElement.open=true});
      assert.equal(await sp.locator('#autoWorkUpgrade').textContent(),'$250');await sp.locator('#autoWorkUpgrade').click();assert.equal(await sp.locator('#autoWorkUpgrade').textContent(),'Disable');
      await sp.waitForFunction(()=>document.querySelector('#touchMow').textContent==='AUTO');const autoSaved=await sp.evaluate(()=>JSON.parse(localStorage.getItem('crossroads-snapshot-v1')).equipment.owned.planter);assert(autoSaved.autoWork&&autoSaved.autoEnabled);
      await sp.keyboard.down('ArrowRight');try{await sp.waitForFunction(()=>parseInt(document.querySelector('#percent').textContent)>=3,{},{timeout:15000})}finally{await sp.keyboard.up('ArrowRight')}
      await sp.locator('#touchMow').click();await sp.waitForFunction(()=>document.querySelector('#touchMow').getAttribute('aria-pressed')==='false');assert.equal(await sp.locator('#touchMow').textContent(),'AUTO');assert.equal(await sp.locator('#autoWorkUpgrade').textContent(),'Disable');const paused=await sp.evaluate(()=>JSON.parse(localStorage.getItem('crossroads-snapshot-v1')).equipment.owned.planter);assert(paused.autoEnabled&&!paused.autoActive);await sp.locator('#touchMow').click();await sp.waitForFunction(()=>document.querySelector('#touchMow').getAttribute('aria-pressed')==='true');assert.equal(await sp.locator('#touchMow').textContent(),'AUTO');assert.equal(await sp.locator('#autoWorkUpgrade').textContent(),'Disable');await sp.locator('#autoWorkUpgrade').click();await sp.waitForFunction(()=>document.querySelector('#touchMow').textContent==='PLANT');assert.equal(await sp.locator('#autoWorkUpgrade').textContent(),'Enable');assert.deepEqual(seasonErrors,[]);
      console.log('PASS',theme,'real planting coverage and equipment automatic work purchase, movement and toggle');passed++;
      // Exercise actual menu controls and verify the persistent HQ name and logo fit mobile viewports.
      await sp.locator('[data-panel="4"]').evaluate(n=>n.click());
      for(const [kind,values] of [['skin',['warm','light','tan','deep']],['hair',['cap','short','blond','long']],['hat',['none','sun','red','glasses']]]){
       for(const value of values){const b=sp.locator('#personalShop [data-pk="'+kind+'"][data-pv="'+value+'"]');await b.evaluate(n=>n.click());assert.equal(await b.getAttribute('aria-pressed'),'true')}
      }
      assert.equal(await sp.locator('#personalShop [data-pv="long"] svg circle').first().getAttribute('fill'),'#825437');
      await sp.locator('[data-panel="2"]').evaluate(n=>n.click());const companyName='Alex Crossroads Landscaping and More';
      await sp.locator('#personalName').fill(companyName);await sp.locator('#saveName').evaluate(n=>n.click());
      for(const [kind,values] of [['uniform',['classic','navy','crimson','cream']],['logo',['leaf','tree','sun','mountain']],['decor',['plain','flowers','trees','sign']]]){
       for(const value of values){const b=sp.locator('#companyCustom [data-pk="'+kind+'"][data-pv="'+value+'"]');await b.evaluate(n=>n.click());assert.equal(await b.getAttribute('aria-pressed'),'true')}
      }
      assert.equal(await sp.locator('#hqPreview [data-company-sign]').getAttribute('aria-label'),companyName);
      assert.equal(await sp.locator('#hqPreview [data-company-sign]').textContent(),companyName);
      await sp.locator('#visitHQCompany').evaluate(n=>n.click());
      const branding=async()=>{assert(await sp.locator('#hqBrand').isVisible());assert.equal(await sp.locator('#hqBrandName').textContent(),companyName);assert.equal(await sp.locator('#hqBrandLogo').textContent(),'⛰️');assert(await sp.locator('#hqBrand').evaluate(n=>n.scrollWidth<=n.clientWidth+1));assert(await sp.locator('#hqBrandName').evaluate(n=>n.scrollWidth<=n.clientWidth+1));assert.match(await sp.locator('#renderStatus').textContent(),/WebGL 3D active/)};
      await branding();await sp.waitForTimeout(300);if(process.env.HQ_SCREENSHOTS)await sp.screenshot({path:'/tmp/hq-sign-'+theme+'.png'});
      await sp.locator('#hqDoor').click();await branding();
      await sp.locator('#hqDoor').click();await sp.locator('#garageDoor').click();await branding();
      await sp.locator('#fullToggle').click();await branding();await sp.locator('#fullToggle').click();
      await sp.locator('#hqReturn').click();assert(await sp.locator('#hqBrand').isHidden());
      await sp.locator('[data-panel="4"]').evaluate(n=>n.click());
      const starShop=sp.locator('#prestigeShop');assert.match(await starShop.textContent(),/12 Prestige Stars/);assert(await starShop.evaluate(n=>n.scrollWidth<=n.clientWidth+1));
      for(const [id,remaining] of [['penguin',10],['christmas',5],['lunar',0]]){const b=starShop.locator('[data-star-item="'+id+'"]');await b.click();assert.equal(await b.getAttribute('aria-pressed'),'true');assert.match(await starShop.textContent(),new RegExp(remaining+' Prestige Stars'));assert.match(await sp.locator('#renderStatus').textContent(),/WebGL 3D active/)}
      await starShop.locator('[data-star-item="christmas"]').click();assert.equal(await starShop.locator('[data-star-item="lunar"]').getAttribute('aria-pressed'),'false');
      await sp.locator('[data-panel="2"]').evaluate(n=>n.click());await sp.locator('#visitHQCompany').evaluate(n=>n.click());await sp.waitForTimeout(300);assert.match(await sp.locator('#renderStatus').textContent(),/WebGL 3D active/);if(process.env.FESTIVE_SCREENSHOTS)await sp.screenshot({path:'/tmp/christmas-hq-'+theme+'.png'});await sp.locator('#hqReturn').click();
      await sp.locator('[data-panel="4"]').evaluate(n=>n.click());await starShop.locator('[data-star-item="penguin"]').click();await starShop.locator('[data-star-item="lunar"]').click();const premium=await sp.evaluate(()=>JSON.parse(localStorage.getItem('crossroads-snapshot-v1')).company.personal);assert.equal(premium.outfit,'standard');assert.equal(premium.festival,'lunar');assert.equal(premium.prestigeOwned.length,3);assert.match(await starShop.textContent(),/0 Prestige Stars/);assert.deepEqual(seasonErrors,[]);
      console.log('PASS',theme,'Prestige Star shop purchases, reusable outfits and festival selection on property and HQ');passed++;
      const savedAppearance=await sp.evaluate(()=>JSON.parse(localStorage.getItem('crossroads-snapshot-v1')).company.personal);assert.equal(savedAppearance.skin,'deep');assert.equal(savedAppearance.hair,'long');assert.equal(savedAppearance.hat,'glasses');assert.equal(savedAppearance.uniform,'cream');assert.equal(savedAppearance.decor,'sign');
      assert.deepEqual(seasonErrors,[]);console.log('PASS',theme,'all appearance controls and persistent HQ branding in grounds, office, garage and fullscreen');passed++;

     }
    }

   }finally{await browser.close()}
  }
  console.log('BROWSER:',passed,'passed');
 }finally{server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
