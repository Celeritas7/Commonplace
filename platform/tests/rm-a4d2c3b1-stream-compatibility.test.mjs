import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {pinnedCandidate,pinnedAudio,exactStreamGuard,disposableSuccessor,successors} from '../acceptance/rm-a4d2c3b1-stream-compatibility.mjs';

test('C3B1 uses the exact R019 source body and retains every non-stream predicate in the four reviewed successors',async()=>{
 const mirror=await pinnedCandidate('21b_roadmap_mirror_audio_compatibility.sql'),audio=await pinnedAudio();
 const parts=mirror.split('=$r019body$');
 assert.equal(parts.length,2);
 const body=parts[1].split('$r019body$')[0].replaceAll('\r','');
 assert.ok(body.startsWith('\ndeclare\n'));
 const hash=createHash('md5').update(body).digest('hex');
 const guard=exactStreamGuard(mirror,audio);
 assert.ok(guard.includes("md5(replace(prosrc,chr(13),''))='"+hash+"'"),'exact reviewed R019 fingerprint');
 assert.equal(successors.length,4);
 for(const name of successors){
  const original=await pinnedCandidate(name),adapted=disposableSuccessor(name,original,mirror,audio);
  assert.ok(adapted.includes(guard),name);
  const unguarded=adapted.replace(guard,()=> '');
  const is41=name.startsWith('41_'),rel=is41?'r':'relation',alias=is41?'e':'expected';
  const oldPredicate='or exists(select from pg_trigger where tgrelid='+rel+' and not tgisinternal)';
  const newPredicate="or ("+alias+".tbl not in ('akatsuki_requests','akatsuki_links','akatsuki_cursors') and exists(select from pg_trigger where tgrelid="+rel+" and not tgisinternal))";
  assert.equal(unguarded.split(newPredicate).length,2,name+' exactly one changed predicate');
  assert.equal(unguarded.replace(newPredicate,()=>oldPredicate),original,name+' no other original SQL changed');
 }
});
