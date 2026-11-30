import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const root=new URL('./review-2/',import.meta.url);
export async function review2Pins(){
 const pins=JSON.parse(await readFile(new URL('sources.json',root),'utf8')),files=new Map();
 const expected={wf:{repository:'Celeritas7/Weekly_focus',commit:'a6f5ae19205c4a0bd826b258a31d04b291dac476'},ak:{repository:'Celeritas7/Akatsuki',commit:'db9bd48429cea2a5579ac0ff3f1ad89f1b2b279d'}};
 assert.equal(pins.length,28);
 for(const p of pins){
  const [app,...path]=p.file.split('/');
  assert.ok(expected[app]);assert.equal(p.repository,expected[app].repository);assert.equal(p.commit,expected[app].commit);
  assert.equal(p.source,path.join('/'));assert.match(p.source,/^(?:[a-zA-Z0-9_.-]+\/)*[a-zA-Z0-9_.-]+\.(?:html|js|css)$/);
  assert.ok(!path.some(x=>x==='.'||x==='..'));assert.notEqual(p.source,'js/config.js');assert.match(p.blob,/^[0-9a-f]{40}$/);
  const bytes=await readFile(new URL(p.file,root));
  assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),p.blob,'Source drift '+p.file);
  assert.ok(!files.has('/'+p.file));files.set('/'+p.file,bytes);
 }
 for(const path of ['/wf/index.html','/wf/js/weekly-focus-app.js','/wf/js/wf-purchase-adapter.js','/ak/index.html','/ak/support.js','/ak/js/akatsuki-place-visit.js'])assert(files.has(path));
 return files;
}
