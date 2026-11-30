import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const root=new URL('./review-capacity/',import.meta.url);
const historic=new URL('./review-1r/',import.meta.url);
const expected={
 calendar:{repository:'Celeritas7/Calender_app',commit:'543d6b89808647e48bff718e8ffde2e4e90f072a',names:['calendar-writer.js','calendar-collection-cache.js','cal-adapter.js']},
 sukkiri:{repository:'Celeritas7/Sukkiri',commit:'91d9e75ecfdc294f6b6b22bc6fc2c50948139c8f',names:['sukkiri-writer.js','calendar-collection-cache.js','sukkiri-adapter.js']}
};
export async function capacityCallers(){
 const pins=JSON.parse(await readFile(new URL('sources.json',root),'utf8'));
 assert.equal(pins.length,6);
 const files=new Map();
 for(const [folder,{repository,commit,names}] of Object.entries(expected))for(const name of names){
  const file=folder+'/'+name,p= pins.find(x=>x.file===file);
  assert.ok(p);assert.equal(p.repository,repository);assert.equal(p.commit,commit);assert.equal(p.source,'access/staging/'+name);
  assert.match(p.blob,/^[a-f0-9]{40}$/);
  assert.equal(p.storage,name.endsWith('adapter.js')?'historical':'capacity');
  const b=await readFile(new URL(file,p.storage==='historical'?historic:root));
  assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),p.blob,'R1R-CAP caller source drift: '+file);
  files.set('/'+file,b);
 }
 return files;
}
