const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const {parseHTML}=require('linkedom');
const T=require('three');
const source=fs.readFileSync(require('node:path').join(__dirname,'..','index.html'),'utf8');
const primary='crossroads-snapshot-v1';
const prestigeClaims=Object.fromEntries(['jobs','revenue','tiles','seeds','workers','customers','gear','level','training','crewLevel'].flatMap(k=>Array.from({length:5},(_,i)=>[k+i,true])));
const makeFixture=()=>({schema:1,company:{money:500000,savedAt:1700000000000,jobs:100,xp:6000,workers:50,contracts:50,hq:3,hqVersion:2,day:10,welcomed:true,tutorial:{step:7},cosmetics:{seeds:100,owned:{ui:['garden','ocean'],mower:['garden']},ui:'ocean',mower:'garden'},portfolio:Array.from({length:51},(_,i)=>({id:i+1,surname:'Test'+i,size:'Large',w:640,h:380,pay:500-i,time:180,tags:'drive walk',hill:false,seed:i+1,visits:0,revenue:0,acquired:'2026-11-01',service:'mow',fixedPrice:true})),crew:Array.from({length:50},()=>({xp:0,speed:0,efficiency:0,handling:0,specialty:'all',manual:'auto',job:null,gear:null,progress:0}))},equipment:{selected:'push',owned:Object.fromEntries(['push','worktruck','tractor'].map(k=>[k,{speed:1,width:1,efficiency:1,durability:1,fuel:100,wear:0}]))},ui:{quality:'medium'}});
function environment(html,fixture=makeFixture(),withThree=true,denied=false,adTest=false,initialTime=1700000000000){
 const {window,document}=parseHTML(html),storage=new Map(fixture?[[adTest?'crossroads-adtest-snapshot-v1':primary,JSON.stringify(fixture)]]:[]),frames=new Map(),timeouts=[],intervals=[];
 let time=initialTime,clock=100,id=0,draws=0,renderInfo=null,renderedScene=null,suspended=false,reloads=0,answer=true,storageDenied=denied;const fallbackColors=new Set();let rainStrokes=0;
 const fakeContext=new Proxy({canvas:null,fill(){if(!withThree)fallbackColors.add(this.fillStyle)},fillRect(){if(!withThree)fallbackColors.add(this.fillStyle)},stroke(){if(this.strokeStyle==='rgba(224,246,255,.87)')rainStrokes++},measureText:()=>({width:20}),createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})}, {get:(o,k)=>k in o?o[k]:()=>{}});
 window.HTMLCanvasElement.prototype.getContext=function(){return fakeContext};
 for(const [k,v] of [['clientWidth',390],['clientHeight',500],['offsetWidth',390],['offsetHeight',500]])Object.defineProperty(window.HTMLElement.prototype,k,{configurable:true,get:()=>v});
 window.HTMLElement.prototype.getBoundingClientRect=function(){return {x:0,y:0,left:0,top:0,width:390,height:400,right:390,bottom:400}};
 window.HTMLElement.prototype.focus=function(){};
 window.HTMLElement.prototype.setPointerCapture=function(){};
 window.HTMLElement.prototype.releasePointerCapture=function(){};
 // linkedom behaves differently from native form controls; model the select setter.
 const sp=window.HTMLSelectElement?.prototype;
 if(sp){const d=Object.getOwnPropertyDescriptor(sp,'value');if(!d?.set)Object.defineProperty(sp,'value',{configurable:true,get(){return this.getAttribute('data-value')??this.querySelector('option[selected]')?.value??this.querySelector('option')?.value??''},set(v){this.setAttribute('data-value',v)}})}
 Object.defineProperty(document,'hidden',{configurable:true,get:()=>suspended});
 document.hasFocus=()=>true;
 class Renderer {
  constructor(){this.shadowMap={};this.info={};}
  setClearColor(){} setPixelRatio(){} setSize(){} dispose(){}
  render(scene,camera){draws++;renderedScene=scene;scene.updateMatrixWorld();camera.updateMatrixWorld();let count=0,allocated=0,geometries=new Set();scene.traverse(o=>{if(o.isInstancedMesh){if(o.visible)count+=o.count;allocated+=o.instanceMatrix.count;assert(o.count<=o.instanceMatrix.count)}if(o.geometry)geometries.add(o.geometry)});renderInfo={count,allocated,geometries:geometries.size}}
 }
 // Simulate Web Audio parameter scheduling; inspect the real game's gain commands.
 class Param{constructor(){this.value=0;this.calls=[]}setValueAtTime(v){this.value=v;this.calls.push(['set',v])}setTargetAtTime(v){this.value=v;this.calls.push(['target',v])}cancelScheduledValues(){this.calls.push(['cancel'])}linearRampToValueAtTime(v){this.value=v}exponentialRampToValueAtTime(v){this.value=v}}
 class Node{constructor(){this.gain=new Param();this.frequency=new Param()}connect(n){return n}start(){}stop(){}}
 class Audio{constructor(){this.state='running';this.sampleRate=8;this.destination=new Node()}get currentTime(){return clock/1000}createOscillator(){return new Node()}createGain(){return new Node()}createBiquadFilter(){return new Node()}createBufferSource(){return new Node()}createBuffer(c,n){return {getChannelData:()=>new Float32Array(n)}}resume(){this.state='running';return Promise.resolve()}suspend(){this.state='suspended';return Promise.resolve()}}
 window.AudioContext=Audio;
 window.THREE=withThree?{...T,WebGLRenderer:Renderer}:undefined;window.devicePixelRatio=2;window.innerWidth=390;window.innerHeight=844;window.confirm=()=>answer;
 const fakeDate=class extends Date {constructor(...a){super(...(a.length?a:[time]))}static now(){return time}};
 const ctx=vm.createContext({window,document,navigator:{userAgent:'QA Browser',platform:'Test device'},matchMedia:()=>({matches:true}),devicePixelRatio:2,performance:{now:()=>clock},Date:fakeDate,localStorage:{getItem:k=>{if(storageDenied)throw Error('denied');return storage.get(k)??null},setItem:(k,v)=>{if(storageDenied)throw Error('denied');storage.set(k,v)}},requestAnimationFrame:f=>(frames.set(++id,f),id),cancelAnimationFrame:i=>frames.delete(i),setTimeout:(f,d)=>(timeouts.push(f),++id),clearTimeout(){},setInterval:(f,d)=>(intervals.push(f),++id),clearInterval(){},ResizeObserver:class{observe(){}},location:{search:adTest?'?adTest=1':'',reload(){reloads++}},confirm:()=>answer,alert(){},console,Math,URL,Blob});
 const scripts=[...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(m=>m[1]).filter(t=>t.trim());
 // Test-only access to the actual in-scope functions; not included in game.
 scripts[scripts.length-1]=scripts.at(-1).replace(/\}\)\(\);\s*$/,()=>`window.__test={ads,adTestMode,adEligible,get jobSeeds(){return jobSeeds},openTestAd,closeTestAd,state,biz,crew,workers,contracts,eq,settings,truckStage,trailerStage,dispatch,advanceCrew,setupGrass,draw,updateHUD,work,snapshot,save:()=>persist(),get engine(){return engine},get zoom(){return immersiveZoom},weather,unlockAudio,studioAudioGesture,get studioSignaturePlayed(){return studioSignaturePlayed},polish,get rainCount(){return rainCount},get rainTarget(){return rainTarget},get rainGain(){return rainGain?.gain},get ambientGain(){return ambienceGain?.gain},get audioState(){return audio?.state},setMode(q){settings.quality=q},get crewGross(){return crewGross},get crewPayroll(){return crewPayroll},runOffline,targetFPS,effectiveQuality,shouldFrame,performanceTick,resetFrameClock,pauseGame,resumeGame,grassAt,visitGrass,cutGrass,surfaceColor,surfacePalette,terrain,get areas(){return areas},get cutCount(){return cutCount},get hiddenSince(){return hiddenSince},get autoQuality(){return autoQuality},tutorial,tutorialAdvance,simulateFrame,condition,isMowing,autoMower,selectPanel,begin,autoEquip,gearScore,bestGear,gearFactor,gear,crewRate,crewDuration,crewLevel,renderCrew,services,service,buyContract,newContract,scaled,eligible,playableContract,dropContract,refreshContracts,offers,visitHQ,hqAction,hqPlan,hqPosition,hqBlocked,moveHQ,garagePlan,garageSlots,garageCount,get hqGarage(){return hqGarage},get hqInside(){return hqInside},openBooth,closeBooth,leaveHQ,renderRewards,rewards,growth,growthBonus,cosmetics,personal,starBalance,refreshPrestigeShop,prestigeCompletion,canPrestige,validSnapshot,diagnosticReport,refreshGear,get property(){return property},get hqVisit(){return hqVisit},get openBoothIndex(){return openBoothIndex},};})();`);
 for(const sc of scripts)vm.runInContext(sc,ctx);
 const t=window.__test;
 return {t,window,document,storage,frames,timeouts,intervals,finishBoot(){window.crossroadsShowTitle();window.crossroadsTitleAt=clock-1400;timeouts.at(-1)()},fallbackColors,get rainStrokes(){return rainStrokes},get draws(){return draws},get info(){return renderInfo},get scene(){return renderedScene},get time(){return time},get reloads(){return reloads},set answer(v){answer=v},set storageDenied(v){storageDenied=v},advance(ms){time+=ms;clock+=ms},frame(ms=16.67){time+=ms;clock+=ms;const callbacks=[...frames.values()];frames.clear();for(const f of callbacks)f(clock)},hide(){suspended=true;document.dispatchEvent(new window.Event('visibilitychange'))},show(){suspended=false;document.dispatchEvent(new window.Event('visibilitychange'))}};
}
let pass=0,fail=0;
function test(label,fn){try{fn();console.log('PASS',label);pass++}catch(e){console.error('FAIL',label,e.stack);fail++}}
const el=(e,id)=>e.document.getElementById(id);
const click=(e,id)=>el(e,id).click();
const gearClick=(e,id)=>el(e,'equipmentShop').querySelector('[data-gear="'+id+'"]').click();
const select=(e,id,v)=>{const n=el(e,id);n.value=v;n.dispatchEvent(new e.window.Event('change'))};
const starter=()=>({schema:1,company:{money:500,savedAt:1700000000000,tutorial:{step:0}},equipment:null});
const rich=()=>{const v=makeFixture();v.company.workers=0;v.company.crew=[];v.company.hq=0;v.company.contracts=0;v.company.portfolio=[{...v.company.portfolio[0],size:'Small',w:400,h:260,pay:150,time:110}];return v};
const max=environment(source);
test('maximum property (10,000+ tiles), 50 employees, deferred 3D',()=>{assert.equal(max.t.crew.length,50);assert(max.t.state.grass.length>10000);assert.equal(max.t.engine,null);max.finishBoot();assert(max.t.engine);max.t.draw();assert(max.draws>0)});
test('all graphics presets, dynamic instance buffers',()=>{let prev=0;for(const m of ['low','medium','high']){max.t.setMode(m);max.t.draw();assert(max.info.allocated>prev);prev=max.info.allocated}max.t.setMode('auto');max.t.draw();assert(max.info.allocated<prev)});
test('indexed cutting agrees with a full scan and counts only once',()=>{const t=max.t;for(const [x,y,r] of [[140,120,30],[1500,700,180],[100,80,40]]){const expected=Array.from(t.state.grass.filter(g=>Math.hypot(g.x+10-x,g.y+10-y)<r).map(g=>g.index));const actual=[];t.visitGrass(x,y,r,g=>{if(Math.hypot(g.x+10-x,g.y+10-y)<r)actual.push(g.index)});assert.deepEqual(actual,expected)}let g=t.state.grass[100];assert.equal(t.grassAt(g.x+1,g.y+1),g);t.cutGrass(g);t.cutGrass(g);assert.equal(t.cutCount,1)});
test('50 workers on one property can cut and render',()=>{for(const w of max.t.crew){w.manual='1';w.job=null;w.progress=0}max.t.dispatch();assert.equal(max.t.crew.filter(w=>w.job===1).length,50);for(let i=0;i<4;i++)max.t.work(.033);assert(max.t.cutCount>1);max.t.draw();assert(max.info.geometries>0)});
test('8-hour payroll, XP, contracts and finances balance for 50 employees',()=>{const e=environment(source);const {t}=e,m=t.state.money,j=t.biz.jobs,x=t.biz.xp;const initialRevenue=t.growth.revenue,initialProfit=t.growth.profit;t.runOffline(28800,e.time+28800000);assert(t.biz.jobs>j);assert.equal(t.biz.xp-x,(t.biz.jobs-j)*15);assert.equal(t.state.money-m,t.crewGross-t.crewPayroll);assert.equal(t.growth.revenue-initialRevenue,t.crewGross);assert.equal(t.growth.profit-initialProfit,t.crewGross-t.crewPayroll);assert.equal(t.contracts.reduce((n,c)=>n+(c.visitLog||[]).length,0),t.biz.jobs-j)});
test('background pause, capped 10-hour catch-up, no duplicate payout',()=>{const a=environment(source),b=environment(source);for(const [e,hours] of [[a,10],[b,8]]){e.hide();assert.equal(e.frames.size,0);const at=JSON.parse(e.storage.get(primary)).company.savedAt;e.advance(hours*3600000);for(const f of e.intervals)f();assert.equal(JSON.parse(e.storage.get(primary)).company.savedAt,at);e.show();const money=e.t.state.money;e.show();assert.equal(e.t.state.money,money);assert(e.frames.size)}assert.equal(a.t.state.money,b.t.state.money);assert.equal(a.t.biz.jobs,b.t.biz.jobs)});
test('battery saver and monitor persist; target 30/60 FPS',()=>{const e=environment(source),t=e.t;el(e,'batterySaver').checked=true;el(e,'batterySaver').onchange();el(e,'performanceMonitor').checked=true;el(e,'performanceMonitor').onchange();assert.equal(t.targetFPS(),30);assert.equal(t.effectiveQuality(),'low');assert.match(el(e,'performanceInfo').textContent,/Target 30 FPS/);assert.equal(JSON.parse(e.storage.get(primary)).ui.performanceMonitor,true);t.resetFrameClock();let count=0;for(let i=1;i<=120;i++)if(t.shouldFrame(i*1000/60))count++;assert(count>=59&&count<=61);el(e,'batterySaver').checked=false;el(e,'batterySaver').onchange();t.setMode('high');t.resetFrameClock();count=0;for(let i=1;i<=120;i++)if(t.shouldFrame(i*1000/120))count++;assert(count>=59&&count<=61)});
test('auto quality decreases on sustained slow frames',()=>{const e=environment(source),t=e.t;t.setMode('auto');t.resetFrameClock();for(let i=1;i<=200;i++)t.performanceTick(i*60,50);assert.equal(t.autoQuality,'low')});
test('2D fallback when library unavailable',()=>{const e=environment(source,makeFixture(),false);e.finishBoot();assert.equal(e.t.engine,null);const script=e.document.head.querySelector('script[src]');assert(script);script.onerror();assert.match(el(e,'renderStatus').textContent,/2D fallback/);e.t.draw()});
test('all seven tutorial stages and one-time completion award',()=>{const e=environment(source,starter()),t=e.t;el(e,'loadingScreen').hidden=true;assert.equal(t.tutorial.step,0);click(e,'tutorialNext');assert.equal(t.tutorial.step,1);t.state.keys.ArrowRight=true;for(let i=0;i<20;i++)e.frame(40);t.state.keys.ArrowRight=false;assert.equal(t.tutorial.step,2);for(let i=0;i<10;i++)t.cutGrass(t.state.grass[i]);assert.equal(t.tutorial.step,3);for(const g of t.state.grass)t.cutGrass(g);e.frame(40);assert.equal(t.tutorial.step,4);e.document.querySelector('[data-panel="3"]').click();assert.equal(t.tutorial.step,5);e.document.querySelector('[data-panel="2"]').click();assert.equal(t.tutorial.step,6);let money=t.state.money,seeds=t.cosmetics.seeds,xp=t.biz.xp;click(e,'tutorialNext');assert.equal(t.tutorial.step,7);assert.equal(t.state.money,money+250);assert.equal(t.cosmetics.seeds,seeds+5);assert.equal(t.biz.xp,xp+50);t.tutorialAdvance(6);click(e,'tutorialNext');assert.equal(t.state.money,money+250)});
test('level-unlocked equipment price and manual equip, resell at 50%',()=>{const e=environment(source,rich()),t=e.t;let cash=t.state.money;gearClick(e,'self');assert.equal(t.state.money,cash-500);assert(t.eq.owned.self);gearClick(e,'push');t.autoEquip(t.property);assert.equal(t.eq.selected,'push');gearClick(e,'self');click(e,'gearSell');assert.equal(t.state.money,cash-250);assert(!t.eq.owned.self);assert.equal(t.eq.selected,'push')});
test('locked gear cannot be purchased and insufficient funds are rejected',()=>{const e=environment(source,starter()),t=e.t;gearClick(e,'tractor');assert(!t.eq.owned.tractor);assert.equal(t.state.money,500);gearClick(e,'self');assert(t.eq.owned.self);gearClick(e,'trim');assert(!t.eq.owned.trim);assert.equal(t.state.money,0)});
test('all four upgrade paths stop at 10, cost deducted; fuel and wear maintenance',()=>{const e=environment(source,rich()),t=e.t;gearClick(e,'push');for(const k of ['speed','width','efficiency','durability']){for(let i=1;i<10;i++){const b=e.document.querySelector('[data-up="'+k+'"]'),price=Number(b.textContent.replace('$','')),cash=t.state.money;b.click();assert.equal(t.gear()[k],i+1);assert.equal(t.state.money,cash-price)}assert(e.document.querySelector('[data-up="'+k+'"]').disabled)}let cash=t.state.money;t.gear().fuel=40;t.gear().wear=50;click(e,'refuel');click(e,'service');assert.equal(t.gear().fuel,100);assert.equal(t.gear().wear,0);assert.equal(t.state.money,cash-30-40);assert(t.gearScore('push',t.property)>0);t.gear().fuel=0;assert.equal(t.gearScore('push',t.property),0)});
test('all five service purchases cost $250 and transport size eligibility',()=>{const fixture=rich();for(const k of ['blower','snow','planter','irrigation'])fixture.equipment.owned[k]={speed:1,width:1,efficiency:1,durability:1,fuel:100,wear:0};const e=environment(source,fixture),t=e.t;const cost=t.state.money;for(const k of ['mow','leaves','snow','plant','water']){el(e,'quickServiceBuy').value=k;t.buyContract(true);assert.equal(t.contracts.at(-1).service,k)}assert.equal(t.state.money,cost-1250);for(const size of ['Small','Medium','Large']){const c=t.newContract(false,size);assert.equal(c.size,size);assert(t.eligible(c));assert(c.w<=640&&c.h<=380)}delete t.eq.owned.worktruck;assert(t.eligible(t.newContract(false,'Small')));assert(!t.eligible(t.newContract(false,'Large')));assert.equal(new Set(t.contracts.map(c=>c.id)).size,t.contracts.length)});
test('dropping contracts retains customer history and prevents last playable job loss',()=>{const e=environment(source,rich()),t=e.t;el(e,'quickServiceBuy').value='mow';t.buyContract(true);const c=t.contracts.at(-1);c.visits=1;c.revenue=123;c.visitLog=[{number:1,at:'2026-01-01',earned:123}];t.dropContract(c.id);assert(c.droppedAt);assert.equal(c.revenue,123);assert.equal(c.visitLog.length,1);t.refreshContracts();assert.match(el(e,'historyTotals').textContent,/2 customers/);t.dropContract(t.contracts[0].id);assert(!t.contracts[0].droppedAt)});
test('all-dropped or unworkable valid save recovers starter job without deleting history',()=>{for(const type of ['dropped','wrong equipment']){const v=rich();if(type==='dropped')v.company.portfolio[0].droppedAt='2026-01-01';else v.company.portfolio[0].service='snow';const e=environment(source,v);assert.equal(e.t.contracts.length,2);assert.equal(e.t.contracts[0].surname,v.company.portfolio[0].surname);assert(e.t.playableContract(e.t.property));assert.equal(e.t.property.service,'mow')}});
test('employee hiring, training, assignment and specialization',()=>{const e=environment(source,rich()),t=e.t;let cash=t.state.money;click(e,'hire');assert.equal(t.biz.workers,1);assert.equal(t.state.money,cash-350);t.renderCrew();const worker=t.crew[0],old=t.crewRate(worker,t.property);el(e,'crewPanel').querySelector('button').click();assert.equal(worker.speed,1);assert(t.crewRate(worker,t.property)>old);const selects=el(e,'crewPanel').querySelectorAll('select');selects[1].value='mow';selects[1].onchange();assert.equal(worker.specialty,'mow');assert(t.crewRate(worker,t.property)>old);assert(t.crewLevel(worker)>=1)});
test('HQ expansion steps and 50-worker cap; managers max three',()=>{const e=environment(source,rich()),t=e.t;for(let stage=1;stage<=3;stage++){const cash=t.state.money,price=[0,1500,25000,100000][stage];click(e,'expand');assert.equal(t.biz.hq,stage);assert.equal(t.state.money,cash-price)}assert(el(e,'expand').disabled);for(let i=0;i<4;i++)click(e,'hireManager');assert.equal(t.growth.managers,3);assert(el(e,'hireManager').disabled);assert.equal(max.t.biz.workers,50);assert(el(max,'hire').disabled)});
test('HQ interaction button stays INTERACT and all four booths work',()=>{const e=environment(source,rich()),t=e.t;t.visitHQ();t.condition();assert.equal(el(e,'touchMow').textContent,'INTERACT');t.hqAction();for(let i=0;i<4;i++){t.openBooth(i);assert.equal(t.openBoothIndex,i);assert(!el(e,'boothOverlay').hidden);t.closeBooth();assert(el(e,'boothOverlay').hidden)}t.leaveHQ();t.condition();assert.match(el(e,'touchMow').textContent,/MOW|AUTO/)});
test('daily login and achievement claims do not double-pay',()=>{const e=environment(source,rich()),t=e.t;t.renderRewards();const before=t.state.money;const b=el(e,'rewardPanel').querySelector('button');b.click();const after=t.state.money;assert(after>before);el(e,'rewardPanel').querySelector('button').click();assert.equal(t.state.money,after);const ach=Array.from(el(e,'achievementPanel').querySelectorAll('button')).find(b=>!b.disabled);assert(ach);ach.click();const count=Object.keys(t.rewards.claimed).length;assert.equal(count,1)});
test('prestige confirms twice, backs up and preserves cosmetics and preferences',()=>{const e=environment(source),t=e.t;t.rewards.claimed={...prestigeClaims};t.updateHUD();e.answer=false;click(e,'prestige');assert.equal(e.reloads,0);e.answer=true;click(e,'prestige');assert.equal(e.reloads,1);const saved=JSON.parse(e.storage.get(primary)),backup=JSON.parse(e.storage.get('crossroads-backups-v1'));assert.equal(saved.company.money,500);assert.equal(saved.company.workers,0);assert.equal(saved.company.growth.prestige,1);assert.equal(saved.company.cosmetics.seeds,t.cosmetics.seeds);assert.equal(saved.equipment,null);assert(backup.some(v=>v.company.workers===50))});
test('save failure message persists and saving can recover',()=>{const e=environment(source,rich());e.storageDenied=true;e.t.save();assert.match(el(e,'saveStatus').textContent,/Save failed/);el(e,'saveRecovery').dispatchEvent(new e.window.Event('toggle'));assert.match(el(e,'saveStatus').textContent,/Save failed/);e.storageDenied=false;e.t.save();assert.match(el(e,'saveStatus').textContent,/Last saved/)});
test('diagnostic includes version/device and notes, excludes company state',()=>{const e=environment(source,rich());el(e,'reportNotes').value='Test report';const r=e.t.diagnosticReport();const version=e.document.querySelector('.brand p').textContent.split(' · ')[0].slice(1);assert(r.includes('Version: '+version));assert.match(r,/QA Browser/);assert.match(r,/Test report/);assert(!r.includes('500000'));assert(!r.includes('Test0'))});
test('valid older preferences and malformed pathological imports',()=>{const v=rich();v.polish={unknownFutureKey:true};v.ui.quality='future';const e=environment(source,v);assert.equal(e.t.settings.quality,'auto');const bad=rich();bad.company.portfolio[0].w=1e20;assert(!e.t.validSnapshot(bad));bad.company.portfolio[0].w=400;bad.company.workers=Number.MAX_SAFE_INTEGER;assert(!e.t.validSnapshot(bad))});
test('movement and mowing use fuel, increase wear and clear tiles',()=>{const e=environment(source,rich()),t=e.t;el(e,'loadingScreen').hidden=true;gearClick(e,'push');const g=t.state.grass.find(g=>g.x>150&&g.y>200);t.state.player.x=g.x+10;t.state.player.y=g.y+10;t.state.keys.ArrowRight=true;t.state.mowHeld=true;for(let i=0;i<10;i++)e.frame(40);assert(t.gear().fuel<100);assert(t.gear().wear>0);assert(t.cutCount>0)});
test('all five seasonal jobs complete and credit history, gross and XP',()=>{for(const [service,id,mult] of [['mow','push',1],['leaves','blower',2],['snow','snow',2.5],['plant','planter',3],['water','irrigation',4]]){const v=rich();v.company.portfolio[0].service=service;v.equipment.owned[id]={speed:1,width:1,efficiency:1,durability:1,fuel:100,wear:0};const e=environment(source,v),t=e.t;el(e,'loadingScreen').hidden=true;assert.equal(t.property.service,service);assert.equal(t.service(t.property)[1],mult);assert(t.gearScore(t.eq.selected,t.property)>0);const money=t.state.money,xp=t.biz.xp,c=t.contracts[0];for(const g of t.state.grass)t.cutGrass(g);e.frame(40);assert.equal(c.visits,1);assert.equal(c.visitLog.length,1);assert.equal(t.state.money-money,c.revenue);assert.equal(t.biz.xp,xp+35);assert.match(el(e,'jobNotice').textContent,/Received/)}});
test('browser storage denied at boot still allows gameplay and shows warning',()=>{const e=environment(source,null,false,true);assert.equal(e.t.state.money,500);assert(e.t.state.grass.length>0);assert.match(el(e,'saveStatus').textContent,/Save failed/);e.storageDenied=false;e.t.save();assert.match(el(e,'saveStatus').textContent,/Last saved/)});
// Use the real Three.js scene graph, not a mock pose function, to verify the operator sits on the actual seat.
function assertSeated(actor){
 const body=actor.getObjectByName('operator'),seat=actor.getObjectByName('rider-seat');
 assert(body&&seat);assert.equal(body.position.z,seat.position.z);
 assert(Math.abs(body.position.y+.9-(seat.position.y+.125))<1e-8);
 for(let j=0;j<2;j++){assert.equal(body.getObjectByName('operator-leg-'+j).rotation.x,Math.PI/2);assert(body.getObjectByName('operator-arm-'+j).rotation.x>1)}
 assert.equal(body.children.filter(o=>o.name==='seated-lower-leg'&&o.visible).length,4);
}
function assertWalking(actor){
 const body=actor.getObjectByName('operator');assert.equal(body.position.y,0);assert.equal(body.position.z,0);assert.notEqual(body.getObjectByName('operator-leg-0').rotation.x,Math.PI/2);assert.equal(body.children.filter(o=>o.name==='seated-lower-leg'&&o.visible).length,0);
}
const rideIds=['ride','zero','commercial','tractor'];
for(const id of rideIds)test(id+' operator remains seated while idle and moving',()=>{
 const e=environment(source,rich());e.finishBoot();e.t.eq.selected=id;e.t.draw();
 const actor=e.scene.getObjectByName('player-actor');assertSeated(actor);e.advance(80);e.t.state.player.x+=10;e.t.draw();assertSeated(actor);
 e.t.eq.selected='push';e.t.draw();assertWalking(actor);assert(!actor.getObjectByName('rider-seat'));
 e.t.eq.selected='self';e.t.draw();assertWalking(actor);
});
test('employee riding mower uses a seat and restores walking when reassigned',()=>{
 const e=environment(source,rich());e.finishBoot();e.t.draw();
 const p=e.t.state.player,w={x:p.x,y:p.y,dir:0,employee:{gear:'ride'}};e.t.workers.push(w);
 for(const id of rideIds){w.employee.gear=id;e.t.draw();const actor=e.scene.getObjectByName('employee-actor');assert(actor.visible);assertSeated(actor);e.advance(80);w.x+=.5;e.t.draw();assertSeated(actor)}
 w.employee.gear='push';e.t.draw();const actor=e.scene.getObjectByName('employee-actor');assertWalking(actor);assert(!actor.getObjectByName('rider-seat'));
});
test('2D fallback can render all riding mowers, then switch back to push',()=>{const e=environment(source,rich(),false);for(const id of [...rideIds,'push','self']){e.t.eq.selected=id;e.t.draw();assert.equal(e.t.engine,null)}});

