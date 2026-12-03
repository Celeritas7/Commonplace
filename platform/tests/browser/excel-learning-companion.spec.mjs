import {test,expect} from "@playwright/test";

// Real Chromium IndexedDB; all sources and scopes are fictional. No hosted
// service, account, existing browser installation or learner data is touched.
async function load(page){
  await page.goto("/platform/package.json");
  await page.evaluate(async()=>{
    const s=await import("/platform/learning-records/companion-store.mjs");
    const f=await import("/platform/tests/fixtures/excel-learning-source.mjs");
    const u=await import("/platform/offline/database.mjs");
    window.lr={...s,...f,...u};
  });
}
test("R4-1B1 real companion import: reopen, collisions, raw provenance, owner isolation and old U8 coexistence",async({page})=>{
  await load(page);
  const result=await page.evaluate(async()=>{
    const lr=window.lr, f=await lr.fixture(), controller=new AbortController();
    const open=(scope=lr.scope)=>lr.openLearningRecords({scope,signal:controller.signal,assertActive:()=>true});
    let old=await lr.openOwnedDatabase(lr.scope.namespace);
    await old.put("study",f.binding.sourceKey,f.row.data);
    await old.put("packs","fixture-pack",{marker:"old shell pack retained"});
    old.close();
    let store=await open();
    const capture=await store.captureLegacySource(f.capture);
    const one=await store.importNext(capture.id,f.binding,{limit:2});
    const before=await store.readPage();
    store.close();
    store=await open();
    const resumed=await store.readSource(capture.id);
    let status="pending";
    while(status!=="complete")status=(await store.importNext(capture.id,f.binding,{limit:2})).status;
    const completed=await store.readSource(capture.id);
    const first=await store.readPage({limit:2});
    const rows=[...first.rows];let cursor=first.next,done=first.complete;
    while(!done){const p=await store.readPage({after:cursor,upper:first.upper,limit:2});rows.push(...p.rows);cursor=p.next;done=p.complete;}
    const collision=await store.readIdentity(lr.id(1));
    const firstLinks=await store.readLinks(capture.id,{limit:3});
    let links=[...firstLinks.rows],lp=firstLinks;
    while(!lp.complete){lp=await store.readLinks(capture.id,{after:lp.next,limit:3});links.push(...lp.rows);}
    const same=await store.captureLegacySource(f.capture);
    const formatted=await store.captureLegacySource({...f.capture,raw:JSON.stringify(f.row,null,2)});
    status="pending";
    while(status!=="complete")status=(await store.importNext(formatted.id,f.binding)).status;
    const afterFormat=await store.readPage();
    const formattedMeta=await store.readSource(formatted.id);
    const backup=await store.captureLegacySource({...f.capture,origin:"v1-backup-record",locator:"fictional-set/record/0",raw:JSON.stringify(f.row.data)});
    await store.importNext(backup.id,f.binding);
    const inventory=await store.listSources({limit:2});
    const tail=await store.listSources({after:inventory.next,limit:2});
    const b=await open(lr.other),otherPage=await b.readPage(),otherSources=await b.listSources();
    let blocked=false;try{await b.readSource(capture.id);}catch{blocked=true;}b.close();
    old=await lr.openOwnedDatabase(lr.scope.namespace);
    const preserved=await old.get("study",f.binding.sourceKey),pack=await old.get("packs","fixture-pack");
    old.close();store.close();
    return {before:before.rows.length,checkpoint:one.source.cursor.ordinal,resumed:resumed.meta.cursor.ordinal,
      raw:completed.raw===f.capture.raw,counts:completed.meta.counts,status:completed.meta.status,
      identities:rows.map(x=>x.sealed.record.event_id),sequences:rows.map(x=>x.sequence),
      collision,links:links.map(x=>x.ordinal),same:same.id===capture.id,
      afterFormat:afterFormat.rows.length,formattedCounts:formattedMeta.meta.counts,
      inventory:inventory.rows.length+tail.rows.length,other:otherPage.rows.length,otherSources:otherSources.rows.length,
      blocked,unchanged:JSON.stringify(preserved)===JSON.stringify(f.row.data),pack};
  });
  expect(result).toMatchObject({before:2,checkpoint:2,resumed:2,raw:true,
    counts:{new:5,collision:1,duplicate:2,quarantined:2,empty:0},status:"complete-with-quarantine",
    sequences:[1,2,3,4,5,6],collision:{variantCount:2,collision:true},
    links:[0,1,2,3,4,5,6,7,8,9],same:true,afterFormat:6,
    formattedCounts:{new:0,collision:0,duplicate:8,quarantined:2,empty:0},
    inventory:3,other:0,otherSources:0,blocked:true,unchanged:true,pack:{marker:"old shell pack retained"}});
  expect(new Set(result.identities).size).toBe(5);
});

