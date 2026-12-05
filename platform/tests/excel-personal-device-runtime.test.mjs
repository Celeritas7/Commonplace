import {test} from "node:test";
import assert from "node:assert/strict";
import {PERSONAL_IDENTITY_DB,PERSONAL_IDENTITY_KEY,PERSONAL_INSTALLATION_TIMEOUT,PERSONAL_APP_PATH,
  requirePersonalStudy,personalInstallationScope,openPersonalInstallation,assertSamePersonalScope} from "../learning-records/personal-device-runtime.mjs";
import {REVIEW_IDENTITY_DB,requireLoopbackReview} from "../learning-records/personal-review-files.mjs";

const id="a5c0cfe4-df04-4875-845e-035ed1da0a50";
const location={protocol:"https:",hostname:"study.example",pathname:PERSONAL_APP_PATH+"personal-study.html"};
const row={key:PERSONAL_IDENTITY_KEY,schemaVersion:1,installation_id:id};

test("R4-2L device entry accepts the secure generated app and keeps review/source entrypoints closed",()=>{
  assert.notEqual(PERSONAL_IDENTITY_DB,REVIEW_IDENTITY_DB);
  assert.doesNotThrow(()=>requirePersonalStudy(location));
  assert.doesNotThrow(()=>requirePersonalStudy({...location,protocol:"http:",hostname:"127.0.0.1"}));
  assert.doesNotThrow(()=>requirePersonalStudy({...location,protocol:"http:",hostname:"[::1]"}));
  for(const value of [null,{...location,protocol:"file:"},{...location,protocol:"http:"},
    {...location,pathname:"/platform/learning-records/personal-study-home.html"},
    {...location,pathname:"/Office_work/Excel_study-other/personal-study.html"}])
    assert.throws(()=>requirePersonalStudy(value));
  assert.throws(()=>requireLoopbackReview(location),/loopback/);
});

test("R4-2L corrupt or foreign installation rows are refused without identity normalization",()=>{
  const scope=personalInstallationScope(row);
  assert.deepEqual(scope,{kind:"personal",installation_id:id});assert.ok(Object.isFrozen(scope));
  for(const value of [null,{}, {...row,key:"personal-review-v1"},{...row,schemaVersion:2},
    {...row,installation_id:id.toUpperCase()},{...row,installation_id:"not-an-identity"},
    {...row,account:"ignored"}])assert.throws(()=>personalInstallationScope(value),/identity is invalid/);
  assert.equal(assertSamePersonalScope(scope,scope),true);
  assert.throws(()=>assertSamePersonalScope(scope,{kind:"personal",installation_id:"a5c0cfe4-df04-4875-845e-035ed1da0a51"}),/changed/);
  assert.throws(()=>assertSamePersonalScope({kind:"central",namespace:"excel",owner_id:id},scope),/changed/);
});

test("R4-2L an unresponsive installation open times out and closes a late success",async t=>{
  t.mock.timers.enable({apis:["setTimeout"]});
  const request={};let opened,closed=false;
  const result=openPersonalInstallation({locationValue:location,indexedDBFactory:{open(name,version){opened={name,version};return request;}}});
  const rejected=assert.rejects(result,/did not respond/);
  t.mock.timers.tick(PERSONAL_INSTALLATION_TIMEOUT);await rejected;
  assert.deepEqual(opened,{name:PERSONAL_IDENTITY_DB,version:1});
  request.result={close(){closed=true;}};request.onsuccess();assert.equal(closed,true);
});

test("R4-2L an unresponsive identity transaction is aborted without a late identity write",async t=>{
  t.mock.timers.enable({apis:["setTimeout"]});
  const request={},read={};let closed=false,aborted=false,writes=0;
  const transaction={objectStore(){return {get(){return read;},add(){writes++;}};},abort(){aborted=true;this.onabort?.();}};
  const db={close(){closed=true;},transaction(){return transaction;}};
  const result=openPersonalInstallation({locationValue:location,indexedDBFactory:{open(){return request;}},createUUID:()=>id});
  request.result=db;request.onsuccess();await Promise.resolve();
  const rejected=assert.rejects(result,/did not respond/);
  t.mock.timers.tick(PERSONAL_INSTALLATION_TIMEOUT);await rejected;
  read.result=undefined;read.onsuccess();
  assert.equal(aborted,true);assert.equal(closed,true);assert.equal(writes,0);
});
