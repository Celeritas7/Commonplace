import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cp,mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {review3StudyCaller,review3StudyPin} from '../acceptance/review3-study-pins.mjs';
const source=new URL('../acceptance/review3-study/',import.meta.url);
test('Review 3 sender pin is separate from the retained historical C4-R-B witness and checks original bytes',async()=>{
 assert.notEqual(review3StudyPin.commit,'571a8b6ef910a538caeb6cd43ac54d048ffd8eb1');
 assert.deepEqual(await review3StudyCaller(),await readFile(new URL('study-caller.mjs',source)));
 const dir=await mkdtemp(join(tmpdir(),'cp-review3-study-'));
 try{
  await cp(source,dir,{recursive:true});const root=pathToFileURL(dir+'/'),file=new URL('study-caller.mjs',root);
  await writeFile(file,Buffer.concat([await readFile(file),Buffer.from('\n// drift\n')]));
  await assert.rejects(()=>review3StudyCaller(root),/source drift/);
  await writeFile(file,await readFile(new URL('study-caller.mjs',source)));
  const manifest=new URL('sources.json',root);await writeFile(manifest,JSON.stringify({...review3StudyPin,commit:'0'.repeat(40)}));
  await assert.rejects(()=>review3StudyCaller(root),/provenance drift/);
 }finally{await rm(dir,{recursive:true,force:true});}
});