test("R4-1B1 real transaction abort keeps raw source, checkpoint and all previously committed variants; retry is idempotent",async({page})=>{
  await load(page);
  const result=await page.evaluate(async()=>{
    const lr=window.lr,f=await lr.fixture(),controller=new AbortController();
    const open=()=>lr.openLearningRecords({scope:lr.scope,signal:controller.signal,assertActive:()=>true});
    let store=await open(),c=await store.captureLegacySource(f.capture);
    await store.importNext(c.id,f.binding,{limit:1});
    const original=IDBObjectStore.prototype.add;let calls=0,failed=false;
    IDBObjectStore.prototype.add=function(...args){
      if(this.name==="links"&&++calls===2)throw new DOMException("synthetic quota injection","QuotaExceededError");
      return original.apply(this,args);
    };
    try{await store.importNext(c.id,f.binding,{limit:3});}catch(e){failed=e.name==="QuotaExceededError";}
    finally{IDBObjectStore.prototype.add=original;}
    const after=await store.readSource(c.id), pageAfter=await store.readPage(), links=await store.readLinks(c.id);
    store.close();store=await open();
    let status="pending";while(status!=="complete")status=(await store.importNext(c.id,f.binding)).status;
    const saved=await store.readPage(),done=await store.readSource(c.id);
    const repeated=await store.importNext(c.id,f.binding);
    store.close();
    return {failed,raw:after.raw===f.capture.raw,checkpoint:after.meta.cursor.ordinal,variants:pageAfter.rows.length,
      links:links.rows.length,retry:saved.rows.length,done:done.meta.cursor.ordinal,repeated:repeated.status};
  });
  expect(result).toEqual({failed:true,raw:true,checkpoint:1,variants:1,links:1,retry:6,done:10,repeated:"complete"});
});

test("R4-1B1 independent tabs serialize variant insertion and source checkpoint; aborting scope cannot reassign records",async({page})=>{
  await load(page);
  const result=await page.evaluate(async()=>{
    const lr=window.lr,f=await lr.fixture(),a=new AbortController(),b=new AbortController();
    let active=true;
    const x=await lr.openLearningRecords({scope:lr.scope,signal:a.signal,assertActive:()=>active});
    const y=await lr.openLearningRecords({scope:lr.scope,signal:b.signal,assertActive:()=>true});
    const [c,d]=await Promise.all([x.captureLegacySource(f.capture),y.captureLegacySource(f.capture)]);
    await Promise.all([x.importNext(c.id,f.binding,{limit:2}),y.importNext(d.id,f.binding,{limit:2})]);
    let status="pending";while(status!=="complete")status=(await y.importNext(c.id,f.binding,{limit:2})).status;
    active=false;a.abort();
    let blocked=false;try{await x.readPage();}catch{blocked=true;}
    const rows=await y.readPage(),m=await y.readSource(c.id),links=await y.readLinks(c.id);
    x.close();y.close();
    return {same:c.id===d.id,blocked,variants:rows.rows.length,ordinals:links.rows.map(l=>l.ordinal),
      checkpoint:m.meta.cursor.ordinal,counts:m.meta.counts};
  });
  expect(result).toEqual({same:true,blocked:true,variants:6,ordinals:[0,1,2,3,4,5,6,7,8,9],
    checkpoint:10,counts:{new:5,collision:1,duplicate:2,quarantined:2,empty:0}});
});

test("R4-1B1 pages beyond the old attempt cap and a captured upper checkpoint excludes later imports",async({page})=>{
  await load(page);
  const result=await page.evaluate(async()=>{
    const lr=window.lr,controller=new AbortController();
    const s=await lr.openLearningRecords({scope:lr.scope,signal:controller.signal,assertActive:()=>true});
    async function appendRange(start,count){
      const f=await lr.fixture(lr.scope,{locator:"synthetic:"+start,entry:{value:lr.state(Array.from({length:count},(_,i)=>lr.attempt(start+i))),
        pending:null,base_value:null,conflicts:[],history:[]}});
      const c=await s.captureLegacySource(f.capture);
      let status="pending";while(status!=="complete")status=(await s.importNext(c.id,f.binding)).status;
    }
    await appendRange(1,40);await appendRange(41,40);await appendRange(81,40);
    const first=await s.readPage({limit:100,maxBytes:65536});
    await appendRange(121,5);
    const rows=[...first.rows];let p=first,maxBytes=p.bytes,limited=p.rows.length<100;
    while(!p.complete){p=await s.readPage({after:p.next,upper:first.upper,maxBytes:65536});
      rows.push(...p.rows);maxBytes=Math.max(maxBytes,p.bytes);}
    const later=await s.readPage({after:first.upper});
    const unique=new Set(rows.map(r=>r.sealed.record.event_id)).size;
    s.close();
    return {firstUpper:first.upper,last:rows.at(-1).sequence,unique,later:later.rows.length,
      nextUpper:later.upper,maxBytes,limited};
  });
  expect(result).toMatchObject({firstUpper:120,last:120,unique:120,later:5,nextUpper:125,limited:true});
  expect(result.maxBytes).toBeLessThanOrEqual(65536);
});
