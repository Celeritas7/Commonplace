/* N5R-D1: candidate 28 Calendar-owned read cache. Never a publication source. */
(function(root){
 'use strict';
 const C=typeof module==='object'&&module.exports?require('./sukkiri-writer.js'):root.SkN5C;
 const paths=['away','done','overrides','block','show','wm','garbage'],protocol='calendar.shared.collection.v1',doc='calapp_sukkiri';
 // Candidate 35 keeps the original row limit and reserves envelope bytes.
 // This exact client slot limit is not a total browser-origin quota.
 const MAX_ROWS=1024,LIMIT=2400000;
 const obj=x=>!!x&&typeof x==='object'&&!Array.isArray(x),hash=x=>typeof x==='string'&&/^[0-9a-f]{32}$/.test(x);
 const bytes=x=>new TextEncoder().encode(x).length,own=(x,k)=>Object.hasOwn(x,k);
 const exact=(x,keys)=>obj(x)&&Object.keys(x).length===keys.length&&keys.every(k=>own(x,k));
 const safeId=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,200}$/.test(x);
 const color=x=>x==null||typeof x==='string'&&/^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(x);
 const icons=['flame','recycle','bottle','can','paper','trash','leaf','box','battery','glass'];
 const stamp=x=>typeof x==='string'&&Number.isFinite(Date.parse(x));
 const date=x=>{
  if(x==='')return true;
  if(typeof x!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(x)||x.startsWith('0000-'))return false;
  const n=new Date(x+'T00:00:00Z');return Number.isFinite(n.getTime())&&n.toISOString().slice(0,10)===x;
 };
 function garbage(v){
  return obj(v)&&safeId(v.id)&&typeof v.label==='string'&&(!own(v,'short')||typeof v.short==='string')&&
   (!own(v,'jp')||typeof v.jp==='string')&&
   (v.icon==null||v.icon===''||icons.includes(v.icon))&&color(v.color)&&
   Array.isArray(v.days)&&v.days.every(n=>Number.isInteger(n)&&n>=0&&n<=6)&&
   Array.isArray(v.weeks)&&v.weeks.every(n=>Number.isInteger(n)&&n>=1&&n<=5);
 }
 function value(path,v){
  if(path==='away'&&Array.isArray(v)&&v.every(x=>x!==''&&date(x)))return C.clone(v);
  if(['show','wm'].includes(path)&&typeof v==='boolean')return v;
  if(['done','block','overrides'].includes(path)&&obj(v)&&Object.values(v).every(x=>path==='overrides'?['due','before','after','skip'].includes(x):typeof x==='boolean'))return C.clone(v);
  if(path==='garbage'&&Array.isArray(v)&&v.every(garbage)&&new Set(v.map(x=>x.id)).size===v.length)return C.clone(v);
  throw Error('Calendar '+path+' value is not safe to render.');
 }
 function byteOrder(a,b){
  const enc=new TextEncoder(),x=enc.encode(a),y=enc.encode(b);
  for(let i=0;i<Math.min(x.length,y.length);i++)if(x[i]!==y[i])return x[i]-y[i];
  return x.length-y.length;
 }
 function check(v,owner,path){
  if(!paths.includes(path)||!exact(v,['protocol','owner','consumer','source_app','doc','path','status','revision','max_seq','records'])||
    v.protocol!==protocol||v.owner!==owner||v.consumer!=='sukkiri'||v.source_app!=='cal'||v.doc!==doc||v.path!==path||
    !Array.isArray(v.records))
   throw Error('Calendar collection identity or shape was not confirmed.');
  if(v.records.length>MAX_ROWS)throw Error('Calendar collection exceeds the retained-row capacity (1024).');
  if(v.records.length===0){
   if(v.status!=='absent'||v.revision!==null||v.max_seq!==null)throw Error('Sukkiri absence evidence was not confirmed.');
   return v;
  }
  if(!hash(v.revision)||!Number.isSafeInteger(v.max_seq)||v.max_seq<0)
   throw Error('Calendar collection revision was not confirmed.');
  let prev=null,max=0,nBad=0,nLive=0,nScalar=0,nItems=0;
  for(const s of v.records){
   const t=s?.target,row=s?.record,k=t?.key;
   if(!exact(s,['protocol','owner','target','revision','record'])||s.protocol!=='calendar.shared.v1'||s.owner!==owner||!hash(s.revision)||
    !exact(t,['doc','app','path','key'])||t.doc!==doc||t.app!=='cal'||t.path!==path||typeof k!=='string'||
    !exact(row,['user_id','doc','path','item_key','owner_app','value','seq','updated_by','deleted_at','updated_at'])||
    row.user_id!==owner||row.doc!==doc||row.path!==path||row.item_key!==k||row.owner_app!=='cal'||
    !Number.isSafeInteger(row.seq)||row.seq<0||!(row.updated_by===null||typeof row.updated_by==='string')||
    !(row.deleted_at===null||stamp(row.deleted_at))||!stamp(row.updated_at)||prev!==null&&byteOrder(prev,k)>=0)
    throw Error('Calendar collection row identity or ordering was not confirmed.');
   prev=k;max=Math.max(max,row.seq);
   if(bytes(k)>1024||/[\x00-\x1f\x7f-\x9f]/.test(k)||path!=='garbage'&&k!=='')nBad++;
   if(k!=='')nItems++;
   if(row.deleted_at===null){nLive++;if(k==='')nScalar++;}
  }
  // Candidate 28 classifies structure, not semantic renderability.
  const expected=nBad?'unreviewed':nScalar&&nItems?'mixed':!nLive?'deleted':nScalar?'scalar':'items';
  if(v.max_seq!==max||v.status!==expected)throw Error('Calendar collection status or sequence was not confirmed.');
  return v;
 }
 function project(v){
  if(!v||v.status==='absent'||v.status==='deleted')return null;
  if(v.status==='mixed'||v.status==='unreviewed')throw Error('Calendar collection needs legacy reconciliation.');
  const live=v.records.filter(s=>s.record.deleted_at===null);
  if(v.path!=='garbage'){
   if(v.status!=='scalar'||live.length!==1)throw Error('Calendar practical value is not a reviewed scalar.');
   return value(v.path,live[0].record.value);
  }
  let rules;
  if(v.status==='scalar'){
   rules=live[0].record.value;
   // Live legacy null is not a deletion. It is an explicit no-rule fallback.
   if(rules===null)rules=[];
  }else{
   if(!live.every(s=>s.record.value?.id===s.target.key))throw Error('Calendar garbage item key needs review.');
   rules=live.map(s=>s.record.value);
  }
  return value('garbage',rules);
 }
 // N5C stored only per-path values and aggregate sequences. Preserve its
 // original owner slot unchanged; never invent row IDs or tombstones.
 function legacyEntry(raw,owner,path){
  if(raw===null)return null;
  if(bytes(raw)>262144)throw Error('Legacy Calendar cache exceeds its original limit.');
  const slot=JSON.parse(raw);
  if(!exact(slot,['owner','paths'])||slot.owner!==owner||!obj(slot.paths))
   throw Error('Legacy Calendar cache identity was not confirmed.');
  if(!own(slot.paths,path))return null;
  const e=slot.paths[path];
  if(!exact(e,['seq','value'])||!Number.isSafeInteger(e.seq)||e.seq<0)
   throw Error('Legacy Calendar cache sequence was not confirmed.');
  return {seq:e.seq,value:value(path,e.value)};
 }
 function advanceLegacy(old,next){
  if(!old||next.status==='absent')return;
  const proposed=project(next);
  if(next.max_seq<old.seq||next.max_seq===old.seq&&!C.same(proposed,old.value))
   throw Error('Older or inconsistent Calendar collection cannot replace the legacy cache.');
 }
 function advance(old,next){
  if(!old)return;
  if(next.status==='absent')throw Error('Calendar collection absence is not deletion evidence.');
  if(next.max_seq<old.max_seq||next.max_seq===old.max_seq&&!C.same(old,next)||
     next.revision===old.revision&&!C.same(old,next))
   throw Error('Older or inconsistent Calendar collection retained for review.');
  const retained=new Map(next.records.map(s=>[s.target.key,s]));
  for(const before of old.records){
   const after=retained.get(before.target.key);
   if(!after)throw Error('Missing retained Calendar key requires reconciliation.');
   if(after.record.seq<before.record.seq||
    after.record.seq===before.record.seq&&!C.same(after,before)||
    after.revision===before.revision&&!C.same(after,before))
    throw Error('Older or inconsistent Calendar row retained for review.');
  }
  const known=new Set(old.records.map(s=>s.target.key));
  if(next.records.some(s=>!known.has(s.target.key)&&s.record.seq<=old.max_seq))
   throw Error('Unreviewed older Calendar row appeared.');
 }
 function create({scope,client,storage,locks}){
  const owner=scope.owner,last=Object.fromEntries(paths.map(p=>[p,null])),
   legacy=Object.fromEntries(paths.map(p=>[p,null])),
   notes=Object.fromEntries(paths.map(p=>[p,'cached']));
  const key=path=>'sk-n5r-d1-calendar-v1:'+owner+':'+path,legacyKey='sk-n5c-calendar-read-v1:'+owner;
  function load(path){
   scope.assert();const raw=storage.getItem(key(path));
   if(raw===null){
    if(last[path])throw Error('Saved Calendar collection disappeared; last confirmed value retained.');
    try{
     const e=legacyEntry(storage.getItem(legacyKey),owner,path),prior=legacy[path];
     if(prior&&(!e||e.seq<prior.seq||e.seq===prior.seq&&!C.same(e,prior)))
      throw Error('Legacy Calendar cache changed without newer evidence.');
     if(e)legacy[path]=e;
    }catch(e){
     // Preserve invalid legacy bytes. A fresh complete, scoped snapshot
     // may establish evidence if there is no validated newer baseline.
     notes[path]='legacy cache held: '+(e instanceof SyntaxError?'invalid saved JSON':e.message);
    }
    return null;
   }
   if(bytes(raw)>LIMIT)throw Error('Saved Calendar collection exceeds the local cache limit.');
   const slot=JSON.parse(raw);
   if(!exact(slot,['version','owner','path','collection'])||slot.version!==1||slot.owner!==owner||slot.path!==path)
    throw Error('Saved Calendar collection belongs to an unreviewed cache.');
   const v=check(slot.collection,owner,path);
   if(v.status==='absent')throw Error('Saved absence is not a confirmed collection.');
   project(v);advanceLegacy(legacy[path],v);advance(last[path],v);
   last[path]=C.clone(v);return raw;
  }
  function current(){
   scope.assert();const values={},details={};
   for(const path of paths){
    let readable=true;
    try{load(path);}catch(e){readable=false;notes[path]='cache held: '+(e instanceof SyntaxError?'invalid saved JSON':e.message);}
    const v=last[path],old=!v&&readable?legacy[path]:null,projected=v?project(v):old?C.clone(old.value):null;
    if(projected!==null)values[path]=projected;
    details[path]={status:v?.status??(old?'legacy':'unknown'),revision:v?.revision??null,max_seq:v?.max_seq??old?.seq??null,note:notes[path]};
   }
   return {values,details};
  }
  async function refresh(path){
   scope.assert();if(!paths.includes(path))throw Error('Unreviewed Calendar collection path.');
   try{
    const r=await client.rpc('ga_calendar_collection_read',{p_consumer:'sukkiri',p_path:path});scope.assert();
    if(r?.error){
     if(r.error.code==='22023'&&r.error.message==='calendar collection exceeds review limit')
      throw Error('Calendar collection exceeds the reviewed server capacity; retained last confirmed value.');
     throw Error('Calendar collection unavailable; retained last confirmed value.');
    }
    // Measure the full canonical slot before cloning/projecting the
    // collection. Never trim records or substitute a smaller projection.
    const data=check(r?.data,owner,path);
    const encoded=C.canonical({version:1,owner,path,collection:data});
    if(bytes(encoded)>LIMIT)throw Error('Calendar collection exceeds the local cache limit.');
    const v=JSON.parse(encoded).collection;project(v);
    if(!locks?.request)throw Error('Calendar cache update paused: Web Locks required.');
    await locks.request(key(path),{signal:scope.signal},async()=>{
     scope.assert();const previous=load(path);
     if(v.status==='absent'){
      notes[path]=last[path]||legacy[path]?'absent: retained last confirmed value':'absent: local fallback';return;
     }
     if(!last[path])advanceLegacy(legacy[path],v);
     advance(last[path],v);
     if(last[path]&&C.same(last[path],v)){notes[path]='confirmed';return;}
     if(storage.getItem(key(path))!==previous)throw Error('Saved Calendar collection changed; review again.');
     // Web Storage replacement is atomic on quota failure. Do not evict
     // any other owner/path, journal, legacy slot or private data.
     try{storage.setItem(key(path),encoded);}catch(e){
      if(e?.name==='QuotaExceededError')throw Error('Calendar cache storage quota reached. Last confirmed value retained; saved work was not cleared.');
      throw e;
     }
     if(storage.getItem(key(path))!==encoded)throw Error('Calendar collection was not durably stored.');
     last[path]=v;notes[path]='confirmed';
    });
   }catch(e){
    scope.assert();notes[path]='held: '+(e instanceof SyntaxError?'invalid collection JSON':e.message||'read not confirmed');
   }
   scope.assert();return current();
  }
  return {key,legacyKey,current,refresh};
 }
 const api={paths,protocol,check,project,advance,legacyEntry,advanceLegacy,create};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.SkN5RD1=api;
})(typeof globalThis!=='undefined'?globalThis:this);