function transportFixture(){const f=rich();for(const k of ['truck','worktruck','fleet','trailer','bigtrailer'])delete f.equipment.owned[k];return f}
function companyModels(scene){const out=[];scene.traverse(o=>{if(o.name==='company-truck')out.push(o)});return out}
test('truck purchases update company preview and parked 3D model through all four tiers',()=>{
 const e=environment(source,transportFixture()),t=e.t;e.finishBoot();
 const initialGear=t.eq.selected,tiers=['usedtruck','truck','worktruck','fleet'],prices=[0,5000,30000,75000],lengths=[],models=[];
 for(let i=0;i<tiers.length;i++){const id=tiers[i],cash=t.state.money;if(i){el(e,'transport').querySelector('[data-transport="'+id+'"]').click();assert.equal(t.state.money,cash-prices[i]);assert(t.eq.owned[id])}
  t.draw();const modelsAtJob=companyModels(e.scene);assert.equal(modelsAtJob.length,1);const truck=modelsAtJob[0];models.push(truck);assert.equal(truck.userData.truckTier,id);assert.equal(t.truckStage(),id);
  assert.equal(el(e,'hqPreview').querySelector('[data-truck]').getAttribute('data-truck'),id);assert.equal(el(e,'transport').querySelectorAll('svg.transport-thumb').length,6);
  lengths.push(truck.getObjectByName('truck-body').geometry.parameters.depth);assert.equal(truck.children.filter(x=>x.name==='truck-wheel').length,id==='fleet'?6:4);
  if(id==='worktruck'||id==='fleet')assert(truck.getObjectByName('truck-toolbox'));if(id==='fleet')assert(truck.getObjectByName('fleet-rack'));
 }
 assert.equal(new Set(models).size,4);assert(lengths.every((x,i)=>i===0||x>lengths[i-1]));assert.equal(t.eq.selected,initialGear);
});
test('fleet upgrade and paint propagate to HQ, job truck and menu, and save reload retains ownership',()=>{
 const f=transportFixture();f.equipment.owned.fleet={...f.equipment.owned.push};const e=environment(source,f),t=e.t;e.finishBoot();
 t.cosmetics.seeds=100;const paint=e.document.querySelector('[data-pk="vehicle"][data-pv="ocean"]');assert(paint);paint.click();t.draw();
 assert.equal(companyModels(e.scene)[0].getObjectByName('truck-body').material.color.getHex(),0x3498db);
 assert.match(el(e,'hqPreview').innerHTML,/#3498db/);assert.match(el(e,'transport').innerHTML,/#3498db/);
 t.visitHQ();t.draw();const trucks=companyModels(e.scene);assert.equal(trucks.length,2);assert(trucks.every(m=>m.userData.truckTier==='fleet'&&m.getObjectByName('truck-body').material.color.getHex()===0x3498db));
 t.save();const reloaded=environment(source,JSON.parse(e.storage.get(primary)));assert.equal(reloaded.t.truckStage(),'fleet');assert.equal(reloaded.t.personal.vehicle,'ocean');
});
test('commercial trailer remains parked behind truck and loads track job completion',()=>{
 const f=transportFixture();f.equipment.owned.truck={...f.equipment.owned.push};f.equipment.owned.bigtrailer={...f.equipment.owned.push};const e=environment(source,f),t=e.t;e.finishBoot();t.draw();const job=e.scene.getObjectByName('job-transport'),truck=job.getObjectByName('company-truck'),trailer=job.getObjectByName('company-trailer');assert(trailer);assert(trailer.position.z<truck.position.z);assert.equal(trailer.userData.trailerTier,'bigtrailer');assert.equal(t.trailerStage(),'bigtrailer');
 for(const g of t.state.grass.slice(0,20))t.cutGrass(g);t.draw();for(const g of [truck,trailer]){const load=g.getObjectByName('transport-load');assert(load.visible);assert(Math.abs(load.scale.y-t.cutCount/t.state.grass.length)<1e-9);assert(Math.abs(load.position.y-load.userData.height*load.scale.y/2-load.userData.floor)<1e-9)}
});
test('2D transport fallback renders each tier and owned trailer without errors',()=>{
 const e=environment(source,transportFixture(),false);for(const id of ['usedtruck','truck','worktruck','fleet']){e.t.eq.owned[id]={...e.t.eq.owned.push};e.t.eq.owned.bigtrailer={...e.t.eq.owned.push};e.t.draw();assert.equal(e.t.truckStage(),id)}
});
test('collection garage is available at every HQ stage; walk through entrance and return to original job',()=>{
 const e=environment(source,rich()),t=e.t;const player={...t.state.player},active=t.state.active;
 for(let stage=0;stage<4;stage++){
  t.biz.hq=stage;t.visitHQ();const p=t.hqPlan(),g=t.garagePlan();assert(g.left>400+p.bw/2);assert(!t.hqBlocked(g.x,g.front+35,p,false));assert(t.hqBlocked(g.x,g.front-30,p,false));
  t.hqPosition.x=g.x;t.hqPosition.y=g.front+35;t.hqAction();assert(t.hqGarage&&!t.hqInside);assert.equal(el(e,'hqLocation').textContent,'Vehicle collection garage');assert.equal(el(e,'hqDoor').hidden,true);
  t.state.keys.ArrowUp=true;for(let i=0;i<90;i++)t.moveHQ(.04);t.state.keys.ArrowUp=false;assert(t.hqPosition.y<g.front-400);assert.equal(t.hqPosition.x,g.x);
  assert(t.hqBlocked(g.x,g.back-1,p,false));for(const bay of t.garageSlots())assert(t.hqBlocked(bay.x,bay.y,p,false));
  click(e,'garageCollection');assert(!el(e,'garageOverlay').hidden);const y=t.hqPosition.y;t.state.keys.ArrowDown=true;t.moveHQ(.04);assert.equal(t.hqPosition.y,y);click(e,'garageClose');
  click(e,'garageDoor');assert(!t.hqGarage);assert(t.hqPosition.y>g.front);click(e,'hqDoor');assert(t.hqInside);t.openBooth(2);assert.equal(t.openBoothIndex,2);t.closeBooth();click(e,'hqReturn');assert(!t.hqVisit);assert.equal(t.state.active,active);assert.deepEqual({...t.state.player},player);
 }
});
test('21 fixed bays have accurate owned / unowned models, numbered inventory, and no cash cost',()=>{
 const e=environment(source,transportFixture()),t=e.t;const cash=t.state.money;e.finishBoot();t.visitHQ();t.draw();const exterior=e.scene.getObjectByName('collection-garage-exterior');assert(exterior.visible);assert(exterior.children.length>10);
 click(e,'garageDoor');t.draw();const interior=e.scene.getObjectByName('collection-garage-interior');assert(interior.visible&&!exterior.visible);assert.equal(interior.children.filter(x=>x.name==='collection-bay').length,21);const bays=interior.children.filter(x=>x.name==='collection-bay');assert.equal(new Set(bays.map(b=>b.userData.id)).size,21);
 for(const b of bays){assert.equal(b.userData.owned,!!t.eq.owned[b.userData.id]);assert.equal(!!b.getObjectByName('collection-model'),b.userData.owned)}
 click(e,'garageCollection');assert.equal(el(e,'garageList').children.length,21);assert.equal(el(e,'garageSummary').textContent,t.garageCount()+' / 21 collected');assert.equal(t.state.money,cash);click(e,'garageClose');
 const original=interior.children.find(x=>x.name==='collection-bay');t.draw();assert.equal(interior.children.find(x=>x.name==='collection-bay'),original);
});
test('garage updates immediately after vehicle and equipment purchases and resale; ownership survives reload',()=>{
 const e=environment(source,transportFixture()),t=e.t;e.finishBoot();t.visitHQ();click(e,'garageDoor');t.draw();const bay=id=>e.scene.getObjectByName('collection-garage-interior').children.find(n=>n.userData.id===id);
 assert(!bay('truck').userData.owned);el(e,'transport').querySelector('[data-transport="truck"]').click();gearClick(e,'self');t.draw();assert(bay('truck').getObjectByName('company-truck'));assert(bay('self').getObjectByName('collection-model'));click(e,'garageCollection');assert.equal(el(e,'garageList').querySelector('[data-item="truck"]').dataset.owned,'true');click(e,'garageClose');
 gearClick(e,'self');click(e,'gearSell');t.draw();assert(!bay('self').getObjectByName('collection-model'));t.save();
 const r=environment(source,JSON.parse(e.storage.get(primary)));assert(r.t.garageSlots().find(x=>x.id==='truck').owned);assert(!r.t.garageSlots().find(x=>x.id==='self').owned);
});
test('fully collected garage uses every equipment model, all graphics presets, paint, and expansion safely',()=>{
 const e=environment(source,rich()),t=e.t;for(const o of t.garageSlots())t.eq.owned[o.id]={...t.eq.owned.push};e.finishBoot();t.visitHQ();click(e,'garageDoor');const x=t.hqPosition.x;click(e,'expand');t.moveHQ(0);assert(t.hqPosition.x>x);assert.equal(t.hqPosition.x,t.garagePlan().x);
 for(const mode of ['low','medium','high','auto']){t.setMode(mode);t.draw();const interior=e.scene.getObjectByName('collection-garage-interior');assert.equal(interior.children.filter(x=>x.name==='collection-bay').length,21);assert(interior.children.filter(x=>x.name==='collection-bay').every(x=>x.getObjectByName('collection-model').children.length));assert(t.engine);assert.equal(t.garageCount(),21)}
 const interior=e.scene.getObjectByName('collection-garage-interior'),find=id=>interior.children.find(n=>n.userData.id===id);let fleet=find('fleet').getObjectByName('collection-model');assert.equal(fleet.children.length,2);t.personal.vehicle='blue';t.draw();assert.notEqual(find('fleet').getObjectByName('collection-model'),fleet);
});
test('garage works in 2D fallback and is not saved as a new gameplay state',()=>{
 const e=environment(source,rich(),false),t=e.t;t.visitHQ();t.draw();click(e,'garageDoor');t.draw();assert(t.hqGarage);assert.equal(t.engine,null);click(e,'garageCollection');assert.equal(el(e,'garageList').children.length,21);t.save();const v=JSON.parse(e.storage.get(primary));assert(!('garage' in v.company));const r=environment(source,v,false);assert(!r.t.hqGarage);assert.equal(r.t.garageCount(),t.garageCount());t.leaveHQ();assert(el(e,'garageOverlay').hidden);
});
test('all 21 inventory items have unique illustrated cards, labels and separated shops',()=>{
 const e=environment(source,rich()),t=e.t;const transport=Array.from(el(e,'transport').querySelectorAll('.catalog-item')),gear=Array.from(el(e,'equipmentShop').querySelectorAll('.catalog-item')),cards=[...transport,...gear];assert.equal(transport.length,6);assert.equal(gear.length,15);assert.equal(new Set(cards.map(c=>c.dataset.item)).size,21);assert.equal(new Set(cards.map(c=>c.querySelector('svg').innerHTML)).size,21);for(const c of cards){const svg=c.querySelector('svg');assert.equal(svg.dataset.preview,c.dataset.item);assert(svg.getAttribute('aria-label').includes('preview'));assert(c.querySelector('strong').textContent);assert(c.querySelector('button').getAttribute('aria-label'));assert(svg.querySelectorAll('path,rect,circle').length>4);assert.equal(c.dataset.owned,String(!!t.eq.owned[c.dataset.item]))}for(const c of transport){assert(c.querySelector('[data-transport]'));assert(!c.querySelector('[data-gear]'))}for(const c of gear)assert(c.querySelector('[data-gear]'));
 const utility=el(e,'transport').querySelector('[data-item="trailer"] svg'),commercial=el(e,'transport').querySelector('[data-item="bigtrailer"] svg');assert(utility.querySelector('[data-trailer="trailer"]'));assert(commercial.querySelector('[data-trailer="bigtrailer"]'));assert(commercial.querySelectorAll('circle').length>utility.querySelectorAll('circle').length);
});
test('equipment card purchase, ownership, equip, resale and upgrade controls stay synchronized',()=>{
 const e=environment(source,rich()),t=e.t,card=id=>el(e,'equipmentShop').querySelector('[data-item="'+id+'"]');gearClick(e,'push');const cash=t.state.money;assert.equal(card('push').dataset.equipped,'true');assert.equal(card('self').querySelector('button').textContent,'$500');gearClick(e,'self');assert.equal(t.state.money,cash-500);assert.equal(card('self').dataset.equipped,'true');assert.equal(card('push').querySelector('button').textContent,'Equip');assert.match(el(e,'equipmentManageLabel').textContent,/Self-propelled/);assert.match(el(e,'gearSell').textContent,/\$250/);gearClick(e,'push');assert.equal(t.state.money,cash-500);gearClick(e,'self');assert.equal(t.state.money,cash-500);assert.equal(t.eq.selected,'self');click(e,'gearSell');assert.equal(t.state.money,cash-250);assert.equal(card('self').querySelector('button').textContent,'$500');assert.equal(t.eq.selected,'push');assert(el(e,'gearSell').disabled);
});
test('equipment catalog reflects level changes, paint colors and stable rendering',()=>{
 const e=environment(source,starter()),t=e.t,card=id=>el(e,'equipmentShop').querySelector('[data-item="'+id+'"]');assert.match(card('tractor').textContent,/Unlocks at Lv 20/);gearClick(e,'tractor');assert.match(el(e,'equipmentMessage').textContent,/Locked: requires level 20/);assert.equal(t.state.money,500);const before=card('tractor');t.updateHUD();assert.equal(card('tractor'),before);t.biz.xp=2000;t.updateHUD();assert.doesNotMatch(card('tractor').textContent,/Unlocks/);gearClick(e,'tractor');assert.match(el(e,'equipmentMessage').textContent,/Need/);t.cosmetics.mower='ocean';t.updateHUD();assert.match(card('push').querySelector('svg').innerHTML,/#3498db/);assert.match(card('tractor').querySelector('svg').innerHTML,/#3498db/);assert.match(card('skid').querySelector('svg').innerHTML,/#f1b72b/);
});
function surfaceFixture(service,gear,size='Small',hill=true){const f=rich(),[w,h]=size==='Large'?[640,380]:size==='Medium'?[560,340]:[400,260];Object.assign(f.company.portfolio[0],{service,size,w,h,hill,tags:'drive walk hill pool trees garden fence'});f.equipment.owned[gear]={...f.equipment.owned.push};return f}
function instanceScale(m,i){const matrix=new T.Matrix4();m.getMatrixAt(i,matrix);const v=new T.Vector3();v.setFromMatrixScale(matrix);return v}
function waterColor(m,i){const a=m.geometry.attributes.color;return new T.Color(a.getX(i*24),a.getY(i*24),a.getZ(i*24)).getHex()}
function instanceColor(m,i){const c=new T.Color();m.getColorAt(i,c);return c.getHex()}
test('irrigation dry and wet tiles use high-contrast colors and persistent droplet markers in every graphics mode',()=>{
 const e=environment(source,surfaceFixture('water','irrigation')),t=e.t;e.finishBoot();const g=t.state.grass[0],other=t.state.grass[1];t.draw();const d=t.surfacePalette.dry,w=t.surfacePalette.wet;assert.notEqual(d,w);assert.equal(t.surfaceColor(g),d);const get=n=>e.scene.getObjectByName(n);
 assert.equal(get('work-surface-blades').count,0);assert.equal(e.scene.children.filter(m=>m.name==='neighborhood-tree-trunk').length,8);assert(e.scene.children.filter(m=>m.name==='neighborhood-tree-trunk').every(m=>m.position.x< -30||m.position.x>(100+t.property.w-400)/10));assert.equal(instanceScale(get('irrigation-markers'),g.index).x,0);assert.equal(waterColor(get('irrigation-surface'),g.index),d);
 t.cutGrass(g);t.cutGrass(g);assert.equal(t.cutCount,1);for(const q of ['low','medium','high','auto']){t.setMode(q);t.draw();assert.equal(waterColor(get('irrigation-surface'),g.index),w);assert.equal(waterColor(get('irrigation-surface'),other.index),d);assert.equal(instanceScale(get('irrigation-markers'),g.index).x,1);assert.equal(instanceScale(get('irrigation-markers'),other.index).x,0);assert.equal(get('work-surface-blades').count,0)}
 t.updateHUD();t.condition();assert.equal(el(e,'progressLabel').textContent,'Area irrigated');assert.equal(el(e,'surfaceLegend').dataset.service,'water');assert(!el(e,'surfaceLegend').hidden);assert.equal(el(e,'touchMow').textContent,'WATER');
});
test('all snow contract sizes use perfectly flat paved work areas, no pools or lawns, and preserve existing payment and metadata',()=>{
 for(const size of ['Small','Medium','Large']){const fixture=surfaceFixture('snow','plow',size),e=environment(source,fixture),t=e.t,original=t.contracts[0];assert.equal(original.hill,true);assert.match(original.tags,/pool/);assert.equal(t.property.hill,false);assert.equal(t.property.tags,'Flat paved concrete');assert.equal(t.property.pay,Math.round(original.pay*2.5));assert.equal(t.property.size,size);assert.equal(t.areas.length,1);assert.equal(t.areas[0].kind,'drive');assert.equal(t.areas[0].solid,false);for(const g of t.state.grass)assert.equal(t.terrain(g.x+10,g.y+10),0);
 e.finishBoot();t.draw();const get=n=>e.scene.getObjectByName(n);const cover=get('snow-cover'),tiles=get('work-surface-tiles'),g=t.state.grass[0];assert(cover.visible);assert.equal(e.scene.children.filter(m=>m.name==='neighborhood-tree-trunk').length,8);assert(e.scene.children.filter(m=>m.name==='neighborhood-tree-trunk').every(m=>m.position.x< -30||m.position.x>(100+t.property.w-400)/10));assert.equal(cover.count,t.state.grass.length);assert(instanceScale(cover,g.index).y>0);assert.equal(get('work-surface-blades').count,0);assert(!get('irrigation-markers').visible);t.cutGrass(g);t.draw();assert.equal(instanceScale(cover,g.index).y,0);assert(instanceScale(cover,1).y>0);assert.equal(t.surfaceColor(g),t.surfacePalette.concrete);const color=new T.Color();tiles.getColorAt(g.index,color);assert(Math.abs(color.r-color.g)<.08&&Math.abs(color.g-color.b)<.1);t.updateHUD();t.condition();assert.equal(el(e,'touchMow').textContent,'CLEAR');assert.equal(el(e,'progressLabel').textContent,'Snow cleared');assert.match(el(e,'jobDesc').textContent,/Flat concrete/);t.save();const saved=JSON.parse(e.storage.get(primary)).company.portfolio[0];assert.equal(saved.hill,true);assert.equal(saved.tags,original.tags);assert.equal(saved.pay,original.pay);
 }
});
test('switching between irrigation, snow and mowing clears old surface effects and preserves normal grass rendering',()=>{
 const f=surfaceFixture('water','irrigation');f.equipment.owned.snow={...f.equipment.owned.push};f.company.portfolio.push({...f.company.portfolio[0],id:2,surname:'SnowTest',service:'snow',pay:100},{...f.company.portfolio[0],id:3,surname:'MowTest',service:'mow',pay:75});const e=environment(source,f),t=e.t;e.finishBoot();t.draw();assert(e.scene.getObjectByName('irrigation-markers').visible);t.cutGrass(t.state.grass[0]);t.draw();const switchJob=name=>Array.from(el(e,'jobOffers').querySelectorAll('.offer')).find(b=>b.textContent.includes(name)).click();switchJob('SnowTest');t.draw();assert.equal(t.property.service,'snow');assert.equal(t.cutCount,0);assert(!e.scene.getObjectByName('irrigation-markers').visible);assert(e.scene.getObjectByName('snow-cover').visible);switchJob('MowTest');t.draw();assert.equal(t.property.service,'mow');assert(!e.scene.getObjectByName('snow-cover').visible);assert(!e.scene.getObjectByName('irrigation-markers').visible);assert(e.scene.getObjectByName('work-surface-blades').count>0);assert(el(e,'surfaceLegend').hidden);
});
test('2D fallback renders dry and watered markers and snow concrete without grass colors',()=>{
 for(const [service,gear] of [['water','irrigation'],['snow','snow']]){const e=environment(source,surfaceFixture(service,gear),false),t=e.t;t.cutGrass(t.state.grass.find(g=>g.x>140&&g.y>100));t.draw();assert.equal(t.engine,null);const col=k=>'#'+t.surfacePalette[k].toString(16).padStart(6,'0');for(const k of service==='water'?['dry','wet','waterMark']:['concrete','concreteSeam'])assert(e.fallbackColors.has(col(k)),k+' rendered');}
});
test('irrigation mesh follows hill without overlapping tiles, and markers stay above terrain during motion',()=>{
 const e=environment(source,surfaceFixture('water','irrigation')),t=e.t;e.finishBoot();t.draw();
 const scene=e.scene,m=scene.getObjectByName('irrigation-surface'),a=m.geometry.attributes.position,marker=scene.getObjectByName('irrigation-markers'),mat=new T.Matrix4();
 assert(m.visible);assert.equal(scene.getObjectByName('work-surface-tiles').count,0);assert.equal(a.count,t.state.grass.length*24);
 for(let i=0;i<a.count;i++){const x=a.getX(i)*10+400,y=a.getZ(i)*10+240;assert(Math.abs(a.getY(i)-(Math.max(.09,t.terrain(x,y))+.16))<.0001)}
 // Traverse a straight, open segment, and compare speed before and after watering.
 const g=t.state.grass.find(g=>g.y>100&&g.y<240&&[0,20,40,60].every(d=>t.grassAt(g.x+10,g.y+10+d)));assert(g);
 t.state.player.x=g.x+10;t.state.player.y=g.y+10;t.state.mowHeld=true;t.state.keys.ArrowDown=true;
 const distances=[];let previous=t.cutCount;for(let i=0;i<20;i++){const y=t.state.player.y;e.frame(33.3);distances.push((t.state.player.y-y)*(1+t.terrain(t.state.player.x,y)*.12));assert(t.cutCount>=previous);previous=t.cutCount;assert.equal(m.geometry.attributes.position,a)}
 assert(t.cutCount>0);assert(distances.filter(d=>d>0).length>10);const speeds=distances.filter(d=>d>0);assert(Math.max(...speeds)-Math.min(...speeds)<.05,'constant watering pace across dry and watered tiles');
 for(const g of t.state.grass.filter(g=>g.cut)){assert.equal(waterColor(m,g.index),t.surfacePalette.wet);marker.getMatrixAt(g.index,mat);const h=new T.Vector3().setFromMatrixPosition(mat).y;for(const dx of [3,10,17])for(const dy of [3,10,17])assert(h>Math.max(.09,t.terrain(g.x+dx,g.y+dy))+.16)}
});
test('only two simultaneous touch contacts change camera zoom; cancellation and third finger safely rebase',()=>{
 const e=environment(source,rich()),t=e.t,v=el(e,'game3d');
 const fire=(type,id,x,y,pointerType='touch')=>{const ev=new e.window.Event(type,{cancelable:true});Object.assign(ev,{pointerId:id,clientX:x,clientY:y,pointerType});v.dispatchEvent(ev)};
 fire('pointerdown',1,100,100);fire('pointermove',1,120,100);fire('pointerup',1,120,100);fire('pointerdown',2,120,100);fire('pointerup',2,120,100);v.dispatchEvent(new e.window.Event('dblclick'));assert.equal(t.zoom,1);
 fire('pointerdown',1,100,100);fire('pointerdown',2,200,100);fire('pointermove',2,230,100);assert(t.zoom<1);const z=t.zoom;
 fire('pointerdown',3,300,100);fire('pointermove',2,240,100);assert.equal(t.zoom,z);fire('pointerup',3,300,100);fire('pointermove',2,220,100);assert(t.zoom>z);const z2=t.zoom;
 fire('pointercancel',2,220,100);fire('pointermove',1,80,100);assert.equal(t.zoom,z2);fire('pointerup',1,80,100);
 fire('pointerdown',4,100,100,'mouse');fire('pointerdown',5,200,100,'mouse');fire('pointermove',5,250,100,'mouse');assert.equal(t.zoom,z2);
 assert.match(source,/html,body\{overscroll-behavior:none;touch-action:manipulation/);
});
function personalClick(e,k,v){const b=e.document.querySelector('[data-pk="'+k+'"][data-pv="'+v+'"]');assert(b);b.click();assert.equal(e.t.personal[k],v)}
function namedCount(scene,name){let count=0;scene.traverse(o=>{if(o.name===name)count++});return count}
test('all headquarters decorations are distinct actual world models, at all four HQ stages, and purchased upgrades do not double-charge',()=>{
 const e=environment(source,rich()),t=e.t;t.cosmetics.seeds=1000;e.finishBoot();t.visitHQ();
 for(let stage=0;stage<4;stage++){t.biz.hq=stage;for(const [decor,cost,name,count] of [['plain',0,'hq-standard-shrub',2],['flowers',25,'hq-flower',24],['trees',40,'hq-shade-tree-trunk',2],['sign',60,'hq-tall-sign-post',2]]){
 const before=t.cosmetics.seeds;personalClick(e,'decor',decor);assert.equal(t.cosmetics.seeds,before-(stage===0?cost:0));t.draw();
 const d=e.scene.getObjectByName('hq-decoration');assert(d&&d.userData.decor===decor);assert.equal(namedCount(d,name),count);
 assert(e.scene.getObjectByName('hq-company-fascia'));assert.equal(!!d.getObjectByName('hq-tall-sign'),decor==='sign');if(decor==='sign'){const tall=d.getObjectByName('hq-tall-sign');assert(tall.position.y>4);assert(tall.userData.companyName===t.personal.name);assert(tall.position.z>e.scene.getObjectByName('hq-company-fascia').position.z);assert(d.getObjectByName('hq-tall-sign-back'))}
 if(decor!=='flowers')assert.equal(namedCount(d,'hq-flower'),0);if(decor!=='trees')assert.equal(namedCount(d,'hq-shade-tree-trunk'),0);
 }}
 t.save();const r=environment(source,JSON.parse(e.storage.get(primary)));assert.equal(r.t.personal.decor,'sign');assert.deepEqual(Array.from(r.t.personal.owned.decor),['flowers','trees','sign']);r.finishBoot();r.t.visitHQ();r.t.draw();assert(r.scene.getObjectByName('hq-tall-sign'));
});
test('permanent company name and all four logos update every HQ and garage sign and stay visible during travel',()=>{
 const e=environment(source,rich()),t=e.t;t.cosmetics.seeds=1000;e.finishBoot();t.visitHQ();personalClick(e,'decor','sign');el(e,'personalName').value='A Very Long Crossroads Landscaping Name';click(e,'saveName');const name=t.personal.name;
 for(const [id,emoji] of [['leaf','🌿'],['tree','🌳'],['sun','☀️'],['mountain','⛰️']]){personalClick(e,'logo',id);t.draw();for(const sign of ['hq-company-fascia','hq-company-back','hq-tall-sign','hq-tall-sign-back','garage-company-fascia']){const o=e.scene.getObjectByName(sign);assert(o,sign);assert.equal(o.userData.companyName,name);assert.equal(o.userData.companyLogo,id)}
 assert.equal(el(e,'hqBrandName').textContent,name);assert.equal(el(e,'hqBrandLogo').textContent,emoji);assert(!el(e,'hqTravelBar').hidden);click(e,'hqDoor');t.draw();const inside=e.scene.getObjectByName('hq-company-interior');assert.equal(inside.userData.companyName,name);assert.equal(inside.userData.companyLogo,id);assert(!el(e,'hqTravelBar').hidden);click(e,'hqDoor');click(e,'garageDoor');t.draw();assert.equal(e.scene.getObjectByName('garage-company-interior').userData.companyLogo,id);assert(!el(e,'hqTravelBar').hidden);click(e,'garageDoor')}
 t.save();const r=environment(source,JSON.parse(e.storage.get(primary)));assert.equal(r.t.personal.name,name);assert.equal(r.t.personal.logo,'mountain');t.leaveHQ();assert(el(e,'hqTravelBar').hidden);
});
test('all 16 hair and skin tone combinations appear on the job-site and HQ avatar, including in garage, with unique hair silhouettes',()=>{
 const e=environment(source,rich()),t=e.t;e.finishBoot();const tones={warm:0xe9b58c,light:0xf5d0ae,tan:0xc58c60,deep:0x825437},hair={cap:[0xdde8c8,'cap-brim'],short:[0x493125,'short-sideburn'],blond:[0xd6ad55,'blond-sweep'],long:[0x302522,'long-back']};
 const model=(actor,skin,style)=>{assert(actor);assert.equal(actor.getObjectByName('operator-head').material.color.getHex(),tones[skin]);for(let i=0;i<2;i++)assert.equal(actor.getObjectByName('operator-arm-'+i).material.color.getHex(),tones[skin]);assert.equal(actor.getObjectByName('operator-hair').material.color.getHex(),hair[style][0]);const details=actor.getObjectByName('operator-hair-detail');assert.equal(details.userData.style,style);assert(details.getObjectByName(hair[style][1]));};
 for(const skin of Object.keys(tones)){personalClick(e,'skin',skin);for(const style of Object.keys(hair)){personalClick(e,'hair',style);t.draw();model(e.scene.getObjectByName('player-actor'),skin,style);t.visitHQ();t.draw();model(e.scene.getObjectByName('hq-player-actor'),skin,style);click(e,'garageDoor');t.draw();model(e.scene.getObjectByName('hq-player-actor'),skin,style);t.leaveHQ();t.draw()}}
 assert.equal(e.document.querySelector('[data-pv="long"] svg circle').getAttribute('fill'),'#825437');t.save();const r=environment(source,JSON.parse(e.storage.get(primary)));r.finishBoot();r.t.draw();model(r.scene.getObjectByName('player-actor'),'deep','long');
});
test('all uniform colors and accessories appear on job and HQ models, including riding pose and all graphics presets',()=>{
 const e=environment(source,rich()),t=e.t;t.cosmetics.seeds=1000;e.finishBoot();gearClick(e,'tractor');personalClick(e,'skin','tan');personalClick(e,'hair','long');
 const colors={classic:0x328e68,navy:0x345b91,crimson:0xb33b43,cream:0xe9d8b4},hat={none:0,sun:2,red:2,glasses:2};for(const [i,mode] of ['low','medium','high','auto'].entries()){t.setMode(mode);const uniform=Object.keys(colors)[i],accessory=Object.keys(hat)[i];personalClick(e,'uniform',uniform);personalClick(e,'hat',accessory);t.draw();let a=e.scene.getObjectByName('player-actor');assertSeated(a);assert.equal(a.getObjectByName('operator-uniform').material.color.getHex(),colors[uniform]);assert.equal(a.getObjectByName('operator-accessory').children.length,hat[accessory]);t.visitHQ();t.draw();a=e.scene.getObjectByName('hq-player-actor');assert.equal(a.getObjectByName('operator-uniform').material.color.getHex(),colors[uniform]);assert.equal(a.getObjectByName('operator-accessory').children.length,hat[accessory]);assert.equal(a.getObjectByName('operator-leg-0').rotation.x,0);t.leaveHQ()}
 t.save();const r=environment(source,JSON.parse(e.storage.get(primary)));assert.equal(r.t.personal.uniform,'cream');assert.equal(r.t.personal.hat,'glasses')
});
test('2D fallback honors all four skin tones, hair and uniforms at jobs and headquarters plus each HQ decoration',()=>{
 const e=environment(source,rich(),false),t=e.t;t.cosmetics.seeds=1000;const colors=['#e9b58c','#f5d0ae','#c58c60','#825437'],hair=['#dde8c8','#493125','#d6ad55','#302522'],uniform=['#328e68','#345b91','#b33b43','#e9d8b4'];
 for(let i=0;i<4;i++){personalClick(e,'skin',['warm','light','tan','deep'][i]);personalClick(e,'hair',['cap','short','blond','long'][i]);personalClick(e,'uniform',['classic','navy','crimson','cream'][i]);e.fallbackColors.clear();t.draw();for(const c of [colors[i],hair[i],uniform[i]])assert(e.fallbackColors.has(c),c);t.visitHQ();personalClick(e,'decor',['plain','flowers','trees','sign'][i]);e.fallbackColors.clear();t.draw();for(const c of [colors[i],hair[i],uniform[i],['#397a45','#e95b9a','#397a45','#244b3b'][i]])assert(e.fallbackColors.has(c),c);assert(!el(e,'hqTravelBar').hidden);t.leaveHQ()}
});
function assertRain(e,shown,audible=shown){const t=e.t;assert.equal(!el(e,'rainLayer').hidden,shown);assert.equal(t.rainCount>0,shown);assert.equal(t.rainTarget>0,audible);assert.equal(t.rainGain.value>0,audible)}
test('rain begins and ends with the rendered effects and dedicated audio on every graphics mode',()=>{
 const e=environment(source,rich()),t=e.t;e.finishBoot();t.unlockAudio();t.draw();assert.equal(t.weather(),'Clear');assertRain(e,false);assert.equal(t.ambientGain.value,0);
 e.advance(180005);assert.equal(t.weather(),'Rain');for(const mode of ['low','medium','high','auto']){t.setMode(mode);const prev=e.rainStrokes;t.draw();assertRain(e,true);assert(e.rainStrokes>prev);assert(t.rainCount>=34);assert(t.rainGain.calls.some(a=>a[0]==='target'&&a[1]>0))}
 t.settings.batterySaver=true;t.draw();assertRain(e,true);e.advance(90000);t.draw();assert.equal(t.weather(),'Clear');assertRain(e,false);assert.equal(t.rainGain.calls.at(-1)[0],'set');assert.equal(t.rainGain.calls.at(-1)[1],0);e.advance(90000);t.draw();assert.equal(t.weather(),'Wind');assertRain(e,false);assert(t.ambientGain.value>0)
});
test('rain follows the player between jobs, outdoor HQ, office, collection garage and back',()=>{
 const e=environment(source,rich()),t=e.t;e.finishBoot();t.unlockAudio();e.advance(180005);t.draw();assertRain(e,true);
 t.visitHQ();t.draw();assertRain(e,true);click(e,'hqDoor');assertRain(e,false);t.draw();assertRain(e,false);click(e,'hqDoor');t.draw();assertRain(e,true);
 click(e,'garageDoor');assertRain(e,false);t.draw();assertRain(e,false);click(e,'garageDoor');t.draw();assertRain(e,true);t.leaveHQ();t.draw();assertRain(e,true)
});
test('rain remains visible when muted, but audio stops instantly when covered or backgrounded',()=>{
 const e=environment(source,rich()),t=e.t;e.finishBoot();t.unlockAudio();e.advance(180005);t.draw();assertRain(e,true);
 const n=el(e,'environmentVol');n.value=0;n.oninput();assertRain(e,true,false);n.value=50;n.oninput();assertRain(e,true,true);
 click(e,'historyOpen');assertRain(e,false);e.frame();assertRain(e,false);click(e,'historyClose');t.draw();assertRain(e,true);
 e.hide();assertRain(e,false);assert.equal(t.audioState,'suspended');e.advance(90000);e.show();t.draw();assertRain(e,false);assert.equal(t.weather(),'Clear')
});
test('autumn rain has blue moving rain streaks rather than leaf particles, winter stays rain-free, 2D fallback is synchronized',()=>{
 for(const [service,gear,phase,expected] of [['leaves','blower',3,'Rain'],['snow','snow',2,'Snow'],['water','irrigation',2,'Rain']]){const e=environment(source,surfaceFixture(service,gear),false),t=e.t;e.finishBoot();t.unlockAudio();e.advance(phase*90000+5);t.draw();assert.equal(t.weather(),expected);assertRain(e,expected==='Rain');if(expected==='Rain'){assert(e.rainStrokes>0);t.visitHQ();t.draw();assertRain(e,true);click(e,'hqDoor');assertRain(e,false);t.leaveHQ()}}
});
test('company preview sign displays saved name, long names and escaped special characters',()=>{
 const e=environment(source,rich()),t=e.t;const decor=el(e,'companyCustom').querySelector('[data-pv="sign"]');t.cosmetics.seeds=10000;decor.click();
 for(const name of ['Alex Lawn','Crossroads Landscaping & Garden Services','<script> & "Lawn"']){el(e,'personalName').value=name;click(e,'saveName');const sign=el(e,'hqPreview').querySelector('[data-company-sign]');assert(sign);assert.equal(sign.getAttribute('aria-label'),name.slice(0,40));assert.equal(sign.textContent,name.slice(0,40));assert(!sign.querySelector('script'));assert(!sign.textContent.includes('COMPANY'))}
});
test('legacy riders retain automation, new riders require purchase, and flags are validated',()=>{
 const f=rich(),e=environment(source,f,false),t=e.t;assert(t.eq.owned.tractor.autoWork);assert(t.eq.owned.tractor.autoEnabled);assert(!t.eq.owned.push.autoWork);gearClick(e,'ride');assert(!t.gear().autoWork);assert(!t.autoMower());click(e,'autoWorkUpgrade');assert(t.autoMower());click(e,'autoWorkUpgrade');assert(!t.autoMower());t.save();const saved=JSON.parse(e.storage.get(primary));assert.equal(saved.equipment.owned.ride.autoWork,true);assert.equal(saved.equipment.owned.ride.autoEnabled,false);const re=environment(source,saved,false);assert.equal(re.t.eq.owned.ride.autoEnabled,false);saved.equipment.owned.ride.autoWork='yes';assert(!t.validSnapshot(saved));
});
test('each of fifteen equipment items supports its own $250 purchase and free toggles',()=>{
 const f=rich();f.company.money=1000000;f.company.xp=10000;f.equipment.owned.tractor.autoWork=false;f.equipment.owned.tractor.autoEnabled=false;const e=environment(source,f,false),t=e.t;
 for(const id of ['push','planter','trim','blower','self','hedge','ride','snow','zero','commercial','plow','tractor','irrigation','skid','excavator']){gearClick(e,id);assert.equal(t.eq.selected,id);const cash=t.state.money,profit=t.growth.profit;assert.equal(el(e,'autoWorkUpgrade').textContent,'$250');click(e,'autoWorkUpgrade');assert.equal(t.state.money,cash-250);assert.equal(t.growth.profit,profit-250);assert(t.gear().autoWork);assert(t.isMowing(true));assert(!t.isMowing(false));click(e,'autoWorkUpgrade');assert(!t.isMowing(true));assert(t.gear().autoWork);click(e,'autoWorkUpgrade');assert(t.isMowing(true));assert.equal(t.state.money,cash-250)}
 assert(!t.eq.owned.worktruck.autoWork);t.save();assert(t.validSnapshot(JSON.parse(e.storage.get(primary))));
});
test('automatic work rejects insufficient funds and never drains fuel while stationary',()=>{
 const e=environment(source,rich(),false),t=e.t;el(e,'loadingScreen').hidden=true;gearClick(e,'push');t.state.money=249;t.condition();assert(el(e,'autoWorkUpgrade').disabled);click(e,'autoWorkUpgrade');assert(!t.gear().autoWork);assert.equal(t.state.money,249);t.state.money=250;t.condition();click(e,'autoWorkUpgrade');assert.equal(t.state.money,0);const fuel=t.gear().fuel,wear=t.gear().wear,cut=t.cutCount;e.frame(40);e.frame(40);assert.equal(t.gear().fuel,fuel);assert.equal(t.gear().wear,wear);assert.equal(t.cutCount,cut);t.visitHQ();t.condition();assert.equal(el(e,'touchMow').textContent,'INTERACT');
});
test('automatic work clears all five compatible services only while moving, manual work still available',()=>{
 for(const [service,id] of [['mow','push'],['leaves','blower'],['snow','snow'],['plant','planter'],['water','irrigation']]){const e=environment(source,surfaceFixture(service,id),false),t=e.t;el(e,'loadingScreen').hidden=true;gearClick(e,id);const g=t.state.grass.find(g=>g.y>100&&g.y<240&&[0,20,40,60].every(d=>t.grassAt(g.x+10,g.y+10+d)));assert(g);t.state.player.x=g.x+10;t.state.player.y=g.y+10;t.state.keys.ArrowDown=true;e.frame(33);assert.equal(t.cutCount,0);click(e,'autoWorkUpgrade');for(let i=0;i<5;i++)e.frame(33);assert(t.cutCount>0,service);assert(t.gear().fuel<100);assert.equal(el(e,'touchMow').textContent,'AUTO');click(e,'autoWorkUpgrade');assert(!t.isMowing(true));t.state.mowHeld=true;assert(t.isMowing(true));t.state.mowHeld=false;}
});
test('seeded surface is terrain-following, stable while moving and visible in all quality modes',()=>{
 const e=environment(source,surfaceFixture('plant','planter')),t=e.t;e.finishBoot();t.draw();const get=n=>e.scene.getObjectByName(n),m=get('planting-surface'),mark=get('planting-markers'),a=m.geometry.attributes.position;
 assert(m.visible);assert.equal(get('work-surface-tiles').count,0);assert.equal(get('work-surface-blades').count,0);assert.equal(a.count,t.state.grass.length*24);
 for(let i=0;i<a.count;i++){const x=a.getX(i)*10+400,y=a.getZ(i)*10+240;assert(Math.abs(a.getY(i)-(Math.max(.09,t.terrain(x,y))+.16))<.0001)}
 const g=t.state.grass.find(g=>g.y>100&&g.y<240&&[0,20,40,60].every(d=>t.grassAt(g.x+10,g.y+10+d)));assert(g);assert.equal(waterColor(m,g.index),t.surfacePalette.plantDry);assert.equal(instanceScale(mark,g.index).x,0);t.state.player.x=g.x+10;t.state.player.y=g.y+10;t.state.mowHeld=true;t.state.keys.ArrowDown=true;for(let i=0;i<20;i++){e.frame(33);assert.equal(m.geometry.attributes.position,a)}assert(t.cutCount>0);
 for(const q of ['low','medium','high','auto']){t.setMode(q);t.draw();for(const g of t.state.grass){assert.equal(waterColor(m,g.index),g.cut?t.surfacePalette.plantDone:t.surfacePalette.plantDry);assert.equal(instanceScale(mark,g.index).x,g.cut?1:0)}}
 assert.equal(el(e,'surfaceDoneLabel').textContent,'Seeded');assert.equal(el(e,'progressLabel').textContent,'Area planted');assert.equal(el(e,'touchMow').textContent,'PLANT');
});
test('planting fallback uses both colors and distinct seed marks; switching services clears them',()=>{
 const f=surfaceFixture('plant','planter');f.equipment.owned.irrigation={...f.equipment.owned.push};f.company.portfolio.push({...f.company.portfolio[0],id:2,surname:'WaterNext',service:'water',pay:100},{...f.company.portfolio[0],id:3,surname:'MowNext',service:'mow',pay:75});const e=environment(source,f,false);e.t.cutGrass(e.t.state.grass[0]);e.t.draw();for(const k of ['plantDry','plantDone','seedMark'])assert(e.fallbackColors.has('#'+e.t.surfacePalette[k].toString(16).padStart(6,'0')));
 const a=environment(source,f);a.finishBoot();a.t.draw();assert(a.scene.getObjectByName('planting-markers').visible);const switchJob=name=>Array.from(el(a,'jobOffers').querySelectorAll('.offer')).find(b=>b.textContent.includes(name)).click();switchJob('WaterNext');a.t.draw();assert(!a.scene.getObjectByName('planting-markers'));assert(a.scene.getObjectByName('irrigation-markers').visible);switchJob('MowNext');a.t.draw();assert(!a.scene.getObjectByName('irrigation-markers').visible);
});
function starFixture(stars=12){const f=rich();f.company.growth={prestige:stars};return f}
function starClick(e,id){el(e,'prestigeShop').querySelector('[data-star-item="'+id+'"]').click()}
test('existing prestige count retroactively awards one star each, and insufficient stars cannot purchase',()=>{
 for(const count of [0,1,2,5,12]){const e=environment(source,starFixture(count),false),t=e.t;assert.equal(t.starBalance(),count);assert.equal(t.personal.prestigeOwned.length,0);assert.equal(el(e,'prestigeShop').querySelector('[data-star-item="penguin"]').disabled,count<2);assert.equal(el(e,'prestigeShop').querySelector('[data-star-item="christmas"]').disabled,count<5);if(count<2){starClick(e,'penguin');assert.equal(t.starBalance(),count);assert.equal(t.personal.outfit,'standard')}}
});
test('all star items cost exactly 2, 5 and 5, can be equipped again for free, and survive reload',()=>{
 const e=environment(source,starFixture(),false),t=e.t,cash=t.state.money,seeds=t.cosmetics.seeds;starClick(e,'penguin');assert.equal(t.starBalance(),10);starClick(e,'christmas');assert.equal(t.starBalance(),5);starClick(e,'lunar');assert.equal(t.starBalance(),0);assert.equal(t.personal.festival,'lunar');assert.equal(t.personal.outfit,'penguin');assert.equal(t.state.money,cash);assert.equal(t.cosmetics.seeds,seeds);assert.equal(t.growth.prestige,12);starClick(e,'christmas');assert.equal(t.personal.festival,'christmas');starClick(e,'christmas');assert.equal(t.personal.festival,'none');starClick(e,'penguin');assert.equal(t.personal.outfit,'standard');starClick(e,'penguin');starClick(e,'lunar');assert.equal(t.starBalance(),0);t.save();const s=JSON.parse(e.storage.get(primary)),re=environment(source,s,false);assert.equal(re.t.starBalance(),0);assert.equal(re.t.personal.outfit,'penguin');assert.equal(re.t.personal.festival,'lunar');assert.equal(re.t.personal.prestigeOwned.length,3);
});
test('prestige increments stars exactly once, preserves owned premium cosmetics and creates backup',()=>{
 const f=starFixture(7);f.company.hq=3;const e=environment(source,f,false),t=e.t;t.rewards.claimed={...prestigeClaims};t.updateHUD();starClick(e,'penguin');starClick(e,'christmas');assert.equal(t.starBalance(),0);e.answer=false;click(e,'prestige');assert.equal(e.reloads,0);e.answer=true;click(e,'prestige');assert.equal(e.reloads,1);const next=JSON.parse(e.storage.get(primary));assert.equal(next.company.growth.prestige,8);const re=environment(source,next,false);assert.equal(re.t.starBalance(),1);assert.equal(re.t.personal.outfit,'penguin');assert.equal(re.t.personal.festival,'christmas');assert.equal(re.t.personal.prestigeOwned.length,2);assert(JSON.parse(e.storage.get('crossroads-backups-v1')).some(v=>v.company.growth.prestige===7));
});
test('premium save validation rejects duplicates, invalid ids, overspending and unowned active cosmetics',()=>{
 const e=environment(source,starFixture(2),false),t=e.t;for(const bad of [{prestigeOwned:['penguin','penguin']},{prestigeOwned:['christmas']},{prestigeOwned:['unknown']},{prestigeOwned:[],outfit:'penguin'},{prestigeOwned:[],festival:'christmas'},{prestigeOwned:'penguin'}]){const f=starFixture(2);f.company.personal=bad;assert(!t.validSnapshot(f))}assert(t.validSnapshot(starFixture(2)));starClick(e,'penguin');assert(t.validSnapshot(t.snapshot()));
});
test('original penguin suit is player only, remains seated on riding mowers and restores all prior appearance',()=>{
 const e=environment(source,starFixture()),t=e.t;e.finishBoot();t.draw();const p=e.scene.getObjectByName('player-actor'),before=t.personal.hair;starClick(e,'penguin');t.draw();assert(p.getObjectByName('penguin-costume').visible);assert(!p.getObjectByName('operator-hair').visible);assert.equal(p.getObjectByName('operator-uniform').material.color.getHex(),0x243b49);t.eq.selected='tractor';t.draw();assertSeated(p);starClick(e,'penguin');t.draw();assert(!p.getObjectByName('penguin-costume').visible);assert.equal(t.personal.hair,before);assert(p.getObjectByName('operator-hair').visible);t.visitHQ();starClick(e,'penguin');t.draw();assert(e.scene.getObjectByName('penguin-costume').visible);t.leaveHQ();
});
test('Christmas and Chinese New Year decorate house, streets and every HQ stage; switching clears old decor',()=>{
 const e=environment(source,starFixture()),t=e.t;e.finishBoot();t.draw();let root=e.scene.getObjectByName('property-festival');assert.equal(root.children.length,0);
 for(const id of ['christmas','lunar']){starClick(e,id);for(const quality of ['low','medium','high','auto']){t.setMode(quality);t.draw();root=e.scene.getObjectByName('property-festival');assert.equal(root.userData.theme,id);assert(root.children.filter(o=>o.name==='festival-light').length>20);assert(root.children.some(o=>o.name==='festival-light'&&o.position.z<0));assert(root.children.some(o=>o.name==='festival-light'&&o.position.z>0));assert(root.children.find(o=>o.name==='festival-light').material.isMeshBasicMaterial)}for(let stage=0;stage<4;stage++){t.biz.hq=stage;t.visitHQ();t.draw();const h=e.scene.getObjectByName('hq-festival');assert(h.visible);assert.equal(h.userData.theme,id);assert(h.children.length>20);t.leaveHQ()}t.draw()}starClick(e,'lunar');t.draw();assert.equal(e.scene.getObjectByName('property-festival').children.length,0);
});
test('2D fallback shows penguin and each festive palette on properties and HQ',()=>{
 const e=environment(source,starFixture(),false),t=e.t;starClick(e,'penguin');starClick(e,'christmas');t.draw();for(const c of ['#243b49','#fff7e3','#edab4f','#e94c52','#50cc77'])assert(e.fallbackColors.has(c),c);starClick(e,'lunar');t.draw();assert(e.fallbackColors.has('#ef343c'));assert(e.fallbackColors.has('#ffcd5b'));t.visitHQ();t.draw();assert.equal(t.engine,null);
});
test('AUTO remains on action button when paused; repeat taps resume without shopping on all five services',()=>{
 for(const [service,id,label] of [['mow','push','MOW'],['leaves','blower','BLOW'],['snow','snow','CLEAR'],['plant','planter','PLANT'],['water','irrigation','WATER']]){const e=environment(source,surfaceFixture(service,id),false),t=e.t;el(e,'loadingScreen').hidden=true;gearClick(e,id);click(e,'autoWorkUpgrade');const btn=el(e,'touchMow'),money=t.state.money;assert.equal(btn.textContent,'AUTO');assert.equal(btn.getAttribute('aria-pressed'),'true');const tap=()=>{const down=new e.window.Event('pointerdown',{bubbles:true,cancelable:true});Object.defineProperty(down,'pointerId',{value:1});btn.dispatchEvent(down);assert(!t.state.touch.mow);const up=new e.window.Event('pointerup');Object.defineProperty(up,'pointerId',{value:1});btn.dispatchEvent(up);btn.click()};tap();assert.equal(btn.textContent,'AUTO');assert.equal(btn.getAttribute('aria-pressed'),'false');assert(btn.classList.contains('auto-paused'));assert(t.gear().autoWork&&t.gear().autoEnabled);assert(!t.gear().autoActive);assert(!t.isMowing(true));assert.equal(t.state.money,money);assert.equal(el(e,'autoWorkUpgrade').textContent,'Disable');const saved=JSON.parse(e.storage.get(primary)).equipment.owned[id];assert(saved.autoWork&&saved.autoEnabled&&!saved.autoActive);const g=t.state.grass.find(g=>g.y>100&&g.y<240&&[0,20,40,60].every(d=>t.grassAt(g.x+10,g.y+10+d)));assert(g);t.state.player.x=g.x+10;t.state.player.y=g.y+10;t.state.keys.ArrowDown=true;const fuel=t.gear().fuel,wear=t.gear().wear,cut=t.cutCount;for(let i=0;i<5;i++)e.frame(33);assert.equal(t.gear().fuel,fuel);assert.equal(t.gear().wear,wear);assert.equal(t.cutCount,cut);tap();assert.equal(btn.textContent,'AUTO');assert.equal(btn.getAttribute('aria-pressed'),'true');assert(!btn.classList.contains('auto-paused'));assert(t.isMowing(true));for(let i=0;i<5;i++)e.frame(33);assert(t.gear().fuel<fuel);assert(t.cutCount>cut);tap();t.visitHQ();t.condition();assert.equal(btn.textContent,'INTERACT');assert(!btn.hasAttribute('aria-pressed'));t.leaveHQ();t.condition();assert.equal(btn.textContent,'AUTO');assert.equal(btn.getAttribute('aria-pressed'),'false');click(e,'autoWorkUpgrade');assert.equal(btn.textContent,label);assert(!t.gear().autoEnabled);const down=new e.window.Event('pointerdown',{bubbles:true,cancelable:true});Object.defineProperty(down,'pointerId',{value:2});btn.dispatchEvent(down);assert(t.state.touch.mow);const up=new e.window.Event('pointerup');Object.defineProperty(up,'pointerId',{value:2});btn.dispatchEvent(up);assert(!t.state.touch.mow);}
});
test('paused automation is per equipment, persists on reload, and safely migrates legacy enabled settings',()=>{
 const f=rich();f.equipment.owned.push.autoWork=true;f.equipment.owned.push.autoEnabled=true;const e=environment(source,f,false),t=e.t;gearClick(e,'push');assert(t.gear().autoActive);click(e,'touchMow');assert(t.gear().autoEnabled&&!t.gear().autoActive);gearClick(e,'tractor');assert(t.gear().autoActive);gearClick(e,'push');assert(t.gear().autoEnabled&&!t.gear().autoActive);t.save();const saved=JSON.parse(e.storage.get(primary));const re=environment(source,saved,false);gearClick(re,'push');assert(re.t.gear().autoEnabled&&!re.t.gear().autoActive);assert.equal(el(re,'touchMow').textContent,'AUTO');assert.equal(el(re,'touchMow').getAttribute('aria-pressed'),'false');click(re,'touchMow');assert(re.t.gear().autoActive);saved.equipment.owned.push.autoActive='yes';assert(!t.validSnapshot(saved));
});
test('prestige strictly exceeds 75% achievement completion',()=>{const e=environment(source,starter(),false),t=e.t;t.biz.hq=3;t.biz.xp=4900;const keys=Object.keys(prestigeClaims).filter(k=>!k.startsWith('level'));for(const k of keys.slice(0,32))t.rewards.claimed[k]=true;t.updateHUD();assert(t.prestigeCompletion()<=75);assert(!t.canPrestige());click(e,'prestige');assert.equal(e.reloads,0);for(const k of keys)t.rewards.claimed[k]=true;t.updateHUD();assert(t.prestigeCompletion()>75);assert(t.canPrestige())});
test('history sorts all seasons and retains dropped contracts',()=>{const e=environment(source,rich(),false),t=e.t;t.contracts.splice(0,t.contracts.length,...['snow','water','leaves','plant','mow'].map((service,i)=>({...t.newContract(true),id:i+1,surname:'Customer'+i,service,...(i===0?{droppedAt:'2026-01-01'}:{})})));select(e,'historySort','season');const rows=[...el(e,'contractList').querySelectorAll('.history-entry')];assert.deepEqual(rows.map(r=>r.querySelector('.history-meta').textContent.split(' · ')[0]),['Spring','Spring','Summer','Autumn','Winter']);assert.match(rows[4].textContent,/Dropped/);click(e,'historyOpen');assert.equal(el(e,'historyOverlay').hidden,false);assert.equal(el(e,'boothOverlay').inert,true);click(e,'historyClose');assert.equal(el(e,'boothOverlay').inert,false)});
test('large customer history is lazy, paged, and does not delay completion popup construction',()=>{
 const f=rich(),c=f.company.portfolio[0];c.visits=5500;c.revenue=660000;c.visitLog=Array.from({length:5500},(_,i)=>({number:i+1,at:new Date(1700000000000+i*15000).toISOString(),earned:120}));
 const e=environment(source,f,false),t=e.t;el(e,'loadingScreen').hidden=true;
 assert.equal(el(e,'contractList').querySelectorAll('.history-visit').length,0);
 for(const g of t.state.grass)t.cutGrass(g);e.frame(40);
 assert(!el(e,'testAdOverlay').hidden);assert.equal(el(e,'testAdTitle').textContent,'Double your rewards?');assert.equal(el(e,'contractList').querySelectorAll('.history-visit').length,0);
 assert.equal(JSON.parse(e.storage.get(primary)).company.portfolio[0].visitLog.length,5501);
 click(e,'testAdCancel');click(e,'historyOpen');assert.equal(el(e,'contractList').querySelectorAll('.history-visit').length,0);const det=el(e,'contractList').querySelector('.history-entry details');det.open=true;det.dispatchEvent(new e.window.Event('toggle'));assert.equal(det.querySelectorAll('.history-visit').length,100);assert.match(det.querySelector('.history-visit').textContent,/^#5501/);det.querySelector('.history-more').click();assert.equal(det.querySelectorAll('.history-visit').length,200);assert.equal(t.contracts[0].visitLog.length,5501);click(e,'historyClose');assert.equal(el(e,'contractList').children.length,0);
});
test('Company tab exposes Prestige, both gates required, 20% additive bonus per prestige and safe reset',()=>{
 const f=starFixture(3),e=environment(source,f,false),t=e.t;assert(el(e,'prestigeCompany').disabled);assert.match(el(e,'prestigeCompanyStatus').textContent,/Corporate HQ.*level 50/);assert.match(el(e,'prestigeCompanyStatus').textContent,/60%/);t.biz.hq=3;t.biz.xp=4800;t.updateHUD();assert(el(e,'prestigeCompany').disabled);t.biz.xp=4900;t.updateHUD();assert(el(e,'prestigeCompany').disabled);t.rewards.claimed={...prestigeClaims};t.updateHUD();assert(!el(e,'prestigeCompany').disabled);assert(!el(e,'prestige').disabled);assert.match(el(e,'prestigeCompanyStatus').textContent,/Ready/);const bonus=t.growthBonus();t.growth.prestige++;assert(Math.abs(t.growthBonus()-bonus-.2)<1e-9);t.growth.prestige--;e.answer=false;click(e,'prestigeCompany');assert.equal(e.reloads,0);e.answer=true;click(e,'prestigeCompany');assert.equal(e.reloads,1);const saved=JSON.parse(e.storage.get(primary));assert.equal(saved.company.growth.prestige,4);assert.equal(saved.company.money,500);assert.equal(saved.company.hq,0);
});
test('all five services assign best usable equipment, reassignment responds instantly to purchase, condition and resale',()=>{
 const f=rich(),base=f.company.portfolio[0],fresh=f.equipment.owned.push;f.company.workers=5;f.company.contracts=4;f.company.portfolio=['mow','leaves','snow','plant','water'].map((service,i)=>({...base,id:i+1,surname:'Crew'+i,service}));f.company.crew=f.company.portfolio.map(c=>({xp:0,speed:0,efficiency:0,handling:0,specialty:'all',manual:String(c.id),job:null,gear:null,progress:0}));for(const id of ['self','ride','zero','commercial','snow','plow','blower','planter','irrigation'])f.equipment.owned[id]={...fresh};const e=environment(source,f,false),t=e.t;t.dispatch();for(const c of t.contracts)assert.equal(t.crew.find(w=>w.job===c.id).gear,t.bestGear(c));assert.equal(t.crew[0].gear,'tractor');assert.equal(t.crew[2].gear,'plow');gearClick(e,'plow');t.gear().fuel=0;t.dispatch();assert.equal(t.crew[2].gear,'snow');click(e,'refuel');assert.equal(t.crew[2].gear,'plow');click(e,'gearSell');assert.equal(t.crew[2].gear,'snow');gearClick(e,'plow');assert.equal(t.crew[2].gear,'plow');gearClick(e,'push');assert.equal(t.crew[0].gear,'tractor');assert.equal(t.crew[1].gear,'blower');assert.equal(t.crew[3].gear,'planter');assert.equal(t.crew[4].gear,'irrigation');
});
test('employee models match player equipment geometry for every seasonal tool and mower, in all graphics presets',()=>{
 const e=environment(source,rich()),t=e.t;e.finishBoot();t.draw();const p=t.state.player,w={x:p.x,y:p.y,dir:0,employee:{gear:'push'}};t.workers.push(w);
 for(const id of ['push','self','ride','zero','commercial','tractor','blower','snow','plow','planter','irrigation']){w.employee.gear=id;for(const mode of ['low','medium','high','auto']){t.setMode(mode);t.draw();const a=e.scene.getObjectByName('employee-actor'),m=a.children.find(o=>o.userData.equipment===id);assert(a.visible);assert(m,id+' model exists');assert.equal(m.userData.equipment,id);assert(m.children.length>0);if(rideIds.includes(id))assertSeated(a);else assertWalking(a)}}
});
test('2D fallback distinguishes all seasonal employee equipment models by their service-specific colors',()=>{
 for(const [id,color] of [['blower','#f47c25'],['snow','#3679d6'],['plow','#f4b52d'],['planter','#d6ad55'],['irrigation','#2bc6ce'],['self','#35a9e0']]){const e=environment(source,rich(),false),t=e.t,p=t.state.player;t.workers.push({x:p.x,y:p.y,dir:0,employee:{gear:id}});t.draw();assert(e.fallbackColors.has(color),id);assert.equal(t.engine,null)}
});
test('studio signature plays once during splash, honors saved mute and never plays after splash',()=>{
 const f=makeFixture();f.polish={musicVol:35,equipmentVol:30,environmentVol:25,haptics:false};
 const a=environment(source,f,false);assert(!a.t.studioSignaturePlayed);a.t.studioAudioGesture();assert(a.t.studioSignaturePlayed);a.t.studioAudioGesture();assert(a.t.studioSignaturePlayed);
 f.polish.musicVol=0;const muted=environment(source,f,false);muted.t.studioAudioGesture();assert(!muted.t.studioSignaturePlayed);assert(el(muted,'studioSoundHint').hidden);
 f.polish.musicVol=35;const after=environment(source,f,false);after.finishBoot();after.t.studioAudioGesture();assert(!after.t.studioSignaturePlayed);
});
test('Cloverwick upgrades the old default while preserving other names and balances',()=>{
 for(const [before,after] of [['Crossroads Landscaping Tycoon','Cloverwick Landscaping Tycoon'],['Crossroads Family Yards','Crossroads Family Yards']]){
  const f=makeFixture();f.company.personal={name:before,logo:'tree'};
  const e=environment(source,f,false);assert.equal(e.t.personal.name,after);
  assert.equal(el(e,'companyNameDisplay').textContent,after);
  e.t.save();const s=JSON.parse(e.storage.get(primary));
  assert.equal(s.company.personal.name,after);assert.equal(s.company.personal.logo,'tree');
  assert.equal(s.company.money,f.company.money);
 }
});
test('studio branding leaves player company and saved settings unchanged',()=>{
 const f=makeFixture();f.company.personal={name:'My Landscaping',logo:'tree'};f.polish={musicVol:0,equipmentVol:30,environmentVol:25,haptics:false};const e=environment(source,f,false);
 assert.equal(e.t.personal.name,'My Landscaping');assert.equal(e.t.personal.logo,'tree');assert.equal(e.t.polish.musicVol,0);e.t.save();const saved=JSON.parse(e.storage.get(primary));assert.equal(saved.company.personal.name,'My Landscaping');assert.equal(saved.polish.musicVol,0);assert(el(e,'developerAbout').textContent.includes('Developed by VANZ-A Game Design'));
});
test('active lawn resumes from a saved company and pays completed contract only once',()=>{
 const a=environment(source,rich(),false),t=a.t;for(const g of t.state.grass.slice(0,20))t.cutGrass(g);t.state.time=42;t.state.player.x=180;t.state.player.y=150;t.state.player.dir=1;t.save();
 const saved=JSON.parse(a.storage.get(primary));assert.equal(saved.company.activeJob.cut.length,20);const b=environment(source,saved,false),r=b.t;
 assert.equal(r.property.id,saved.company.activeJob.contractId);assert.equal(r.cutCount,20);assert.equal(r.state.time,42);assert.equal(r.state.player.x,180);assert.equal(r.state.player.y,150);assert.equal(r.jobSeeds,saved.company.activeJob.jobSeeds);assert.equal(r.cosmetics.seeds,saved.company.cosmetics.seeds);assert.equal(r.state.money,saved.company.money);assert.equal(r.rewards.tiles,saved.company.rewards.tiles);
 const before=r.biz.jobs;for(const g of r.state.grass)r.cutGrass(g);r.simulateFrame(1000);assert.equal(r.biz.jobs,before+1);const completed=JSON.parse(b.storage.get(primary));assert.equal(completed.company.activeJob,undefined);assert.equal(completed.company.adOffer.name,r.property.surname+" Residence");const c=environment(source,completed,false);assert.equal(c.t.biz.jobs,before+1);assert.equal(c.t.state.money,completed.company.money);
});
test('an unrecoverable lawn protects the original stored save across autosaves and manual writes',()=>{
 const e=environment(source,rich(),false);e.t.save();
 const copy=JSON.parse(e.storage.get(primary));copy.company.activeJob.tileCount++;
 const r=environment(source,copy,false);r.t.save();click(r,'saveNow');r.hide();r.show();
 assert.equal(r.storage.get(primary),JSON.stringify(copy));
 assert(!el(r,'saveWarning').hidden);assert(!el(r,'exportStoredSave').hidden);
 assert(el(r,'manualReceipt').hidden);assert.match(el(r,'launchTitle').textContent,/could not be restored/);
});
test('mowing and the job clock wait until the restored lawn is visible',()=>{
 const e=environment(source,rich(),false);click(e,'hire');e.t.save();
 const saved=JSON.parse(e.storage.get(primary)),r=environment(source,saved,false);
 const a=saved.company.activeJob,t=r.t;assert.equal(t.workers.length,1);
 assert(!el(r,'loadingScreen').hidden);
 for(let i=0;i<100;i++)r.frame(40);
 assert.equal(t.state.time,a.time);assert.equal(t.cutCount,a.cut.length);
 assert.equal(t.jobSeeds,a.jobSeeds);assert.equal(t.cosmetics.seeds,saved.company.cosmetics.seeds);
 assert.equal(el(r,'launchTitle').textContent,'On launch · Lawn restored');
 r.finishBoot();assert(el(r,'loadingScreen').hidden);r.frame(40);r.frame(40);assert(t.state.time<a.time);
});
test('QA employee earns a seed on a live cut, never on hire or zero-time reload',()=>{
 const key='crossroads-adtest-snapshot-v1',fixture=rich();fixture.company.ads={qa:true,playSeconds:0};
 const e=environment(source,fixture,false,false,true),t=e.t;el(e,'loadingScreen').hidden=true;
 const seeds=t.cosmetics.seeds,found=t.rewards.seedsFound;
 click(e,'hire');assert.equal(t.cutCount,0);assert.equal(t.cosmetics.seeds,seeds);
 const worker=t.workers[0],tile=t.state.grass.find(g=>g.height===5);
 assert(worker&&tile);worker.x=tile.x+10;worker.y=tile.y+10;worker.target=tile;
 // Guarantee exactly one successful drop among the tiles in the mower's radius.
 const random=Math.random;let rolls=0;
 try{Math.random=()=>rolls++===0?0:.99;e.frame(40)}finally{Math.random=random}
 assert(tile.cut);assert.equal(t.cosmetics.seeds,seeds+1);assert.equal(t.jobSeeds,1);assert.equal(t.rewards.seedsFound,found+1);
 t.save();const saved=JSON.parse(e.storage.get(key));
 const restored=environment(source,saved,false,false,true,e.time).t;
 assert.equal(restored.cutCount,t.cutCount);assert(restored.state.grass[tile.index].cut);
 assert.equal(restored.cosmetics.seeds,seeds+1);assert.equal(restored.jobSeeds,1);assert.equal(restored.rewards.seedsFound,found+1);
});
test('QA offline employee pays once at the 45-second boundary without harvesting seeds',()=>{
 const key='crossroads-adtest-snapshot-v1',fixture=rich();fixture.company.ads={qa:true,playSeconds:0};
 fixture.company.jobs=0;Object.assign(fixture.company.portfolio[0],{time:45,pay:120});
 const e=environment(source,fixture,false,false,true);click(e,'hire');
 const cash=e.t.state.money,seeds=e.t.cosmetics.seeds;
 const reopen=(prior,seconds)=>environment(source,JSON.parse(prior.storage.get(key)),false,false,true,e.time+seconds*1000);
 const early=reopen(e,44);
 assert.equal(early.t.crew[0].progress,30);assert.equal(early.t.biz.jobs,0);assert.equal(early.t.state.money,cash);
 const paid=reopen(early,45);
 assert.equal(paid.t.crewGross,120);assert.equal(paid.t.crewPayroll,30);
 const again=reopen(paid,45);
 assert.equal(again.t.crewGross,0);assert.equal(again.t.crewPayroll,0);
 for(const {t} of [paid,again]){
  assert.equal(t.state.money,cash+90);assert.equal(t.biz.jobs,1);assert.equal(t.crew[0].xp,35);
  assert.equal(t.contracts[0].visits,1);assert.equal(t.contracts[0].visitLog.length,1);
  assert.equal(t.cosmetics.seeds,seeds);assert.equal(t.jobSeeds,0);assert.equal(t.cutCount,0);
 }
});
test('V1.9.2 rewards double only the last finished contract net and seeds, once',()=>{
 const f=rich();f.company.ads={qa:true,playSeconds:0};const e=environment(source,f,false,false,true),t=e.t;el(e,'loadingScreen').hidden=true;assert(t.adTestMode);assert(!el(e,'adRewards').hidden);assert(!e.storage.has(primary));assert(e.storage.has('crossroads-adtest-snapshot-v1'));
 assert(!el(e,'seedAd'));assert(!el(e,'boostAd'));assert(!t.openTestAd('offer'));
 // Guarantee one seed drop from a work tile, plus unrelated seeds in the wallet.
 const tile=t.state.grass.find(g=>g.height===5);assert(tile);const random=Math.random;try{Math.random=()=>0;t.cutGrass(tile)}finally{Math.random=random}assert.equal(t.jobSeeds,1);t.cosmetics.seeds+=7;
 t.ads.playSeconds=1799;for(const g of t.state.grass)t.cutGrass(g);const seeds=t.jobSeeds,before=t.state.money,seedBalance=t.cosmetics.seeds;e.frame(40);
 assert(!el(e,'testAdOverlay').hidden);assert.match(el(e,'testAdTitle').textContent,/Double your rewards/);assert.equal(el(e,'testAdComplete').textContent,'Watch optional ad');assert(!el(e,'testAdOfferDetails').hidden);assert.equal(el(e,'testAdSeedsBefore').textContent,String(seeds));assert.equal(el(e,'testAdSeedsAfter').textContent,String(seeds*2));
 const net=t.state.money-before;assert(net>0&&seeds>0);assert.equal(el(e,'testAdCashBefore').textContent,'$'+net.toLocaleString());assert.equal(el(e,'testAdCashAfter').textContent,'$'+(net*2).toLocaleString());click(e,'testAdComplete');assert(el(e,'testAdOfferDetails').hidden);assert.match(el(e,'testAdTitle').textContent,/Simulated rewarded/);assert.equal(t.state.money,before+net);assert.equal(t.cosmetics.seeds,seedBalance);click(e,'testAdComplete');assert(el(e,'testAdOverlay').hidden);assert.equal(t.state.money,before+2*net);assert.equal(t.cosmetics.seeds,seedBalance+seeds);assert.equal(Number(el(e,'seedCount').textContent),t.cosmetics.seeds);assert(el(e,'doubleJobAd').hidden);click(e,'testAdComplete');assert.equal(t.state.money,before+2*net);
 t.save();const saved=JSON.parse(e.storage.get('crossroads-adtest-snapshot-v1'));assert(saved.company.ads.qa);assert.equal(saved.company.cosmetics.seeds,seedBalance+seeds);const reopened=environment(source,saved,false,false,true);assert.equal(reopened.t.state.money,saved.company.money);assert.equal(reopened.t.cosmetics.seeds,saved.company.cosmetics.seeds);assert(!reopened.t.openTestAd('offer'));
 t.begin();assert.equal(t.jobSeeds,0);t.ads.playSeconds=1800;for(const g of t.state.grass)t.cutGrass(g);e.frame(40);assert(!el(e,'testAdOverlay').hidden);assert.match(el(e,'testAdTitle').textContent,/Between-job/);assert(t.ads.lastInterstitial>=1800);click(e,'testAdCancel');assert.match(el(e,'testAdTitle').textContent,/Double your rewards/);click(e,'testAdComplete');const cash=t.state.money,seedTotal=t.cosmetics.seeds;click(e,'testAdCancel');assert.equal(t.state.money,cash);assert.equal(t.cosmetics.seeds,seedTotal);assert(!t.openTestAd('offer'));
 t.begin();t.ads.playSeconds+=899;for(const g of t.state.grass)t.cutGrass(g);e.frame(40);assert.match(el(e,'testAdTitle').textContent,/Double your rewards/);click(e,'testAdCancel');assert(el(e,'testAdOverlay').hidden);
 const normal=environment(source,rich(),false);assert(!normal.t.adTestMode);assert(!el(normal,'adRewards').hidden);assert(!normal.t.openTestAd('offer'));assert(normal.storage.has(primary));assert(!normal.storage.has('crossroads-adtest-snapshot-v1'));
});
test('pending contract reward survives restart, interrupted ad, and claim or skip exactly once',()=>{
 for(const qa of [false,true]){
  const f=rich();f.company.ads={qa,playSeconds:0};const key=qa?'crossroads-adtest-snapshot-v1':primary;
  const e=environment(source,f,false,false,qa),t=e.t;el(e,'loadingScreen').hidden=true;
  const tile=t.state.grass.find(g=>g.height===5),random=Math.random;try{Math.random=()=>0;t.cutGrass(tile)}finally{Math.random=random}
  for(const g of t.state.grass)t.cutGrass(g);e.frame(40);
  const done=JSON.parse(e.storage.get(key)),offer=done.company.adOffer;assert(offer&&offer.net>0&&offer.seeds>0);assert.equal(done.company.activeJob,undefined);
  const reopen=()=>{const r=environment(source,done,false,false,qa);el(r,'loadingScreen').hidden=true;r.t.simulateFrame(1000);assert.equal(r.t.state.done,true);assert.equal(r.t.state.active,false);assert.equal(r.t.state.money,done.company.money);assert.equal(r.t.cosmetics.seeds,done.company.cosmetics.seeds);assert(!el(r,'testAdOverlay').hidden);return r};
  const r=reopen();click(r,'testAdComplete');r.hide();r.show();r.t.simulateFrame(1000);assert.equal(r.t.state.money,done.company.money);assert.equal(el(r,'testAdTitle').textContent,'Double your rewards?');
  const a=reopen();click(a,'testAdComplete');click(a,'testAdComplete');click(a,'testAdComplete');const claimed=JSON.parse(a.storage.get(key));
  assert.equal(claimed.company.adOffer,undefined);assert.equal(claimed.company.money,done.company.money+offer.net);assert.equal(claimed.company.cosmetics.seeds,done.company.cosmetics.seeds+offer.seeds);assert.equal(claimed.company.jobs,done.company.jobs);
  const b=environment(source,claimed,false,false,qa);assert(!b.t.openTestAd('offer'));assert.equal(b.t.state.money,claimed.company.money);
  const c=reopen();click(c,'testAdCancel');const skipped=JSON.parse(c.storage.get(key));assert.equal(skipped.company.adOffer,undefined);assert.equal(skipped.company.money,done.company.money);assert.equal(skipped.company.cosmetics.seeds,done.company.cosmetics.seeds);assert(!environment(source,skipped,false,false,qa).t.openTestAd('offer'));
 }
});
test('scaled working lawn retains exact layout, name and payout across fresh game initialization',()=>{
 const f=rich();f.company.workers=2;f.company.hq=1;f.company.crew=Array.from({length:2},()=>({xp:0,speed:0,efficiency:0,handling:0,specialty:'all',manual:'auto',job:null,gear:null,progress:0}));const e=environment(source,f,false),t=e.t;
 const w=t.property.w,h=t.property.h,pay=t.property.pay,name=t.property.name;assert(w>f.company.portfolio[0].w&&h>f.company.portfolio[0].h);for(const g of t.state.grass.slice(0,20))t.cutGrass(g);t.state.time=42;t.save();
 const saved=JSON.parse(e.storage.get(primary));assert.equal(saved.company.activeJob.layout.w,w);assert.equal(saved.company.activeJob.layout.pay,pay);const r=environment(source,saved,false),rt=r.t;assert.equal(rt.property.w,w);assert.equal(rt.property.h,h);assert.equal(rt.property.pay,pay);assert.equal(rt.property.name,name);assert.equal(saved.company.activeJob.cut.length,20);assert.deepEqual(Array.from(rt.state.grass.filter(g=>g.cut),g=>g.index),saved.company.activeJob.cut);assert.equal(rt.cutCount,20);assert.equal(rt.state.time,42);
 const before=rt.biz.jobs;for(const g of rt.state.grass)rt.cutGrass(g);rt.simulateFrame(1000);const done=JSON.parse(r.storage.get(primary));assert.equal(done.company.jobs,before+1);assert.equal(done.company.adOffer.name,name);assert.equal(done.company.activeJob,undefined);
});
test('medium quality moving shadows follow actors every rendered frame and retain terrain contact',()=>{
 const e=environment(source,rich()),t=e.t;e.finishBoot();t.setMode('medium');t.draw();
 const a=e.scene.getObjectByName('player-actor'),shadow=a.getObjectByName('moving-contact-shadow');assert(shadow.visible);assert(!shadow.castShadow);assert(!a.getObjectByName('operator-uniform').castShadow);assert(shadow.material.transparent);assert.equal(shadow.geometry.attributes.position.count,9);
 const firstX=a.position.x;t.state.player.x+=10;t.draw();assert(a.position.x>firstX);assert(shadow.visible);assert(shadow.geometry.attributes.position.array.every(Number.isFinite));
 t.setMode('high');t.draw();assert(!shadow.visible);assert(a.getObjectByName('operator-uniform').castShadow);
 t.setMode('low');t.draw();assert(shadow.visible);assert(!a.getObjectByName('operator-uniform').castShadow);
});
console.log('GAME:',pass,'passed,',fail,'failed');if(fail)process.exitCode=1;
