import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,cp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {verifyDClientSource,dClientCommit} from '../acceptance/rm-a4d2d-client-pins.mjs';

test('D exact reviewed client pin passes and refuses byte or source-identity drift',async()=>{
 const source=new URL('../acceptance/rm-a4d2d-client/',import.meta.url),pin=await verifyDClientSource();
 assert.equal(pin.commit,dClientCommit);
 const temp=await mkdtemp(join(tmpdir(),'rm-d-client-pin-'));
 try{
  await cp(source,temp,{recursive:true});const directory=pathToFileURL(temp+'/'),file=join(temp,pin.file),bytes=await readFile(file);
  await writeFile(file,Buffer.concat([bytes,Buffer.from('\n// unreviewed drift\n')]));
  await assert.rejects(()=>verifyDClientSource(directory),/Git blob drift/);
  await writeFile(file,bytes);
  await writeFile(join(temp,'source.json'),JSON.stringify({...pin,commit:'0'.repeat(40)}));
  await assert.rejects(()=>verifyDClientSource(directory));
 }finally{await rm(temp,{recursive:true,force:true})}
});
