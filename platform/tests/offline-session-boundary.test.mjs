import {test} from "node:test";
import assert from "node:assert/strict";
import {createOfflineSession} from "../offline/session.mjs";
import {createSavedOwner} from "../offline/saved-owner.mjs";
import {createAccountStore} from "../lib/account-store.mjs";
import {memoryStorage} from "../learn/progress.mjs";
const a="10000000-0000-4000-8000-000000000002",b="10000000-0000-4000-8000-000000000003",namespace="review3-session";
test("Review 3 delayed offline lease cannot reopen a locked and reselected owner",async()=>{
 const storage=memoryStorage(),saved=createSavedOwner(storage,namespace),store=createAccountStore(storage,namespace);
 saved.select(a,saved.lockId(),saved.stamp());
 const prior=globalThis.window;globalThis.window=new EventTarget();
 let start,finish;const started=new Promise(resolve=>{start=resolve;});
 const session=createOfflineSession({store,storage,namespace,online:()=>false,loadClient:()=>{throw Error("Unexpected network");},
  packs:{resume:async owner=>{assert.equal(owner,a);start();return await new Promise(resolve=>{finish=resolve;});},clientFor:()=>({})}});
 try {
  session.resume();const pending=session.refresh();await started;
  saved.lock();saved.select(a,saved.lockId(),saved.stamp());
  finish({display_name:"A",section:"office.excel",expires_at:Date.now()+60000});
  await assert.rejects(pending,/Account changed/);assert.throws(()=>store.ticket(),/No account/);
  assert.equal(saved.read().owner,a);
 }finally{session.dispose();globalThis.window=prior;}
});
test("Review 3 initial different Auth owner retires old lock and permits its own verified identity",async()=>{
 const storage=memoryStorage(),saved=createSavedOwner(storage,namespace),store=createAccountStore(storage,namespace);
 saved.select(a,saved.lockId(),saved.stamp());const oldStamp=saved.stamp(),oldLock=saved.lockId();
 const prior=globalThis.window;globalThis.window=new EventTarget();
 const client={auth:{onAuthStateChange(fn){fn("INITIAL_SESSION",{user:{id:b}});return {data:{subscription:{unsubscribe(){}}}};},
 async getUser(){return {data:{user:{id:b}}};}},from(table){return {select(){return this;},eq(){return this;},async maybeSingle(){return {data:{user_id:b,status:"active",role:"learner"}};},async order(){assert.equal(table,"cp_sections");return {data:[]};}}}};
 const session=createOfflineSession({store,storage,namespace,online:()=>true,loadClient:async()=>client,packs:{}});
 try{
  const c=await session.refresh();assert.equal(c.userId,b);session.check(c);
  assert.equal(saved.read().owner,b);assert.notEqual(saved.lockId(),oldLock);
  assert.throws(()=>saved.select(a,oldLock,oldStamp),/Account changed/);
 }finally{session.dispose();globalThis.window=prior;}
});
