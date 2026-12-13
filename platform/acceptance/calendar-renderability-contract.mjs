// Load the exact Calendar N5R-C consumer from the historical reviewed fixture.
// Test-only pure projection of real collection envelopes, not a new reader.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {runInNewContext} from 'node:vm';
const root=new URL('./review-1r/',import.meta.url);
export async function calendarRenderabilityReader(){
 const pins=JSON.parse(await readFile(new URL('sources.json',root),'utf8'));
 const sandbox={TextEncoder};
 for(const file of ['calendar/calendar-writer.js','calendar/calendar-collection-cache.js']){
  const pin=pins.find(p=>p.file===file);
  assert.equal(pin.repository,'Celeritas7/Calender_app');
  assert.equal(pin.commit,'268e0d8ea3eecb8425d32c82ff6b19af81f775d6');
  const bytes=await readFile(new URL(file,root));
  assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),pin.blob);
  runInNewContext(bytes.toString('utf8'),sandbox,{filename:file,timeout:1000});
 }
 return {project:(collection,owner,path)=>{
  const value=sandbox.CalN5RC.project(sandbox.CalN5RC.check(collection,owner,path));
  return JSON.parse(JSON.stringify(value));
 }};
}
