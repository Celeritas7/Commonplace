// Pure regression for Review 2's test-only bootstrap. No database or browser network.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const code=await readFile(new URL('../acceptance/review-2/transport.js',import.meta.url),'utf8');
const plain=x=>JSON.parse(JSON.stringify(x));
test('Review 2 repeated helmet bootstrap preserves active auth listeners and original SDK',async()=>{
 const actors=[{id:'a',email:'a@example.invalid',access_token:'test-a'},{id:'b',email:'b@example.invalid',access_token:'test-b'}];
 const rawCalls=[],events=[],storage=new Map();
 const rawSdk={createClient(url,key,opts){
  rawCalls.push({url,key,opts});
  return {auth:{getUser:async token=>({data:{user:{id:actors.find(x=>x.access_token===token)?.id}},error:null})}};
 }};
 const config={url:'http://127.0.0.1:54321',key:'synthetic-only',initial:'a',actors};
 const window={supabase:rawSdk,__review2Config:config};
 const ctx=vm.createContext({window,location:{hostname:'127.0.0.1',pathname:'/ak/'},queueMicrotask,
  localStorage:{setItem:(k,v)=>storage.set(k,v)},fetch(){throw Error('Network not permitted in this test');}});
 const script=new vm.Script(code);
 script.runInContext(ctx);
 const R=window.Review2,client=window.supabase.createClient(config.url,config.key);
 const sub=client.auth.onAuthStateChange((event,session)=>events.push([event,session?.user?.id??null]));
 await Promise.resolve();
 assert.deepEqual(events,[['INITIAL_SESSION','a']]);
 assert.equal(R.switchOwner('b').delivered,1);
 storage.set('pending-a','unchanged synthetic journal');
 // Re-execution after an SDK script reassigns its global.
 window.supabase={createClient(){throw Error('Duplicate raw SDK must not replace original');}};
 script.runInContext(ctx);
 assert.equal(window.Review2,R);
 assert.equal(window.supabase.createClient(config.url,config.key),client);
 assert.deepEqual(plain(R.authState()),{owner:'b',listeners:1,installations:2,transitions:1});
 assert.equal((await client.auth.getSession()).data.session.user.id,'b');
 assert.equal(R.switchOwner('a').delivered,1);
 assert.deepEqual(events,[['INITIAL_SESSION','a'],['SIGNED_IN','b'],['SIGNED_IN','a']]);
 assert.equal(storage.get('pending-a'),'unchanged synthetic journal');
 await R.verify(actors[0]);
 assert.equal(rawCalls.length,1);
 sub.data.subscription.unsubscribe();
 assert.throws(()=>R.switchOwner('b'),/No live application authentication listener/);
 assert.equal(R.authState().owner,'a');
});
