// Writes the static Step 4 device-review bundle (synthetic data only) into
// step4-device-review/ at the repository root. Writing files publishes
// nothing; GitHub Pages publishes only after an approved merge to main.
import {mkdir,writeFile,readdir,rm} from 'node:fs/promises';
import {buildStep4DeviceReview,DEVICE_REVIEW_PREFIX} from '../acceptance/ea-5r7-step4-device-review.mjs';
const root=new URL('../../step4-device-review/',import.meta.url);
export async function deviceReviewFiles(){
 const assets=await buildStep4DeviceReview(),files=new Map();
 for(const [path,{body}] of assets){
  if(!path.startsWith(DEVICE_REVIEW_PREFIX))throw Error('Unexpected review path '+path);
  files.set(path.slice(DEVICE_REVIEW_PREFIX.length)||'index.html',body);
 }
 return files;
}
if(import.meta.url===`file://${process.argv[1]}`){
 const files=await deviceReviewFiles();
 await mkdir(root,{recursive:true});
 for(const name of await readdir(root))if(!files.has(name))await rm(new URL(name,root));
 for(const [name,body] of files)await writeFile(new URL(name,root),body);
 console.log('Wrote '+files.size+' files to step4-device-review/');
}
