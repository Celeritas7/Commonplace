// Review-only, pure source preparation. No runtime loader, network, or storage writes.
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';

export const costCommit='85954cfcbe479ba3d7cc1019f1482aaed2466ce6';
export const sourcePins=Object.freeze({
 'original-client.js':'a77cc9474b0c641371f0e0e1959f9699428080a4',
 'original-cost-adapter.js':'12b7b73ed81d8dc93f8d2f80d4ea97dd488d5fef'
});
const gitBlob=bytes=>createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
function pinned(bytes,name){
 if(!Buffer.isBuffer(bytes)||!Object.hasOwn(sourcePins,name)||gitBlob(bytes)!==sourcePins[name])
  throw Error('Cost legacy caller source drift: '+name);
 return bytes;
}
export async function costSources(root=new URL('./',import.meta.url)){
 const sdk=pinned(await readFile(new URL('original-client.js',root)),'original-client.js');
 const adapter=pinned(await readFile(new URL('original-cost-adapter.js',root)),'original-cost-adapter.js');
 return {sdk,adapter};
}
export function prepareCostClient(bytes){
 const source=pinned(bytes,'original-client.js').toString('utf8');
 const start='      /** Document pattern — write only paths this app owns.';
 const end='      /** Read a whole doc re-grouped by path:';
 if(source.split(start).length!==2||source.split(end).length!==2)throw Error('Cost legacy writer boundary drift');
 const from=source.indexOf(start),to=source.indexOf(end);
 if(to<=from)throw Error('Cost legacy writer boundary drift');
 const replacement=`      // Candidate 36: no generic document write contract for Cost.
      async put(){throw Error('Cost generic shared document mutation requires a reviewed contract.')},
      async remove(){throw Error('Cost generic shared document mutation requires a reviewed contract.')},
`;
 // Only these dormant methods are replaced. Active legacy hub operations
 // remain explicitly held; this is not an approved production client.
 return source.slice(0,from)+replacement+source.slice(to);
}
