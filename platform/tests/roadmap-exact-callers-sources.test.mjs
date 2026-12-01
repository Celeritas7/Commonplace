import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cp,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {exactCallerFiles,exactCallerCommit} from '../acceptance/roadmap-exact-callers-pins.mjs';

const fixture=new URL('../acceptance/roadmap-exact-callers/',import.meta.url);
test('C4-R-B pins the exact paired source commit and serves only its bounded runtime module graph',async()=>{
 assert.match(exactCallerCommit,/^[a-f0-9]{40}$/);
 const files=await exactCallerFiles();
 assert.deepEqual([...files.keys()].sort(),['/roadmap/account-rpc.ts','/roadmap/consumer-ack.ts','/roadmap/study-caller.mjs','/roadmap/study-report-contract.ts','/roadmap/suggestion-contract.ts']);
 for(const [file,bytes] of files){
  assert.ok(Buffer.isBuffer(bytes));assert.ok(bytes.length>0);
  if(file.endsWith('.ts'))assert.doesNotMatch(bytes.toString(),/\bimport\s+type\b|\bexport\s+type\b/);
 }
 // The pure JavaScript sender has no transformation at all.
 assert.deepEqual(files.get('/roadmap/study-caller.mjs'),await readFile(new URL('roadmap/study-caller.mjs',fixture)));
});

test('C4-R-B source drift, changed provenance and duplicate pins fail before browser delivery',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'cp-c4rb-pins-'));
 try{
  await cp(fixture,directory,{recursive:true});
  const root=pathToFileURL(directory+'/'),source=new URL('roadmap/consumer-ack.ts',root);
  const original=await readFile(source);await writeFile(source,Buffer.concat([original,Buffer.from('\n// changed source\n')]));
  await assert.rejects(()=>exactCallerFiles(root),/caller source drift/);
  await writeFile(source,original);
  const manifest=new URL('sources.json',root),pins=JSON.parse(await readFile(manifest,'utf8'));
  await writeFile(manifest,JSON.stringify(pins.map((p,i)=>i? p:{...p,commit:'0'.repeat(40)})));
  await assert.rejects(()=>exactCallerFiles(root));
  await writeFile(manifest,JSON.stringify([pins[0],pins[0],...pins.slice(2)]));
  await assert.rejects(()=>exactCallerFiles(root));
 }finally{await rm(directory,{recursive:true,force:true});}
});
