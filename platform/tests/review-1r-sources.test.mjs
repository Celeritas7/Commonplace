import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const root=new URL('../acceptance/review-1r/',import.meta.url);
test('Review 1R exact merged caller snapshots are pinned to source Git blobs',async()=>{
 const pins=JSON.parse(await readFile(new URL('sources.json',root),'utf8'));
 assert.equal(pins.length,6);
 assert.equal(new Set(pins.map(p=>p.file)).size,6);
 for(const p of pins){
  assert.match(p.file,/^(calendar|sukkiri)\/[a-z-]+\.js$/);
  assert.equal(p.source,'access/staging/'+p.file.split('/')[1]);
  assert.equal(p.commit,p.repository==='Celeritas7/Calender_app'?'268e0d8ea3eecb8425d32c82ff6b19af81f775d6':'a6657a2cdf024b7754c730578d6de9683c8cb768');
  assert.equal(p.repository,p.file.startsWith('calendar/')?'Celeritas7/Calender_app':'Celeritas7/Sukkiri');
  const b=await readFile(new URL(p.file,root));
  assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),p.blob);
 }
});
