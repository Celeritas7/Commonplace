(function lockRuntime(C){
 // Only review account/auth flows. Block the v2 selection without deleting
 // private items or interacting with the older databases.
 const announce=()=>{if(typeof BroadcastChannel==='function'){const c=new BroadcastChannel('cp-restricted-saved-study-v2');c.postMessage('selection-changed');c.close();}};
 async function block(){await Promise.race([C.block(),new Promise((_,reject)=>setTimeout(()=>reject(Error('Saved storage unavailable.')),5000))]);announce();}
 if(location.pathname==='/account'||location.pathname==='/admin/account')void block().catch(()=>{});
 let replay=false,pending=false;
 document.addEventListener('submit',e=>{
  if(replay||e.defaultPrevented||!(e.target instanceof HTMLFormElement))return;
  const form=e.target,path=new URL(form.action,location.href);
  if(path.origin!==location.origin||!['/auth/learner/start','/auth/admin/start','/learner/logout','/admin/logout'].includes(path.pathname))return;
  e.preventDefault();e.stopImmediatePropagation();if(pending)return;pending=true;const submitter=e.submitter;
  void block().then(()=>{pending=false;if(!form.isConnected)return;replay=true;try{form.requestSubmit(submitter??undefined);}finally{replay=false;}},()=>{pending=false;alert('Could not lock saved study. Close other saved-study tabs and retry.');});
 },true);
})((function offlineV2Client(config){
 'use strict';
 const name='commonplace-restricted-learner-offline-v2',selectionKey='selection';
 const encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
 const maxItem=2*1024*1024,maxPack=24*1024*1024,maxRetained=96*1024*1024;
 const exact=(v,k)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
 const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x);
 const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
 const pos=x=>Number.isSafeInteger(x)&&x>0&&x<=2147483647;
 const time=x=>Number.isSafeInteger(x)&&x>0&&x<=253402300799999;
 const fail=m=>{throw Error(m);};
 const text=(x,n)=>typeof x==='string'&&x.length<=n&&!/[\x00-\x09\x0b-\x1f\x7f]/.test(x);
 const mime='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
 const validTarget=(n,lesson,mask)=>Number.isInteger(n)&&n>=1&&n<=7&&!!(mask&(1<<(n-1)))&&(lesson===''||config.pages[n-1].includes(lesson));
 const file=(f)=>exact(f,['filename','mime','bytes','sha256'])&&typeof f.filename==='string'&&/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,119}\.xlsx$/.test(f.filename)&&f.mime===mime&&pos(f.bytes)&&f.bytes<=maxItem&&hex(f.sha256);
 const stable=v=>v===null||typeof v!=='object'?JSON.stringify(v):Array.isArray(v)?'['+v.map(stable).join(',')+']':'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+stable(v[k])).join(',')+'}';
 const digest=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof v==='string'?encoder.encode(v):v)),b=>b.toString(16).padStart(2,'0')).join('');
 const decode=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
 let keyPromise,dbPromise,verifiedToken,verified;
 const freeze=v=>{if(v&&typeof v==='object'){for(const x of Object.values(v))freeze(x);Object.freeze(v);}return v;};
 async function signed(t,max){
  if(!exact(t,['payload','signature'])||typeof t.payload!=='string'||encoder.encode(t.payload).length>max||
    typeof t.signature!=='string'||!/^[A-Za-z0-9_-]{86}$/.test(t.signature))fail('Invalid saved signature.');
  const sig=decode(t.signature);
  if(btoa(String.fromCharCode(...sig)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')!==t.signature)fail('Invalid saved signature.');
  keyPromise??=crypto.subtle.importKey('jwk',config.jwk,{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
  if(!await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},await keyPromise,sig,encoder.encode(t.payload)))fail('Invalid saved signature.');
  return JSON.parse(t.payload);
 }
 function checkClock(t,lastSeen=0){
  const now=Date.now();
  if(!time(now)||now<t.issuedAt-60000||now>=t.expiresAt||now<lastSeen-60000)fail('Saved permission expired or device clock changed. Connect to renew.');
 }
 async function manifest(token,lastSeen=0){
  if(!verified||token?.payload!==verifiedToken?.payload||token?.signature!==verifiedToken?.signature){
   const m=await signed(token,512*1024),t=await signed(m?.ticket,2048),p=m?.plan;
   if(!exact(m,['schema','ticket','plan','packageTitle','workbooks','proofs'])||m.schema!=='cp-excel-offline-manifest/2'||
    !exact(t,['schema','origin','leaseId','owner','packageId','packageVersion','mask','issuedAt','expiresAt','inventorySha256','planSha256'])||
    t.schema!=='cp-excel-offline-ticket/2'||t.origin!==config.origin||!uuid(t.leaseId)||!uuid(t.owner)||!uuid(t.packageId)||!pos(t.packageVersion)||
    !Number.isInteger(t.mask)||t.mask<1||t.mask>127||!time(t.issuedAt)||!time(t.expiresAt)||t.expiresAt<=t.issuedAt||t.expiresAt-t.issuedAt>168*3600000||
    !hex(t.inventorySha256)||!hex(t.planSha256)||!text(m.packageTitle,100)||!m.packageTitle||
    !exact(p,['schema','owner','packageId','packageVersion','mask','issuedAt','expiresAt','inventorySha256','lessons','materials','totalBytes'])||
    p.schema!=='cp-excel-offline-inventory-plan/1'||['owner','packageId','packageVersion','mask','issuedAt','expiresAt','inventorySha256'].some(k=>p[k]!==t[k])||
    await digest(JSON.stringify(p))!==t.planSha256)fail('Invalid saved manifest.');
   checkClock(t,lastSeen);
   const expected=config.pages.flatMap((group,i)=>t.mask&(1<<i)?group.map(lesson=>'lesson/'+(i+1)+'/'+lesson):[]);
   if(!Array.isArray(p.lessons)||p.lessons.length!==expected.length||!expected.length||
    !Array.isArray(p.materials)||p.materials.length>300||!Array.isArray(m.workbooks)||m.workbooks.length>100||
    !Array.isArray(m.proofs)||m.proofs.length!==p.lessons.length+p.materials.length)fail('Invalid saved inventory.');
   const entries=[],keys=new Set(),wb=new Map(),imageCounts=new Map();
   const add=e=>{
    if(!pos(e.bytes)||e.bytes>maxItem||!hex(e.sha256)||keys.has(e.key))fail('Invalid or duplicate saved item.');
    keys.add(e.key);entries.push(e);
   };
   for(const e of p.lessons){
    const k='lesson/'+e.section+'/'+e.lesson;
    if(!exact(e,['section','lesson','pageRevision','bytes','sha256'])||!expected.includes(k)||!hex(e.pageRevision))fail('Invalid saved lesson.');
    add({...e,key:k,type:'lesson'});
   }
   if(expected.some(k=>!keys.has(k)))fail('Incomplete saved lesson list.');
   for(let n=1;n<=7;n++)if(new Set(p.lessons.filter(e=>e.section===n).map(e=>e.pageRevision)).size>1)fail('Mixed lesson revisions.');
   for(const w of m.workbooks){
    if(!exact(w,['id','version','title','description','instructions','section','lesson','packageId','packageVersion','status','files'])||
     !uuid(w.id)||!pos(w.version)||!text(w.title,100)||!w.title||!text(w.description,300)||!text(w.instructions,1000)||
     !validTarget(w.section,w.lesson,t.mask)||w.packageId!==t.packageId||w.packageVersion!==t.packageVersion||w.status!=='published'||
     !w.files||typeof w.files!=='object'||Array.isArray(w.files)||!Object.hasOwn(w.files,'practice')||wb.has(w.id)||
     !Object.keys(w.files).every(k=>['practice','solution'].includes(k)&&file(w.files[k])))fail('Invalid assigned workbook.');
    wb.set(w.id,w);
   }
   for(const e of p.materials){
    if(!validTarget(e.section,e.lesson,t.mask))fail('Material outside approved sections.');
    if(e.type==='workbook'){
     const w=wb.get(e.id),f=w?.files[e.kind];
     if(!exact(e,['key','type','id','version','kind','section','lesson','title','filename','mime','bytes','sha256'])||
      !w||!f||e.key!=='workbook/'+w.id+'/'+w.version+'/'+e.kind||e.version!==w.version||e.section!==w.section||e.lesson!==w.lesson||e.title!==w.title||
      ['filename','mime','bytes','sha256'].some(k=>e[k]!==f[k]))fail('Invalid workbook item.');
    }else if(e.type==='image'){
     if(!exact(e,['key','type','id','contentId','version','revision','section','lesson','filename','mime','bytes','sha256','alt','caption'])||
      !uuid(e.id)||!uuid(e.contentId)||!pos(e.version)||!pos(e.revision)||e.key!=='image/'+e.id||
      typeof e.filename!=='string'||!/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,119}\.(png|jpg|jpeg)$/.test(e.filename)||
      e.mime!==(e.filename.endsWith('.png')?'image/png':'image/jpeg')||!pos(e.bytes)||e.bytes>1048576||
      !text(e.alt,200)||!e.alt||!text(e.caption,300))fail('Invalid saved raster.');
     const target=e.contentId+'/'+e.version;
     imageCounts.set(target,(imageCounts.get(target)??0)+1);if(imageCounts.get(target)>6)fail('Too many saved images.');
    }else fail('Unknown saved material.');
    add(e);
   }
   for(const w of wb.values())for(const kind of Object.keys(w.files))
    if(!keys.has('workbook/'+w.id+'/'+w.version+'/'+kind))fail('Incomplete workbook list.');
   const total=entries.reduce((n,e)=>n+e.bytes,0);
   if(total!==p.totalBytes||total>maxPack)fail('Saved pack exceeds candidate limit.');
   const proofs=new Map();
   for(const row of m.proofs){
    if(!exact(row,['key','token'])||proofs.has(row.key))fail('Invalid item proof.');
    const e=entries.find(e=>e.key===row.key),q=await signed(row.token,2048);
    if(!e||!exact(q,['schema','origin','leaseId','planSha256','key','bytes','sha256'])||
     q.schema!=='cp-excel-offline-item/2'||q.origin!==config.origin||q.leaseId!==t.leaseId||q.planSha256!==t.planSha256||
     q.key!==e.key||q.bytes!==e.bytes||q.sha256!==e.sha256)fail('Invalid item proof.');
    proofs.set(row.key,row.token);
   }
   const next=freeze({m,t,entries,proofs:Object.fromEntries(proofs)});
   checkClock(t,lastSeen);verifiedToken={...token};verified=next;
  }
  checkClock(verified.t,lastSeen);return verified;
 }
 function database(){
  dbPromise??=new Promise((resolve,reject)=>{
   const r=indexedDB.open(name,1);
   r.onupgradeneeded=()=>{r.result.createObjectStore('meta');r.result.createObjectStore('items');};
   r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('Close older saved-study tabs and retry.'));
   r.onsuccess=()=>{r.result.onversionchange=()=>{r.result.close();dbPromise=null;};resolve(r.result);};
  });return dbPromise;
 }
 async function transaction(stores,mode,work){
  const db=await database();return new Promise((resolve,reject)=>{
   const tx=db.transaction(stores,mode);let value,reason;
   tx.oncomplete=()=>resolve(value);tx.onerror=tx.onabort=()=>reject(reason??tx.error??Error('Saved storage transaction failed.'));
   const set=v=>value=v,abort=e=>{reason=e;try{tx.abort();}catch{}};
   try{work(tx,set,abort);}catch(e){abort(e);}
  });
 }
 const get=(store,key)=>transaction([store],'readonly',(tx,set)=>{const r=tx.objectStore(store).get(key);r.onsuccess=()=>set(r.result??null);});
 const selection=()=>get('meta',selectionKey);
 const owned=(owner,sha)=>JSON.stringify([owner,sha]);
 function replace(expected,next){
  return transaction(['meta'],'readwrite',(tx,set,abort)=>{
   const meta=tx.objectStore('meta'),r=meta.get(selectionKey);
   r.onsuccess=()=>{if((r.result?.generation??null)!==expected){abort(Error('Saved study changed in another tab.'));return;}
    if(next.phase!=='blocked'&&Date.now()<Math.max(r.result?.lastSeen??0,next.lastSeen??0)-60000){abort(Error('Device clock changed.'));return;}
    const value={...next,lastSeen:Math.max(r.result?.lastSeen??0,next.lastSeen??0,Date.now())};
    if(value.phase!=='blocked'&&Date.now()>=value.expiresAt){abort(Error('Saved permission expired.'));return;}
    meta.put(value,selectionKey);set(value);};
  });
 }
 function block(){
  return transaction(['meta'],'readwrite',(tx,set)=>{
   const meta=tx.objectStore('meta'),r=meta.get(selectionKey);
   r.onsuccess=()=>{const next={generation:crypto.randomUUID(),phase:'blocked',lastSeen:Math.max(r.result?.lastSeen??0,Date.now())};meta.put(next,selectionKey);set(next);};
  });
 }
 async function current(gen,phases){
  const s=await selection();
  if(!s||s.generation!==gen||!phases.includes(s.phase))fail('Saved study is locked or changed.');
  const v=await manifest(s.token,s.lastSeen);
  if(s.owner!==v.t.owner||s.leaseId!==v.t.leaseId||s.expiresAt!==v.t.expiresAt)fail('Saved account or permission changed.');
  return {s,...v};
 }
 function eligible(s,gen,v,phases){
  return !!s&&s.generation===gen&&phases.includes(s.phase)&&s.owner===v.t.owner&&s.leaseId===v.t.leaseId&&
   s.expiresAt===v.t.expiresAt&&s.token?.payload===v.token.payload&&s.token?.signature===v.token.signature&&
   Date.now()<s.expiresAt&&Date.now()>=s.lastSeen-60000&&Date.now()>=v.t.issuedAt-60000;
 }
 async function touch(gen,phases){
  const {s,t}=await current(gen,phases);
  return transaction(['meta'],'readwrite',(tx,set,abort)=>{
   const meta=tx.objectStore('meta'),r=meta.get(selectionKey);
   r.onsuccess=()=>{if(!eligible(r.result,gen,{t,token:s.token},phases)){abort(Error('Saved study changed or expired.'));return;}
    const next={...r.result,lastSeen:Math.max(r.result.lastSeen,Date.now())};meta.put(next,selectionKey);set(next);};
  });
 }
 function parseLesson(bytes,e){
  try{
   const p=JSON.parse(decoder.decode(bytes));
   const fields=['schema','section','lesson','pageRevision','html','hashes','records'];
   if(config.originalSync===true)fields.push('originalCatalog');
   if(!exact(p,fields)||p.schema!==(config.originalSync===true?2:1)||p.section!==e.section||p.lesson!==e.lesson||p.pageRevision!==e.pageRevision||
    typeof p.html!=='string'||!Array.isArray(p.hashes)||p.hashes.length>40||p.hashes.some(s=>typeof s!=='string'||!/^'sha256-[A-Za-z0-9+/]{43}='$/.test(s))||
    !Array.isArray(p.records)||p.records.length>120)return null;
   const ids=new Set();
   for(const v of p.records){
    if(!uuid(v?.id)||ids.has(v.id)||!pos(v.version)||!pos(v.revision)||v.status!=='published'||v.section!==e.section||v.lesson&&v.lesson!==e.lesson||!Array.isArray(v.blocks))return null;
    ids.add(v.id);
    for(const b of v.blocks)if(b?.kind==='question'&&(!exact(b,['kind','prompt','choices'])||!Array.isArray(b.choices)))return null;
   }
   if(config.originalSync===true){
    if(!Array.isArray(p.originalCatalog)||!p.originalCatalog.length||p.originalCatalog.length>100||
     p.originalCatalog.some(r=>!exact(r,['section','pageRevision','page','family','lesson','scenario','mode','views','targetDefinition','choiceCounts'])||
      r.section!==e.section||r.page!==e.lesson||r.pageRevision!==e.pageRevision||
      !['section1','f1','f2','table','decision','conditional','lookup','summary','pivot','chart','import','transform','combine','query','output'].includes(r.family)||
      !text(r.lesson,100)||!text(r.scenario,100)||!['guided','independent'].includes(r.mode)||!Array.isArray(r.views)||
      !r.views.includes('practice')||r.views.some(v=>!['study','practice','quiz','files','workbooks'].includes(v))||
      !Array.isArray(r.choiceCounts)||r.choiceCounts.length>12||r.choiceCounts.some(n=>!Number.isInteger(n)||n<2||n>3)))return null;
   }
   return p;
  }catch{return null;}
 }
 async function validBytes(e,bytes){
  if(!(bytes instanceof ArrayBuffer)||bytes.byteLength!==e.bytes||await digest(bytes)!==e.sha256)return false;
  return e.type!=='lesson'||!!parseLesson(bytes,e);
 }
 async function readItem(owner,e){
  const bytes=await get('items',owned(owner,e.sha256));
  return await validBytes(e,bytes)?bytes:null;
 }
 async function save(gen,e,input){
  const v=await current(gen,['partial','ready']);
  const target=v.entries.find(x=>x.key===e.key);
  if(!target||stable(target)!==stable(e)||!(input instanceof ArrayBuffer))fail('Saved item outside current selection.');
  const bytes=input.slice(0);
  if(!await validBytes(target,bytes))fail('Download integrity mismatch.');
  return transaction(['meta','items'],'readwrite',(tx,set,abort)=>{
   const meta=tx.objectStore('meta'),items=tx.objectStore('items'),r=meta.get(selectionKey);
   r.onsuccess=()=>{
    if(!eligible(r.result,gen,{t:v.t,token:v.s.token},['partial','ready'])){abort(Error('Saved study changed or expired.'));return;}
    const key=owned(v.t.owner,target.sha256),old=items.get(key),count=meta.get('retainedBytes');
    const finish=()=>{
     if(old.readyState!=='done'||count.readyState!=='done')return;
     const used=count.result??0,previous=old.result instanceof ArrayBuffer?old.result.byteLength:0;
     if(!Number.isSafeInteger(used)||used<previous||used-previous+bytes.byteLength>maxRetained){abort(Error('Saved storage retention limit reached. Existing files kept.'));return;}
     items.put(bytes,key);meta.put(used-previous+bytes.byteLength,'retainedBytes');set(true);
    };
    old.onsuccess=count.onsuccess=finish;
   };
  });
 }
 async function progress(gen,phases=['partial','ready','offline']){
  const v=await current(gen,phases);let bytes=0,count=0;
  for(const e of v.entries)if(await readItem(v.t.owner,e)){bytes+=e.bytes;count++;}
  await current(gen,phases);return {...v,bytes,count,total:v.m.plan.totalBytes,ready:count===v.entries.length};
 }
 // The same metadata transaction fences selection changes and pending writes.
 // Existing v2 packs, v1 storage, and the online original journal are untouched.
 const targetFields=['section','pageRevision','page','family','lesson','scenario','mode'];
 const rowKey=(owner,operationId)=>'original:'+owner+':'+operationId;
 const allRange=()=>IDBKeyRange.bound('original:','original:\uffff');
 const ownerRange=owner=>IDBKeyRange.bound('original:'+owner+':','original:'+owner+':\uffff');
 const same=(a,b)=>stable(a)===stable(b);
 const scopeOf=t=>({learnerId:t.owner,packageId:t.packageId,packageVersion:t.packageVersion});
 // Bounded, ordinary JSON only. Do not normalize away unsupported worksheet
 // inputs or execute accessors. The exact server validator remains authoritative.
 function cloneBounded(input){
  const seen=new Set();let count=0,units=0;
  function visit(v,depth){
   if(++count>5000||depth>20)fail('Offline operation is too complex.');
   if(typeof v==='string'){units+=v.length;if(units>32768)fail('Offline operation exceeds its bound.');return JSON.stringify(v);}
   if(v===null||typeof v==='boolean')return JSON.stringify(v);
   if(typeof v==='number'){if(!Number.isFinite(v)||Object.is(v,-0))fail('Unsupported worksheet number.');return JSON.stringify(v);}
   if(!v||typeof v!=='object'||seen.has(v))fail('Unsupported or cyclic worksheet input.');
   seen.add(v);
   const keys=Reflect.ownKeys(v);
   function field(k){const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))fail('Unsupported worksheet field.');return visit(d.value,depth+1);}
   let out;
   if(Array.isArray(v)){
    if(Object.getPrototypeOf(v)!==Array.prototype||keys.length!==v.length+1||v.length>5000)fail('Unsupported worksheet array.');
    out='['+Array.from({length:v.length},(_,i)=>field(String(i))).join(',')+']';
   }else{
    if(Object.getPrototypeOf(v)!==Object.prototype||keys.some(k=>typeof k!=='string'||['__proto__','constructor','prototype'].includes(k)))fail('Unsupported worksheet object.');
    out='{'+keys.sort().map(k=>{units+=k.length;if(units>32768)fail('Offline operation exceeds its bound.');return JSON.stringify(k)+':'+field(k);}).join(',')+'}';
   }
   seen.delete(v);return out;
  }
  const json=visit(input,0);if(encoder.encode(json).length>32768)fail('Offline operation exceeds its bound. Export current inputs.');
  return JSON.parse(json);
 }
 function targetOf(row){return Object.fromEntries(targetFields.map(k=>[k,row[k]]));}
 async function originalPage(gen,key){
  if(config.originalSync!==true)fail('Original offline capture unavailable.');
  const v=await current(gen,['offline']),e=v.entries.find(x=>x.type==='lesson'&&x.key===key);
  if(!e)fail('Saved lesson not authorized.');
  const bytes=await readItem(v.t.owner,e),p=bytes&&parseLesson(bytes,e);
  if(!p||!Array.isArray(p.originalCatalog))fail('Verified original lesson unavailable.');
  return {v,e,p};
 }
 function rowValid(row){
  return !!row&&uuid(row.command?.operationId)&&Number.isSafeInteger(row.ordinal)&&row.ordinal>0&&
   ['pending','confirmed','conflict','resolved'].includes(row.state)&&['save','quiz'].includes(row.command?.op)&&
   uuid(row.command.scope?.learnerId)&&uuid(row.command.scope?.packageId)&&pos(row.command.scope?.packageVersion)&&
   (row.state!=='resolved'||resolutionValid(row));
 }
 // An explicit device decision. The resolved rows are retained unchanged
 // (command, ticket, proof, recovery copy) and remain in the export.
 function resolutionValid(row){
  const r=row.resolution;
  return row.command.op==='save'&&exact(r,['choice','by','revision','replacement'])&&['server','device'].includes(r.choice)&&uuid(r.by)&&
   Number.isSafeInteger(r.revision)&&r.revision>=0&&r.revision<2147483647&&(r.choice==='server'?r.replacement===null:uuid(r.replacement));
 }
 function matched(row,v){
  return same(row.command.scope,scopeOf(v.t))&&v.entries.some(e=>e.type==='lesson'&&e.section===row.command.target?.section&&e.lesson===row.command.target?.page&&e.pageRevision===row.command.target?.pageRevision);
 }
 function authorizedRows(gen,phases,work){
  return transaction(['meta'],'readonly',(tx,set,abort)=>{
   const meta=tx.objectStore('meta'),sel=meta.get(selectionKey);
   sel.onsuccess=()=>{
    if(!eligible(sel.result,gen,work,phases)){abort(Error('Saved study changed or expired.'));return;}
    const req=meta.getAll(ownerRange(work.t.owner));
    req.onsuccess=()=>{if(req.result.some(r=>!rowValid(r)||r.command.scope.learnerId!==work.t.owner)){abort(Error('Retained journal needs recovery review. Nothing removed.'));return;}set(req.result.sort((a,b)=>a.ordinal-b.ordinal));};
   };
  });
 }
 async function originalRows(gen,phases=['partial','ready','offline']){
  if(config.originalSync!==true)return [];
  const v=await current(gen,phases);
  return authorizedRows(gen,phases,{t:v.t,token:v.s.token});
 }
 async function captureOriginal(gen,key,input){
  const {v,e,p}=await originalPage(gen,key);
  const request=cloneBounded(input);
  if(!['save','quiz'].includes(request?.op)||!exact(request,request.op==='save'?['op','target','checkpoint']:['op','target','answers']))fail('Invalid offline operation.');
  const m=p.originalCatalog.find(r=>same(targetOf(r),request.target));
  if(!m)fail('Worksheet target changed.');
  if(request.op==='save'){
   const cp=request.checkpoint,s=cp?.selection;
   if(!exact(cp,['schema_version','kind','selection','state'])||cp.schema_version!==1||cp.kind!=='draft'||!exact(s,['lesson','scenario','mode','view','page','family','target'])||
    ['lesson','scenario','mode','page','family'].some(k=>s[k]!==m[k])||!m.views.includes(s.view)||!same(s.target,m.targetDefinition))fail('Worksheet checkpoint target mismatch.');
  }else if(!Array.isArray(request.answers)||!m.choiceCounts.length||request.answers.length!==m.choiceCounts.length||
   request.answers.some((a,i)=>a===null?m.family!=='query':!Number.isInteger(a)||a<0||a>=m.choiceCounts[i]))fail('Original quiz choices invalid.');
  const operationId=crypto.randomUUID(),scope=scopeOf(v.t);
  return transaction(['meta'],'readwrite',(tx,set,abort)=>{
   const meta=tx.objectStore('meta'),sel=meta.get(selectionKey);
   sel.onsuccess=()=>{
    if(!eligible(sel.result,gen,{t:v.t,token:v.s.token},['offline'])){abort(Error('Saved study changed or expired.'));return;}
    const req=meta.getAll(allRange());
    req.onsuccess=()=>{try{
     const rows=req.result;if(rows.some(r=>!rowValid(r)))fail('Retained journal needs recovery review. Nothing removed.');
     if(rows.length>=2000||rows.filter(r=>r.state!=='confirmed').length>=100)fail('Pending retention limit reached. Export current inputs; no earlier record was removed.');
     const previous=request.op==='save'?rows.filter(r=>r.command.op==='save'&&same(r.command.scope,scope)&&same(r.command.target,request.target)).sort((a,b)=>b.ordinal-a.ordinal)[0]:null;
     // No implicit rebase. Chain later device saves to the exact predecessor;
     // if it conflicts, later operations cannot leapfrog it on reconnect.
     // A device-resolved chain always has a later replacement row; a server
     // resolution adopts the recovered revision as the new explicit base.
     if(previous?.state==='resolved'&&previous.resolution.choice!=='server')fail('Worksheet recovery review incomplete. Nothing removed.');
     const adopted=previous?.state==='resolved';
     const expected=adopted?previous.resolution.revision:previous?previous.command.expectedRevision+1:0;
     if(request.op==='save'&&(!Number.isSafeInteger(expected)||expected>=2147483647))fail('Worksheet revision limit reached.');
     const command={op:request.op,scope,target:request.target,operationId,...(request.op==='save'?{expectedRevision:expected,checkpoint:request.checkpoint}:{answers:request.answers})};
     const ordinal=Math.max(0,...rows.map(r=>r.ordinal))+1;
     if(!Number.isSafeInteger(ordinal))fail('Offline journal sequence exhausted.');
     const row={ordinal,state:'pending',dependsOn:previous&&!adopted&&previous.state!=='confirmed'?previous.command.operationId:null,
      command,ticket:v.m.ticket,proof:v.proofs[e.key],queuedAt:Date.now(),receipt:null};
     const bytes=rows.reduce((n,r)=>n+encoder.encode(JSON.stringify(r)).length,0)+encoder.encode(JSON.stringify(row)).length;
     if(bytes>16*1024*1024)fail('Offline journal retention limit reached. No earlier record was removed.');
     meta.add(row,rowKey(scope.learnerId,operationId));set({operationId});
    }catch(e){abort(e);}};
   };
  });
 }
 async function loadOriginal(gen,key,input){
  const {v,p}=await originalPage(gen,key),q=cloneBounded(input);
  if(q?.op==='check'&&exact(q,['op']))return true;
  if(!q||!['load','resume'].includes(q.op)||!exact(q,q.op==='load'?['op','target']:['op','family']))fail('Invalid saved worksheet read.');
  const allowed=p.originalCatalog.filter(r=>q.op==='load'?same(targetOf(r),q.target):r.family===q.family);
  if(!allowed.length)fail('Saved worksheet target unavailable.');
  const rows=await originalRows(gen,['offline']);
  const row=rows.filter(r=>r.command.op==='save'&&matched(r,v)&&allowed.some(m=>same(targetOf(m),r.command.target))).at(-1);
  await current(gen,['offline']);
  if(row?.state==='resolved'&&row.resolution.choice==='server'){
   // The explicitly kept server copy is what this device now restores.
   const source=rows.find(r=>r.command.operationId===row.resolution.by),record=source?.recovery?.record;
   return record?{target:record.target,checkpoint:record.checkpoint,pending:false,recovered:true}:null;
  }
  return row?{target:row.command.target,checkpoint:row.command.checkpoint,pending:!['confirmed','resolved'].includes(row.state)}:null;
 }
 function receiptMatches(record,command){
  if(!record||!pos(record.seq)||record.operationId!==command.operationId||!same(record.scope,command.scope)||!same(record.target,command.target)||
   typeof record.recordedAt!=='string'||!Number.isFinite(Date.parse(record.recordedAt)))return false;
  const common=['seq','operationId','kind','scope','target','recordedAt'];
  if(command.op==='save')return exact(record,[...common,'revision','checkpoint'])&&record.kind==='worksheet'&&record.revision===command.expectedRevision+1&&same(record.checkpoint,command.checkpoint);
  return exact(record,[...common,'title','answers','correct','score','total'])&&record.kind==='quiz'&&typeof record.title==='string'&&record.title.length<=200&&
   same(record.answers,command.answers)&&Array.isArray(record.correct)&&record.correct.every(x=>typeof x==='boolean')&&record.total===command.answers.length&&
   record.correct.length===record.total&&record.score===record.correct.filter(Boolean).length;
 }
 async function acceptOriginal(gen,row,reply){
  const phases=['partial','ready'],v=await current(gen,phases);
  if(!rowValid(row)||row.state!=='pending'||!matched(row,v))fail('Account, package or original lesson changed. Pending operation retained.');
  let next;
  if(exact(reply,['state','value'])&&reply.state==='ok'&&exact(reply.value,['status','record'])&&['saved','duplicate'].includes(reply.value.status)&&receiptMatches(reply.value.record,row.command))
   next={...row,state:'confirmed',receipt:structuredClone(reply.value.record)};
  else if(reply?.state==='conflict'&&(exact(reply,['state'])||exact(reply,['state','revision'])&&Number.isInteger(reply.revision)&&reply.revision>=0&&reply.revision<=2147483647))
   next={...row,state:'conflict',conflictRevision:reply.revision??null};
  else fail('Receipt did not match the frozen operation. Pending work retained.');
  return transaction(['meta'],'readwrite',(tx,set,abort)=>{
   const meta=tx.objectStore('meta'),sel=meta.get(selectionKey);
   sel.onsuccess=()=>{
    if(!eligible(sel.result,gen,{t:v.t,token:v.s.token},phases)){abort(Error('Saved study changed or expired.'));return;}
    const key=rowKey(v.t.owner,row.command.operationId),req=meta.getAll(allRange());
    req.onsuccess=()=>{try{
     const rows=req.result,old=rows.find(r=>r.command?.operationId===row.command.operationId&&r.command.scope.learnerId===v.t.owner);
     if(!old||!same(old,row))fail('Pending operation changed in another tab. Nothing removed.');
     const bytes=rows.reduce((n,r)=>n+encoder.encode(JSON.stringify(r)).length,0)-encoder.encode(JSON.stringify(old)).length+encoder.encode(JSON.stringify(next)).length;
     if(bytes>16*1024*1024)fail('Receipt retention limit reached. Retry after recovery review; pending work kept.');
     meta.put(next,key);set(next);
    }catch(e){abort(e);}};
   };
  });
 }
 // Explicit recovery of an existing server worksheet revision for a retained
 // revision conflict, then an explicit device decision. Nothing is removed:
 // the conflicting chain is marked resolved and kept for export. Keeping the
 // device copy queues one new save of the newest device checkpoint at the
 // recovered revision; the server CAS still refuses it if the server moved.
 function recoverable(row){return rowValid(row)&&row.state==='conflict'&&row.command.op==='save'&&Number.isSafeInteger(row.conflictRevision);}
 async function catalogRow(v,target){
  const e=v.entries.find(x=>x.type==='lesson'&&x.section===target.section&&x.lesson===target.page&&x.pageRevision===target.pageRevision);
  const bytes=e&&await readItem(v.t.owner,e),p=bytes&&parseLesson(bytes,e);
  const m=p&&Array.isArray(p.originalCatalog)?p.originalCatalog.find(r=>same(targetOf(r),target)):null;
  if(!m)fail('Saved lesson changed. Device copy retained; export it for review.');
  return {e,m};
 }
 function recoveredRecord(value,row,m){
  if(!exact(value,['revision','record'])||!Number.isSafeInteger(value.revision)||value.revision<0||value.revision>=2147483647)return false;
  if(value.revision===0)return value.record===null;
  const r=value.record,cp=r?.checkpoint,s=cp?.selection;
  if(!exact(r,['seq','operationId','kind','scope','target','recordedAt','revision','checkpoint'])||!pos(r.seq)||!uuid(r.operationId)||r.kind!=='worksheet'||
   r.revision!==value.revision||!same(r.scope,row.command.scope)||!same(r.target,row.command.target)||typeof r.recordedAt!=='string'||!Number.isFinite(Date.parse(r.recordedAt)))return false;
  if(!exact(cp,['schema_version','kind','selection','state'])||cp.schema_version!==1||cp.kind!=='draft'||!exact(s,['lesson','scenario','mode','view','page','family','target'])||
   ['lesson','scenario','mode','page','family'].some(k=>s[k]!==m[k])||!m.views.includes(s.view)||!same(s.target,m.targetDefinition))return false;
  return same(cloneBounded(cp),cp);
 }
 function updateRows(gen,phases,v,work){
  return transaction(['meta'],'readwrite',(tx,set,abort)=>{
   const meta=tx.objectStore('meta'),sel=meta.get(selectionKey);
   sel.onsuccess=()=>{
    if(!eligible(sel.result,gen,{t:v.t,token:v.s.token},phases)){abort(Error('Saved study changed or expired.'));return;}
    const req=meta.getAll(allRange());
    req.onsuccess=()=>{try{
     const rows=req.result;if(rows.some(r=>!rowValid(r)))fail('Retained journal needs recovery review. Nothing removed.');
     const writes=work(rows);
     const changed=new Map(writes.map(r=>[r.command.operationId,r]));
     const bytes=rows.reduce((n,r)=>n+encoder.encode(JSON.stringify(changed.get(r.command.operationId)??r)).length,0)+
      writes.filter(r=>!rows.some(x=>x.command.operationId===r.command.operationId)).reduce((n,r)=>n+encoder.encode(JSON.stringify(r)).length,0);
     if(bytes>16*1024*1024)fail('Offline journal retention limit reached. Nothing removed; export current rows.');
     for(const r of writes)meta.put(r,rowKey(r.command.scope.learnerId,r.command.operationId));
     set(writes);
    }catch(e){abort(e);}};
   };
  });
 }
 async function recordRecovery(gen,row,reply){
  if(config.originalRecovery!==true)fail('Worksheet recovery unavailable.');
  const phases=['partial','ready'],v=await current(gen,phases);
  if(!recoverable(row)||!matched(row,v))fail('Account, package or original lesson changed. Conflict retained.');
  const {m}=await catalogRow(v,row.command.target);
  if(!exact(reply,['state','value'])||reply.state!=='ok'||!recoveredRecord(reply.value,row,m))fail('Server worksheet copy did not match this conflict. Nothing changed.');
  const recovery={revision:reply.value.revision,record:structuredClone(reply.value.record),fetchedAt:Date.now()};
  const [next]=await updateRows(gen,phases,v,rows=>{
   const old=rows.find(r=>r.command.operationId===row.command.operationId&&r.command.scope.learnerId===v.t.owner);
   if(!old||old.state!=='conflict'||!same(old.command,row.command))fail('Conflict changed in another tab. Nothing removed.');
   return [{...old,recovery}];
  });
  return next;
 }
 async function resolveOriginal(gen,row,choice){
  if(config.originalRecovery!==true)fail('Worksheet recovery unavailable.');
  if(!['server','device'].includes(choice))fail('Choose which worksheet copy to keep.');
  const phases=['partial','ready'],v=await current(gen,phases);
  if(!recoverable(row)||!matched(row,v))fail('Account, package or original lesson changed. Conflict retained.');
  const {e,m}=await catalogRow(v,row.command.target),proof=v.proofs[e.key];
  if(!proof)fail('Saved lesson proof unavailable. Check permission and updates.');
  const operationId=crypto.randomUUID();
  const writes=await updateRows(gen,phases,v,rows=>{
   const old=rows.find(r=>r.command.operationId===row.command.operationId&&r.command.scope.learnerId===v.t.owner);
   const r=old?.recovery;
   if(!old||old.state!=='conflict'||!same(old.command,row.command)||!exact(r,['revision','record','fetchedAt'])||!recoveredRecord({revision:r.revision,record:r.record},old,m))
    fail('Get the current server copy before choosing. Nothing changed.');
   // Every unconfirmed save of this exact target is behind the conflict.
   const chain=rows.filter(x=>x.command.op==='save'&&['pending','conflict'].includes(x.state)&&same(x.command.scope,old.command.scope)&&same(x.command.target,old.command.target))
    .sort((a,b)=>a.ordinal-b.ordinal);
   if(chain[0]?.command.operationId!==old.command.operationId||chain.filter(x=>x.state==='conflict').length!==1)fail('Worksheet chain changed. Nothing removed.');
   const resolution={choice,by:old.command.operationId,revision:r.revision,replacement:choice==='device'?operationId:null};
   const resolved=chain.map(x=>({...x,state:'resolved',resolution}));
   if(choice==='server')return resolved;
   const latest=chain.at(-1),ordinal=Math.max(0,...rows.map(x=>x.ordinal))+1;
   if(!Number.isSafeInteger(ordinal))fail('Offline journal sequence exhausted.');
   if(rows.length>=2000)fail('Retention limit reached. Export current rows; nothing removed.');
   const command={op:'save',scope:old.command.scope,target:old.command.target,operationId,expectedRevision:r.revision,checkpoint:latest.command.checkpoint};
   return [...resolved,{ordinal,state:'pending',dependsOn:null,command,ticket:v.m.ticket,proof,queuedAt:Date.now(),receipt:null,replaces:old.command.operationId}];
  });
  return {choice,resolved:writes.filter(x=>x.state==='resolved').length,operationId:choice==='device'?operationId:null};
 }
 // Independent authored outbox, in the same generation-fenced metadata store.
 const supplementKey=(owner,id)=>'supplement:'+owner+':'+id;
 const supplementRange=owner=>IDBKeyRange.bound('supplement:'+(owner?owner+':':''),'supplement:'+(owner?owner+':':'')+'\uffff');
 function validSupplement(q){
  const e=q?.event,s=q?.scope;
  if(!exact(q,['scope','event'])||!exact(s,['learnerId','packageId','packageVersion'])||!uuid(s.learnerId)||!uuid(s.packageId)||!pos(s.packageVersion)||
   !exact(e,['op','eventId','kind','section','lesson','pageRevision','contentId','contentVersion','answers'])||e.op!=='record'||!uuid(e.eventId)||
   !validTarget(e.section,e.lesson,127)||!e.lesson||!hex(e.pageRevision)||!Array.isArray(e.answers)||e.answers.length>12||
   e.answers.some(n=>!Number.isInteger(n)||n<0||n>5))return false;
  if(e.kind==='reading')return e.contentId===''&&e.contentVersion===0&&!e.answers.length;
  return uuid(e.contentId)&&pos(e.contentVersion)&&(e.kind==='material'&&!e.answers.length||e.kind==='quiz'&&e.answers.length>0);
 }
 function validSupplementRow(r){return !!r&&validSupplement(r.command)&&pos(r.ordinal)&&['pending','confirmed','conflict'].includes(r.state);}
 function supplementMatched(r,v){const e=r.command.event;return same(r.command.scope,scopeOf(v.t))&&v.entries.some(x=>x.type==='lesson'&&x.section===e.section&&x.lesson===e.lesson&&x.pageRevision===e.pageRevision);}
 function supplementReceipt(r,q){
  const e=q.event;
  return exact(r,['seq','eventId','kind','section','lesson','pageRevision','packageId','packageVersion','contentId','contentVersion','title','answers','correct','score','total','recordedAt'])&&
   pos(r.seq)&&r.packageId===q.scope.packageId&&r.packageVersion===q.scope.packageVersion&&
   ['eventId','kind','section','lesson','pageRevision','contentId','contentVersion'].every(k=>r[k]===e[k])&&same(r.answers,e.answers)&&
   typeof r.title==='string'&&r.title.length<=200&&Array.isArray(r.correct)&&r.correct.length===e.answers.length&&r.correct.every(x=>typeof x==='boolean')&&
   r.total===e.answers.length&&r.score===r.correct.filter(Boolean).length&&typeof r.recordedAt==='string'&&Number.isFinite(Date.parse(r.recordedAt));
 }
 async function supplementalRows(gen,phases=['partial','ready','offline']){
  if(config.supplementalSync!==true)return [];
  const v=await current(gen,phases);
  return transaction(['meta'],'readonly',(tx,set,abort)=>{
   const meta=tx.objectStore('meta'),sel=meta.get(selectionKey);
   sel.onsuccess=()=>{
    if(!eligible(sel.result,gen,{t:v.t,token:v.s.token},phases)){abort(Error('Saved study changed or expired.'));return;}
    const req=meta.getAll(supplementRange(v.t.owner));
    req.onsuccess=()=>{if(req.result.some(r=>!validSupplementRow(r)||r.command.scope.learnerId!==v.t.owner)){abort(Error('Authored journal needs recovery review. Nothing removed.'));return;}set(req.result.sort((a,b)=>a.ordinal-b.ordinal));};
   };
  });
 }
 async function captureSupplemental(gen,key,input){
  if(config.supplementalSync!==true)fail('Authored offline capture unavailable.');
  const {v,e,p}=await originalPage(gen,key),q=cloneBounded(input);
  if(!exact(q,['kind','contentId','contentVersion','answers']))fail('Invalid authored event.');
  const event={op:'record',eventId:crypto.randomUUID(),section:e.section,lesson:e.lesson,pageRevision:e.pageRevision,...q};
  const command={scope:scopeOf(v.t),event};
  if(!validSupplement(command))fail('Invalid authored event.');
  if(event.kind!=='reading'){
   const record=p.records.find(r=>r.id===event.contentId&&r.version===event.contentVersion);
   if(!record||record.packageId&&(record.packageId!==v.t.packageId||record.packageVersion!==v.t.packageVersion))fail('Saved material not authorized.');
   if(event.kind==='material'&&!['explanation','example','dataset','guided','assignment'].includes(record.kind))fail('Not an eligible material.');
   if(event.kind==='quiz'){
    const questions=record.blocks.filter(b=>b.kind==='question');
    if(record.kind!=='quiz'||event.answers.length!==questions.length||event.answers.some((a,i)=>a>=questions[i].choices.length))fail('Choose the required answers first.');
   }
  }
  return transaction(['meta'],'readwrite',(tx,set,abort)=>{
   const meta=tx.objectStore('meta'),sel=meta.get(selectionKey);
   sel.onsuccess=()=>{
    if(!eligible(sel.result,gen,{t:v.t,token:v.s.token},['offline'])){abort(Error('Saved study changed or expired.'));return;}
    const req=meta.getAll(supplementRange());
    req.onsuccess=()=>{try{
     const rows=req.result;if(rows.some(r=>!validSupplementRow(r)))fail('Authored journal needs recovery review.');
     if(rows.length>=2000||rows.filter(r=>r.state!=='confirmed').length>=100)fail('Authored retention limit reached. No records removed.');
     const ordinal=Math.max(0,...rows.map(r=>r.ordinal))+1;if(!pos(ordinal))fail('Authored journal sequence exhausted.');
     const row={ordinal,state:'pending',command,ticket:v.m.ticket,proof:v.proofs[e.key],queuedAt:Date.now(),receipt:null};
     if(rows.reduce((n,r)=>n+encoder.encode(JSON.stringify(r)).length,0)+encoder.encode(JSON.stringify(row)).length>4*1024*1024)fail('Authored retention byte limit reached.');
     meta.add(row,supplementKey(v.t.owner,event.eventId));set({eventId:event.eventId});
    }catch(e){abort(e);}};
   };
  });
 }
 async function acceptSupplemental(gen,row,reply){
  if(config.supplementalSync!==true)fail('Authored offline sync unavailable.');
  const phases=['partial','ready'],v=await current(gen,phases);
  if(!validSupplementRow(row)||row.state!=='pending'||!supplementMatched(row,v))fail('Account, package or lesson changed. Pending event retained.');
  let next;
  if(exact(reply,['state','value'])&&reply.state==='ok'&&supplementReceipt(reply.value,row.command))next={...row,state:'confirmed',receipt:structuredClone(reply.value)};
  else if(exact(reply,['state'])&&reply.state==='conflict')next={...row,state:'conflict'};
  else fail('Authored receipt did not match. Pending event retained.');
  return transaction(['meta'],'readwrite',(tx,set,abort)=>{
   const meta=tx.objectStore('meta'),sel=meta.get(selectionKey);
   sel.onsuccess=()=>{
    if(!eligible(sel.result,gen,{t:v.t,token:v.s.token},phases)){abort(Error('Saved study changed or expired.'));return;}
    const req=meta.getAll(supplementRange());
    req.onsuccess=()=>{try{
     const rows=req.result,key=supplementKey(v.t.owner,row.command.event.eventId),old=rows.find(r=>r.command?.scope?.learnerId===v.t.owner&&r.command.event.eventId===row.command.event.eventId);
     if(!old||!same(old,row))fail('Authored event changed in another tab. Nothing removed.');
     if(rows.reduce((n,r)=>n+encoder.encode(JSON.stringify(r)).length,0)-encoder.encode(JSON.stringify(old)).length+encoder.encode(JSON.stringify(next)).length>4*1024*1024)fail('Authored receipt retention limit reached.');
     meta.put(next,key);set(next);
    }catch(e){abort(e);}};
   };
  });
 }
 return Object.freeze({name,hex,uuid,digest,manifest,selection,replace,block,current,touch,parseLesson,readItem,save,progress,
  captureSupplemental,supplementalRows,acceptSupplemental,supplementalSync:config.supplementalSync===true,
  captureOriginal,loadOriginal,originalRows,acceptOriginal,originalSync:config.originalSync===true,
  recordRecovery,resolveOriginal,originalRecovery:config.originalRecovery===true});
})({"jwk":{"kty":"EC","crv":"P-256","x":"YEPkDLmMTJjwLeDlQIzW8ui-1WE-OlQy9Nk4AHDKF_U","y":"L6H7xUTWgfV9zxsM3G9OaOfbdC_DAuJCztPpU1XSZMc"},"origin":"https://celeritas7.github.io","pages":[["Section_1_Study.html"],["Section_2_Study.html"],["Section_3_Study.html"],["Section_4_Study.html"],["Section_5_Study.html","Section_5_Conditional_Formatting.html","Section_5_Lookups.html"],["Section_6_Study.html","Section_6_PivotTables.html","Section_6_Charts.html"],["Section_7_Study.html","Section_7_Transform.html","Section_7_Combine.html","Section_7_Refresh.html"]],"originalSync":true,"supplementalSync":true,"originalRecovery":true}));