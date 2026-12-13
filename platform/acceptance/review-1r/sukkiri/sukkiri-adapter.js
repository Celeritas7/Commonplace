/* N5C writer and N5R-D1 read-only adapter; no grouped-view or direct-write fallback. */
(function(root){
 'use strict';
 const C=typeof module==='object'&&module.exports?require('./sukkiri-writer.js'):root.SkN5C;
 const R=typeof module==='object'&&module.exports?require('./calendar-collection-cache.js'):root.SkN5RD1;
 const blocked=()=>{throw Error('Legacy Sukkiri shared writes disabled. Review the saved draft.');};
 function SukkiriHub(sb,opts){
  const {scope,storage,locks,project}=opts,client=C.accountClient(sb,scope);
  const writer=C.createWriter({scope,client,storage,locks,project,newId:opts.newId,privateStore:opts.privateStore});
  const cache=R.create({scope,client,storage,locks}),flights=new Map();
  async function refreshPath(path,onRemote){
   scope.assert();let job=flights.get(path);
   if(!job){
    job=cache.refresh(path);flights.set(path,job);
    job.then(()=>{if(flights.get(path)===job)flights.delete(path);},()=>{if(flights.get(path)===job)flights.delete(path);});
   }
   await job;scope.assert();
   if(onRemote)await onRemote(cache.current());scope.assert();
   return cache.current();
  }
  async function pullCalendar(onRemote){
   scope.assert();await Promise.all(R.paths.map(path=>refreshPath(path,onRemote)));
   scope.assert();return cache.current().values;
  }
  return {writer,pullCalendar,calendarCache:()=>cache.current().values,calendarState:()=>cache.current(),
   isCalendarCacheKey:k=>k===cache.legacyKey||R.paths.some(p=>k===cache.key(p)),
   hub:{put:blocked,remove:blocked},syncCycles:blocked,syncGarbage:blocked};
 }
 const api={SukkiriHub};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.SkN5CAdapter=api;
})(typeof globalThis!=='undefined'?globalThis:this);
