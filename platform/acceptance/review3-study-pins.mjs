import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
const root=new URL('./review3-study/',import.meta.url);
export const review3StudyPin=Object.freeze({"repository":"Celeritas7/Roadmap_advanced","commit":"3803df408d5def0d8aa8e99c8b12a972558b28e9","source":"access/staging/study-caller.mjs","file":"study-caller.mjs","blob":"966a6f0c23a88d9f1b1f0e912a4c4f802f158f62"});
export async function review3StudyCaller(directory=root){
 const pin=JSON.parse(await readFile(new URL('sources.json',directory),'utf8'));
 assert.deepEqual(pin,review3StudyPin,'Review 3 study caller provenance drift');
 const bytes=await readFile(new URL(pin.file,directory));
 assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),pin.blob,'Review 3 study caller source drift');
 // The exact JavaScript module has no runtime imports and is served unchanged.
 assert.doesNotMatch(bytes.toString('utf8'),/\bfrom\s+['"]|\bimport\s*\(/,'Review 3 unreviewed runtime dependency');
 return bytes;
}
