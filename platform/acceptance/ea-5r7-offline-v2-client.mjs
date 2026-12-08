// Shared browser and worker runtime for the isolated Step 4 v2 review.
// No owner/v1/original-pending database is opened or modified here.
export function offlineV2Client(config){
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
   if(!exact(p,['schema','section','lesson','pageRevision','html','hashes','records'])||p.schema!==1||p.section!==e.section||p.lesson!==e.lesson||p.pageRevision!==e.pageRevision||
    typeof p.html!=='string'||!Array.isArray(p.hashes)||p.hashes.length>40||p.hashes.some(s=>typeof s!=='string'||!/^'sha256-[A-Za-z0-9+/]{43}='$/.test(s))||
    !Array.isArray(p.records)||p.records.length>120)return null;
   const ids=new Set();
   for(const v of p.records){
    if(!uuid(v?.id)||ids.has(v.id)||!pos(v.version)||!pos(v.revision)||v.status!=='published'||v.section!==e.section||v.lesson&&v.lesson!==e.lesson||!Array.isArray(v.blocks))return null;
    ids.add(v.id);
    for(const b of v.blocks)if(b?.kind==='question'&&(!exact(b,['kind','prompt','choices'])||!Array.isArray(b.choices)))return null;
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
 return Object.freeze({name,hex,uuid,digest,manifest,selection,replace,block,current,touch,parseLesson,readItem,save,progress});
}
