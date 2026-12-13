// Disposable identity/replay gates only; never a production candidate installer.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

export async function c3b3ReplayPrototype(){
 return readFile(new URL('./rm-a4d2c3b3-replay-prototype.sql',import.meta.url),'utf8');
}
export async function installC3b3Replay({sql}){
 await sql("set rm_a4d2c.fixture='synthetic-only';\n"+await c3b3ReplayPrototype());
 const evidence=JSON.parse(await sql('select ga_private.rm_hold_c3b3_catalog();'));
 assert.equal(evidence.routine_count,24,'C3B3 reviewed replay inventory changed');
 assert.equal(evidence.preserved,true,'C3B3 original OID/default/ACL/config changed');
 assert.equal(evidence.intact,true,'C3B3 installed replay gate body changed');
 return evidence;
}
