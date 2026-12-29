const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(require('node:path').join(__dirname,'..','index.html'),'utf8');
for(const m of source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))if(m[1].trim())new vm.Script(m[1]);
const extract=(start,end)=>source.slice(source.indexOf(start),source.indexOf(end,source.indexOf(start)));
const saveCode=extract("const adTestMode=","  const palettes=");
const persistCode=extract("function persist()","\n");
const offlineCode=extract("const offline=","function persist()");
const batchCode=extract("function runOffline(","function growthBonus(");
const startupCode=extract("saveReady=true;","function refreshBackupChoices()");
const handlers=extract("function refreshBackupChoices()","setInterval(()=>{if(hiddenSince");
const start=Date.UTC(2026,11,4,20);
const fixture=(money=500,savedAt=start)=>({schema:1,company:{
  money,savedAt,ads:{playSeconds:0,lastInterstitial:null,lastSeed:null,lastBoost:null,boostUntil:0,qa:false},jobs:50,xp:2800,workers:2,contracts:1,hq:1,hqVersion:2,day:5,speed:true,wide:false,welcomed:true,
  cosmetics:{seeds:91,owned:{ui:['garden','ocean'],mower:['garden','sunset']},ui:'ocean',mower:'sunset'},
  personal:{name:'Test Company',skin:'warm',hair:'cap',uniform:'navy',hat:'none',vehicle:'factory',logo:'tree',decor:'flowers',owned:{uniform:['navy'],decor:['flowers']}},
  portfolio:[{id:1,surname:'Henderson',size:'Small',w:400,h:260,pay:120,time:110,tags:'drive walk',hill:false,seed:42,visits:1,revenue:120,acquired:'2026-11-01',service:'mow',fixedPrice:true,visitLog:[{number:1,at:'2026-11-01',earned:120}]}],
  crew:[{xp:100,speed:2,efficiency:1,handling:0,specialty:'all',manual:'auto',job:1,gear:'push',progress:20}],
  rewards:{claimed:{jobs0:true},daily:{day:'2026-12-4',base:{jobs:50,tiles:100,revenue:120},targets:[['jobs',1],['tiles',40],['revenue',150]],claimed:[0]},loginDay:'2026-12-4',loginCount:5,tiles:100,seedsFound:9,tips:0,events:1},
  growth:{managers:1,reputation:50,prestige:0,revenue:120,profit:-320},tutorial:{step:7,claimed:true,seen:{job:true},tiles:10,moved:35.7}},
  equipment:{owned:{push:{speed:2,width:1,efficiency:1,durability:1,fuel:88.5,wear:1.1}},selected:'push'},ui:{quality:'auto',joyX:4,joyY:96,mowX:96,mowY:96},polish:{musicVol:35,equipmentVol:30,environmentVol:25,haptics:false}});
