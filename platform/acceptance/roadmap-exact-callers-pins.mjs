import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {stripTypeScriptTypes} from 'node:module';

const root=new URL('./roadmap-exact-callers/',import.meta.url);
export const exactCallerCommit='571a8b6ef910a538caeb6cd43ac54d048ffd8eb1';
const names=['consumer-ack.ts','account-rpc.ts','suggestion-contract.ts','study-report-contract.ts','study-caller.mjs'];

// Pin original Git blobs before erasing types. Parser output is deliberately
// not pinned: Node documents that whitespace may vary between Node versions.
export async function exactCallerFiles(directory=root){
 const pins=JSON.parse(await readFile(new URL('sources.json',directory),'utf8'));
 assert.match(exactCallerCommit,/^[a-f0-9]{40}$/,'C4-R-B source commit must be finalized');
 assert.equal(pins.length,names.length);
 assert.equal(new Set(pins.map(p=>p.file)).size,names.length);
 const files=new Map();
 for(const name of names){
  const file='roadmap/'+name,pin=pins.find(p=>p.file===file);
  assert.ok(pin,'C4-R-B missing caller pin: '+file);
  assert.equal(pin.repository,'Celeritas7/Roadmap_advanced');
  assert.equal(pin.commit,exactCallerCommit);
  assert.equal(pin.source,'access/staging/'+name);
  assert.match(pin.blob,/^[a-f0-9]{40}$/);
  const bytes=await readFile(new URL(file,directory));
  assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),pin.blob,'C4-R-B caller source drift: '+file);
  const code=name.endsWith('.ts')?stripTypeScriptTypes(bytes.toString('utf8'),{mode:'strip'}):bytes.toString('utf8');
  // These prepared contracts only import one runtime helper. Type imports may
  // refer to the full app, but must not leak into this bounded browser graph.
  const imports=[...code.matchAll(/\bfrom\s+['"]([^'"]+)['"]/g)].map(m=>m[1]);
  assert.deepEqual(imports,['suggestion-contract.ts','study-report-contract.ts'].includes(name)?['./consumer-ack.ts']:[],'C4-R-B unreviewed runtime dependency: '+file);
  files.set('/'+file,Buffer.from(code));
 }
 return files;
}
