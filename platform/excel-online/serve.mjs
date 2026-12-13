// Explicit operator process only; do NOT expose the listener or private bundle
// as a static directory. Hosted TLS/proxy and deployment remain EA-5 gates.
import {readFile,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createGateway,makeSupabaseVerifier} from './gateway.mjs';
const [, ,path,reviewPath,portText,...extra]=process.argv;
if(!path||!reviewPath||!portText||extra.length||!/^\d{4,5}$/.test(portText)||
 Number(portText)<1024||Number(portText)>65535)throw Error('Explicit private bundle, review file and loopback port required');
if((await stat(path)).size>20*1024*1024||(await stat(reviewPath)).size>200000)throw Error('Oversized review package');
const raw=await readFile(path,'utf8'),review=JSON.parse(await readFile(reviewPath,'utf8'));
if(review.bundle_sha256!==createHash('sha256').update(raw).digest('hex'))throw Error('Review package integrity mismatch');
const bundle=JSON.parse(raw);
if(review.source_commit!==bundle.sourceCommit||review.project_ref!==bundle.configuration.project_ref||
 review.origin!==bundle.configuration.origin)throw Error('Review configuration mismatch');
// No host argument, no dynamic project routing, no forwarded-host trust.
const server=createGateway(bundle,{verify:makeSupabaseVerifier(bundle.configuration)});
server.listen(Number(portText),'127.0.0.1',()=>console.log('Isolated gateway listening on loopback only.'));