const primary='crossroads-snapshot-v1',backup='crossroads-backups-v1',legacy='crossroads-save';
const minimal=(money,savedAt)=>({schema:1,company:{money,savedAt}});
const encode=JSON.stringify;
function env(initial={},now=start,beforeRead){
 const storage=new Map(Object.entries(initial));const elements={};let clicked,blob,reloaded=0,confirmed=[],answer=false,ticks=0;const date=class extends Date{constructor(...args){super(...(args.length?args:[now]))}static now(){return now}};
 const el=id=>elements[id]??=( {value:'0',textContent:'',options:[],replaceChildren(){this.options=[]},append(o){this.options.push(o)},addEventListener(){}} );
 const ctx=vm.createContext({Date:date, localStorage:{getItem:k=>{beforeRead?.(k);return storage.has(k)?storage.get(k):null},setItem:(k,v)=>storage.set(k,v)},document:{getElementById:el,createElement:tag=>tag==='a'?{click(){clicked=this}}:{}},
 el,Blob,URL:{createObjectURL:b=>(blob=b,'blob:mock'),revokeObjectURL(){}},setTimeout(){},confirm:s=>(confirmed.push(s),answer),location:{reload(){reloaded++}},
 advanceCrew:()=>{ticks++;vm.runInContext('state.money++',ctx)},dispatch(){}});
 const run=s=>vm.runInContext(s,ctx);
 run(saveCode);
 run(`let prestiging=false,state={money:save.money??500,speedBought:!!save.speed,wideBought:!!save.wide};
 let biz=Object.fromEntries(['jobs','xp','workers','contracts','hq','hqVersion','day'].filter(k=>k in save).map(k=>[k,save[k]]));
 let crew=save.crew??[],rewards=save.rewards??{},growth=save.growth??{},tutorial=save.tutorial??{},contracts=save.portfolio??[],welcomed=save.welcomed??false,cosmetics=save.cosmetics??{},personal=save.personal??{},eq=loaded?.equipment??null,settings=loaded?.ui??{},polish=loaded?.polish??{};
 `+offlineCode+persistCode+batchCode+"function prepareCrewPlan(){return {}}" + handlers);
 return {run,storage,el,set now(v){now=v},get clicked(){return clicked},get blob(){return blob},get reloads(){return reloaded},get confirms(){return confirmed},set answer(v){answer=v},get ticks(){return ticks},startup(){run(startupCode)},async import(v){const e={target:{files:[{size:100,text:async()=>encode(v)}],value:'file'}};await el('importSave').onchange(e);assert.equal(e.target.value,'')}};
}
let passed=0,failed=0;
async function test(name,fn){try{await fn();passed++;console.log('PASS',name)}catch(e){failed++;console.error('FAIL',name,e.stack)}}
(async()=>{
 const fresh=()=>env({[primary]:encode(fixture()),[backup]:encode([fixture()])});
 await test('1. no premature backup',()=>{const e=fresh();e.run('saveReady=true');e.now=start+299999;e.run('persist()');assert.equal(JSON.parse(e.storage.get(backup)).length,1);assert.equal(e.run('lastSaved'),start+299999)});
 await test('2. five-minute backup',()=>{const e=fresh();e.run('saveReady=true');e.now=start+300000;e.run('persist()');assert.equal(JSON.parse(e.storage.get(backup)).length,2);assert.equal(JSON.parse(e.storage.get(backup))[0].company.savedAt,start+300000)});
 await test('3. five rotating backups',()=>{const e=fresh();e.run('saveReady=true');for(let i=1;i<=7;i++){e.now=start+i*300000;e.run('persist()')}const b=JSON.parse(e.storage.get(backup));assert.equal(b.length,5);assert.deepEqual(b.map(v=>v.company.savedAt),[7,6,5,4,3].map(i=>start+i*300000))});
 await test('4. export filename and content',async()=>{const e=fresh();e.el('exportSave').onclick();assert.equal(e.clicked.download,'cloverwick-lt-save-'+start+'.json');assert.equal(e.blob.type,'application/json');assert.deepEqual(JSON.parse(await e.blob.text()),fixture())});
 await test('5. import preview and confirmation',async()=>{const e=fresh();await e.import(fixture(999));assert.match(e.confirms[0],/Test Company.*Cash \$999.*XP 2800.*2 employees/);assert.equal(e.reloads,0)});
 await test('6. cancel import preserves progress',async()=>{const e=fresh();const before=[...e.storage];await e.import(fixture(999));assert.deepEqual([...e.storage],before);assert.equal(e.reloads,0)});
 await test('7. confirmed import backs up and replaces',async()=>{const e=fresh();e.answer=true;e.now=start+1000;await e.import(fixture(999));assert.deepEqual(JSON.parse(e.storage.get(primary)),fixture(999,start+1000));assert.equal(JSON.parse(e.storage.get(backup))[0].company.money,500);assert.equal(e.reloads,1)});
 await test('8. confirmed restore backs up current progress',()=>{const e=env({[primary]:encode(fixture(999)),[backup]:encode([fixture(500,start-1000)])});e.answer=true;e.now=start+1000;e.run('refreshBackupChoices()');e.el('restoreSave').onclick();assert.equal(JSON.parse(e.storage.get(primary)).company.money,500);assert.equal(JSON.parse(e.storage.get(backup))[0].company.money,999);assert.equal(e.reloads,1)});
 await test('9. invalid parsed primary recovers newest valid backup',()=>{const e=env({[primary]:encode({schema:99}),[backup]:encode([fixture(400,start-2000),fixture(700,start-1000)])});assert.equal(e.run('save.money'),700);assert.match(e.run('recoveryMessage'),/newest valid backup/)});
 await test('10. malformed primary JSON beats stale legacy',()=>{const e=env({[primary]:'{broken',[legacy]:encode(fixture(100,start-3000).company),[backup]:encode([fixture(400,start-2000),fixture(700,start-1000)])});assert.equal(e.run('save.money'),700);assert.match(e.run('recoveryMessage'),/newest valid backup/)});
 await test('11. malformed nested cosmetic ownership is rejected',async()=>{const e=fresh();const v=fixture(999);v.company.cosmetics.owned=null;e.answer=true;await e.import(v);assert.equal(e.confirms.length,0);assert.equal(e.reloads,0);assert.match(e.el('saveStatus').textContent,/Invalid or unsupported/);assert.equal(JSON.parse(e.storage.get(primary)).company.money,500)});
 let paid;
 await test('12. offline ten hours capped to eight',()=>{const e=env({[primary]:encode(minimal(500,start-36000000))});e.startup();assert.equal(e.run('offline'),28800);assert.equal(e.ticks,1920);paid=e.storage.get(primary);assert.equal(JSON.parse(paid).company.money,2420)});
 await test('13. immediate reload has no duplicate offline payout',()=>{const e=env({[primary]:paid});e.startup();assert.equal(e.ticks,0);assert.equal(JSON.parse(e.storage.get(primary)).company.money,2420)});
 await test('14. fifteen seconds later pays only one new tick',()=>{const e=env({[primary]:paid},start+15000);e.startup();assert.equal(e.ticks,1);assert.equal(JSON.parse(e.storage.get(primary)).company.money,2421)});
 const controlled=passed;
 console.log('CONTROLLED:',controlled+'/14');
 await test('15. valid full existing save round-trips unchanged',()=>{const e=fresh();assert.deepEqual(JSON.parse(e.run('JSON.stringify(snapshot())')),fixture());assert.equal(e.run('validSnapshot(loaded)'),true)});
 await test('16. legacy migration without primary or backups',()=>{const v=fixture();const e=env({[legacy]:encode(v.company),'crossroads-equipment':encode(v.equipment),'crossroads-ui':encode(v.ui),'crossroads-polish':encode(v.polish)});assert.deepEqual(JSON.parse(e.run('JSON.stringify(loaded)')),v)});
 await test('17. missing newer primary falls back to legacy only without valid backups',()=>{const e=env({[primary]:'null',[legacy]:encode(minimal(123,start-2000).company),[backup]:encode([{schema:0}])});assert.equal(e.run('save.money'),123);assert.match(e.run('recoveryMessage'),/legacy/)});
 await test('18. corrupt nested backup skipped in favor of next valid backup',()=>{const v=fixture(999,start-1000);v.company.rewards.daily.claimed=null;const e=env({[primary]:'bad',[backup]:encode([v,fixture(700,start-2000)])});assert.equal(e.run('save.money'),700)});
 await test('19. corrupt nested sections rejected',()=>{const e=fresh();for(const mut of [v=>v.company.cosmetics.owned={ui:[]},v=>v.company.personal.owned.uniform=null,v=>v.company.rewards.claimed=null,v=>v.company.rewards.daily.targets=[null],v=>v.company.tutorial.seen=null,v=>v.company.tutorial.step=9,v=>v.company.growth.profit='bad',v=>v.company.crew[0].xp=null,v=>v.company.portfolio[0].visitLog={},v=>v.company.portfolio[0].revenue=null,v=>v.equipment.owned.push.fuel=null,v=>v.ui.joyX='bad',v=>v.polish.haptics=null]){const v=fixture();mut(v);assert.equal(e.run('validSnapshot('+encode(v)+')'),false,encode(v))}});
 await test('20. minimal reset and prestige-compatible nullable equipment and daily',()=>{const e=fresh();assert.equal(e.run('validSnapshot({schema:1,company:{money:500,savedAt:1,tutorial:{step:0}},equipment:null,ui:null,polish:null})'),true);const v=fixture();v.equipment=null;v.company.rewards.daily=null;assert.equal(e.run('validSnapshot('+encode(v)+')'),true)});
 await test('21. valid primary wins over backup even with newer timestamp',()=>{const e=env({[primary]:encode(fixture(900)),[backup]:encode([fixture(111,start+1000)])});assert.equal(e.run('save.money'),900)});
 await test('22. selected backup survives rotation and restores the intended timestamp',()=>{const e=env({[primary]:encode(fixture(900)),[backup]:encode([fixture(400,start-2000),fixture(700,start-1000)])});e.run('refreshBackupChoices()');e.el('backupChoice').value=String(start-2000);e.run('storeBackup('+encode(fixture(999,start+1000))+')');e.run('refreshBackupChoices()');assert.equal(e.el('backupChoice').value,String(start-2000));e.answer=true;e.now=start+2000;e.el('restoreSave').onclick();assert.equal(JSON.parse(e.storage.get(primary)).company.money,400)});
 await test('23. unreadable existing save is protected from fresh-company startup',()=>{const raw='{broken',e=env({[primary]:raw});e.startup();assert.equal(e.storage.get(primary),raw);assert.match(e.el('saveStatus').textContent,/Autosaving is paused/);assert.equal(e.el('saveWarning').hidden,false);assert.equal(e.el('exportStoredSave').hidden,false);e.el('exportStoredSave').onclick();assert.equal(e.clicked.download,'cloverwick-lt-protected-'+start+'.json')});
 await test('24. latest verified checkpoint recovers missing or malformed primary',()=>{const key=primary+'-checkpoint',e=fresh();e.startup();e.now=start+1000;e.run('state.money=987;persist()');const raw=e.storage.get(key);assert.equal(JSON.parse(raw).company.money,987);for(const current of [null,'{broken']){const data={[key]:raw,[backup]:e.storage.get(backup)};if(current!==null)data[primary]=current;const r=env(data,start+1000);assert.equal(r.run('save.money'),987);assert.match(r.run('recoveryMessage'),/checkpoint/);r.startup();assert.equal(JSON.parse(r.storage.get(primary)).company.money,987)}});
 await test('25. stale tab cannot overwrite a newer company',()=>{const e=fresh();e.startup();const newer=encode(fixture(999,start+1000));e.storage.set(primary,newer);e.now=start+2000;e.run('state.money=123;persist()');assert.equal(e.storage.get(primary),newer);assert.match(e.el('saveStatus').textContent,/Another game tab/)});
 await test('26. save now creates an immediate backup and checkpoint',()=>{const e=fresh();e.startup();e.now=start+1000;e.run('state.money=876');e.el('saveNow').onclick();assert.equal(JSON.parse(e.storage.get(primary)).company.money,876);assert.equal(JSON.parse(e.storage.get(primary+'-checkpoint')).company.money,876);assert.equal(JSON.parse(e.storage.get(backup))[0].company.money,876)});
 await test('27. offline fractional time is saved and carried through restart',()=>{const a=env({[primary]:encode(minimal(500,start-14000))});a.startup();assert.equal(a.ticks,0);const stored=JSON.parse(a.storage.get(primary));assert.equal(stored.company.offlineRemainder,14);const b=env({[primary]:encode(stored)},start+1000);b.startup();assert.equal(b.ticks,1);assert.equal(JSON.parse(b.storage.get(primary)).company.money,501);assert.equal(JSON.parse(b.storage.get(primary)).company.offlineRemainder,undefined)});
 await test('28. validation failure has actionable error and protected export',()=>{const e=fresh();e.startup();const old=e.storage.get(primary);e.run('state.money=-1;persist()');assert.equal(e.run('saveFailureCode'),'INVALID_DATA');assert.match(e.el('saveWarning').textContent,/did not pass validation/);assert.equal(e.el('exportStoredSave').hidden,false);assert.equal(e.storage.get(primary),old);e.run('state.money=777;persist()');assert.equal(e.run('saveFailureCode'),'');assert.equal(e.el('saveWarning').hidden,true);assert.equal(JSON.parse(e.storage.get(primary)).company.money,777)});
 await test('29. import rejects out-of-range and fractional equipment without replacing saves',async()=>{const e=fresh(),old=e.storage.get(primary);e.answer=true;for(const k of ['speed','width','efficiency','durability'])for(const level of [.5,10.1,11,1000]){const v=fixture(999);v.equipment.owned.push[k]=level;await e.import(v);assert.match(e.el('saveStatus').textContent,/1 to 10/);assert.equal(e.storage.get(primary),old);assert.equal(e.confirms.length,0);assert.equal(e.reloads,0)}const v=fixture(999);v.equipment.owned.push.speed=10;await e.import(v);assert.equal(e.reloads,1);assert.equal(JSON.parse(e.storage.get(primary)).equipment.owned.push.speed,10)});
 await test('30. existing out-of-range equipment is normalized without losing company history',()=>{const v=fixture(999);v.equipment.owned.push.speed=1000;v.equipment.owned.push.width=3.7;const e=env({[primary]:encode(v)});assert.equal(e.run('eq.owned.push.speed'),10);assert.equal(e.run('eq.owned.push.width'),3);e.startup();const s=JSON.parse(e.storage.get(primary));assert.equal(s.company.money,999);assert.deepEqual(s.company.portfolio,v.company.portfolio);assert.equal(s.equipment.owned.push.speed,10)});
 await test('31. pagehide retries a failed save, defers backup rotation and credits hidden time once',()=>{
  const e=fresh();e.startup();
  const originalBackup=e.storage.get(backup),hiddenAt=start+300000;
  e.now=hiddenAt; // The next scheduled backup is due as the app leaves the foreground.
  // Exercise the production event listeners in their normal iPhone order.
  e.run(`
   const listeners={},window={addEventListener:(name,fn)=>listeners[name]=fn},audio=null;
   document.addEventListener=window.addEventListener;
   function setInterval(){} function hideRain(){} function resetFrameClock(){}
   function crewStatus(){} function updateHUD(){} function requestAnimationFrame(){return 1}
   function cancelAnimationFrame(){}
   ${extract('let hudTime=',"document.getElementById('hire').onclick")}
   ${extract('setInterval(()=>{if(hiddenSince','  const historyOverlay=')}
   const write=localStorage.setItem;
   localStorage.setItem=()=>{throw Error('storage denied')};
   state.money=1234;
   const property=contracts[0];jobLayoutVisit=2;
   Object.assign(state,{active:true,time:53,grass:[{index:0,cut:true},{index:1,cut:false}],player:{x:142,y:175,dir:1}});
   document.hidden=true;listeners.visibilitychange();
  `);
  assert.equal(e.run('saveFailureCode'),'STORAGE_BLOCKED');
  assert.equal(JSON.parse(e.storage.get(primary)).company.money,500);
  e.now=hiddenAt+1000;e.run('localStorage.setItem=write;listeners.pagehide()');
  const retry=JSON.parse(e.storage.get(primary)).company;
  assert.equal(retry.money,1234);assert.equal(retry.activeJob.contractId,1);
  assert.deepEqual(retry.activeJob.cut,[0]);assert.equal(e.run('saveFailureCode'),'');
  assert.equal(e.storage.get(primary+'-checkpoint'),e.storage.get(primary));
  assert.equal(e.storage.get(backup),originalBackup);
  assert.equal(e.run('hiddenSince'),hiddenAt);
  e.now=hiddenAt+15000;e.run('document.hidden=false;listeners.pageshow();listeners.visibilitychange()');
  assert.equal(e.ticks,1);assert.equal(JSON.parse(e.storage.get(primary)).company.money,1235);
  assert.equal(JSON.parse(e.storage.get(backup))[0].company.money,1235);
  // A normal first-attempt save also defers rotation, even without a pagehide.
  const resumedBackup=e.storage.get(backup);
  e.now=hiddenAt+315000;e.run('state.money=1456;document.hidden=true;listeners.visibilitychange()');
  assert.equal(JSON.parse(e.storage.get(primary)).company.money,1456);
  assert.equal(e.storage.get(primary+'-checkpoint'),e.storage.get(primary));
  assert.equal(e.storage.get(backup),resumedBackup);
 });
 await test('32. failed backup warning survives autosaves until a timed or manual retry succeeds',()=>{
  for(const manual of [false,true]){
   const e=env({[primary]:encode(fixture())});
   e.run(`let attempts=0;const write=localStorage.setItem;
    localStorage.setItem=(key,value)=>{
     if(key===backupKey){attempts++;throw Error('quota exceeded')}
     write(key,value)
    }`);
   e.startup();
   const initialAttempts=e.run('attempts');assert(initialAttempts>0);
   assert.equal(e.run('saveFailureCode'),'BACKUP_UNAVAILABLE');
   e.now=start+5000;e.run('state.money=876;persist(false,true)');
   assert.equal(JSON.parse(e.storage.get(primary)).company.money,876);
   assert.equal(e.run('attempts'),initialAttempts);
   assert.equal(e.run('saveFailureCode'),'BACKUP_UNAVAILABLE');
   assert.equal(e.el('saveWarning').hidden,false);assert.equal(e.storage.has(backup),false);
   e.run('localStorage.setItem=write');
   if(manual)e.el('saveNow').onclick();
   else{
    e.now=start+59000;e.run('persist(false,true)');assert.equal(e.storage.has(backup),false);
    e.now=start+60000;e.run('persist(false,true)');
   }
   assert.equal(JSON.parse(e.storage.get(backup))[0].company.money,876);
   assert.equal(e.run('saveFailureCode'),'');assert.equal(e.el('saveWarning').hidden,true);
  }
 });
 const checkpoint=primary+'-checkpoint',recent=fixture(12345),old=fixture(500,start-1000);
 recent.company.adOffer={name:'Henderson',contractId:1,net:120,seeds:3};
 const newer=encode(recent),older=encode(old),olderList=encode([old]);
 const withFault=(initial,key,failAt)=>{
  let count=0;
  return env(initial,start,k=>{if(k===key&&(!failAt||++count===failAt))throw Object.assign(Error('storage denied'),{name:'SecurityError'})});
 };
 for(const [name,key,initial,failAt] of [
  ['CLT-002 second primary read',primary,{[primary]:newer,[checkpoint]:older},2],
  ['CLT-002 second checkpoint read',checkpoint,{[checkpoint]:newer,[backup]:olderList},2],
  ['CLT-003 first primary read',primary,{[primary]:newer,[checkpoint]:older},1],
  ['CLT-002 first checkpoint read',checkpoint,{[checkpoint]:newer,[backup]:olderList},1],
  ['CLT-002 first backup read',backup,{[backup]:encode([recent]),[legacy]:encode(old.company)},1]
 ])await test(name+' preserves cash, offer and ability to save',()=>{
  const e=withFault(initial,key,failAt);e.startup();
  assert.equal(e.run('save.money'),12345);assert.equal(e.run('saveGuard'),'');
  assert.equal(e.run('saveFailureCode'),'');assert.equal(e.run('persist(true)'),true);
  for(const k of [primary,checkpoint]){
   const saved=JSON.parse(e.storage.get(k)).company;
   assert.equal(saved.money,12345);assert.deepEqual(saved.adOffer,recent.company.adOffer);
  }
  const reopened=env(Object.fromEntries(e.storage));reopened.startup();
  assert.equal(reopened.run('save.money'),12345);assert.equal(reopened.run('adOffer.net'),120);
 });
 await test('CLT-002 persistent read failures never promote an older copy or partially migrate',async()=>{
  for(const [key,initial] of [
   [primary,{[primary]:newer,[checkpoint]:older}],
   [checkpoint,{[checkpoint]:newer,[backup]:olderList}],
   [backup,{[backup]:encode([recent]),[legacy]:encode(old.company)}],
   ['crossroads-equipment',{[legacy]:encode(recent.company),'crossroads-equipment':encode(recent.equipment)}]
  ]){
   const e=withFault(initial,key);e.startup();assert.equal(e.run('readBlocked'),true);
   assert.equal(e.run('persist(true)'),false);assert.equal(e.run('loaded'),null);
   e.answer=true;await e.import(old);assert.equal(e.reloads,0);
   assert.deepEqual(Object.fromEntries(e.storage),initial);
   assert.equal(env(initial).run('save.money'),12345);
  }
 });
 for(const action of ['restoreSave','import','resetCompany'])await test('CLT-005 stale tab cannot replace or rotate progress through '+action,async()=>{
  const e=env({[primary]:older,[backup]:olderList});
  e.run('refreshBackupChoices()');e.answer=true;
  // Another window has committed the completed job since this tab loaded.
  e.storage.set(primary,newer);e.storage.set(checkpoint,newer);
  const expected=Object.fromEntries(e.storage);
  if(action==='import')await e.import(fixture(25));else e.el(action).onclick();
  assert.equal(e.reloads,0);assert.deepEqual(Object.fromEntries(e.storage),expected);
  assert.match(e.el('saveStatus').textContent,/another game tab/i);
 });
 await test('CLT-006 unreadable protected data never exports an incomplete archive',async()=>{
  let blocked=true;
  const initial={[primary]:newer,[checkpoint]:older,[backup]:olderList};
  const e=env(initial,start,k=>{if(k===primary&&blocked)throw Error('storage denied')});
  e.startup();e.el('exportStoredSave').onclick();
  assert(!e.clicked);assert.match(e.el('saveStatus').textContent,/export.*retry/i);
  blocked=false;e.el('exportStoredSave').onclick();
  const contents=JSON.parse(await e.blob.text());
  for(const [k,v] of Object.entries(initial))assert.equal(contents[k],v);
  assert.deepEqual(Object.fromEntries(e.storage),initial);
 });
 await test('Backup preview identifies the selected job or pending offer without writing',()=>{
  const lawn=fixture(900,start-3000);
  lawn.company.activeJob={contractId:1,layoutVisit:1,tileCount:40,cut:[1,3],time:38.1,jobSeeds:2,player:{x:2,y:3,dir:0}};
  const initial={[primary]:older,[backup]:encode([recent,lawn])};
  const e=env(initial);e.run('refreshBackupChoices()');
  const card=e.el('backupPreview');
  assert.equal(card.hidden,false);assert.match(card.textContent,/Henderson.*120.*3 seeds pending/);
  e.el('backupChoice').value=String(start-3000);e.el('backupChoice').onchange();
  assert.match(card.textContent,/Henderson.*2\/40 tiles.*39s left/);
  e.el('restoreSave').onclick();assert.match(e.confirms.at(-1),/2\/40 tiles/);
  assert.deepEqual(Object.fromEntries(e.storage),initial);
 });
 await test('A changed backup with the same timestamp requires a fresh confirmation',()=>{
  const e=env({[primary]:older,[backup]:encode([recent])});
  e.run('refreshBackupChoices()');e.answer=true;
  e.storage.set(backup,encode([fixture(50)]));e.el('restoreSave').onclick();
  assert.equal(e.reloads,0);assert.equal(e.confirms.length,0);
  assert.equal(e.storage.get(primary),older);assert.match(e.el('saveStatus').textContent,/changed/i);
  e.storage.delete(backup);e.run('refreshBackupChoices()');
  assert(e.el('backupPreview').hidden);assert(e.el('restoreSave').disabled);
 });
 console.log('TOTAL:',passed+' passed, '+failed+' failed');if(failed)process.exitCode=1;
})()
