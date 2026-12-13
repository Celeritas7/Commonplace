import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';

export const dClientCommit='7d576619d0f8b6d165f986c7922d3888d1a5226d';
export async function verifyDClientSource(directory=new URL('./rm-a4d2d-client/',import.meta.url)){
 const pin=JSON.parse(await readFile(new URL('source.json',directory),'utf8'));
 assert.deepEqual(Object.keys(pin).sort(),['repository','commit','source','file','blob','sha256'].sort());
 assert.equal(pin.repository,'Celeritas7/Roadmap_advanced');assert.equal(pin.commit,dClientCommit);
 assert.equal(pin.source,'access/staging/recovery-hold-contract.mjs');assert.equal(pin.file,'recovery-hold-contract.mjs');
 assert.match(pin.blob,/^[0-9a-f]{40}$/);assert.match(pin.sha256,/^[0-9a-f]{64}$/);
 const bytes=await readFile(new URL(pin.file,directory));
 assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),pin.blob,'D exact client Git blob drift');
 assert.equal(createHash('sha256').update(bytes).digest('hex'),pin.sha256,'D exact client SHA-256 drift');
 assert.doesNotMatch(bytes.toString('utf8'),/\bimport\s*(?:\(|\{|['"]|\w)/,'D controller must not import an unreviewed runtime dependency');
 return pin;
}
