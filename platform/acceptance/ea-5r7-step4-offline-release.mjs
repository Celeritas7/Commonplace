// EA-5R7 Step 4 consolidated offline release packet. REVIEW ONLY.
// Assembles the reviewed successors in their only valid order and the exact
// inverse order. Each step remains its own guarded transaction: install and
// verify one step at a time, and roll back from the newest installed step.
// Nothing here connects to a database, registers a hosted operation or
// authorizes installation, deployment or activation.
import {createHash} from 'node:crypto';
import {prepareOfflineInventoryUpgrade} from './ea-5r7-offline-inventory-upgrade.mjs';
import {prepareOfflineOriginalSyncUpgrade} from './ea-5r7-offline-original-sync-upgrade.mjs';
import {prepareOfflineSupplementalSyncUpgrade} from './ea-5r7-offline-supplemental-sync-upgrade.mjs';
import {prepareOfflineOriginalRecoveryUpgrade} from './ea-5r7-offline-original-recovery-upgrade.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
export const STEP4_OFFLINE_ORDER=Object.freeze([
 Object.freeze({id:'offline-inventory',operations:Object.freeze(['http_learner_offline_inventory'])}),
 Object.freeze({id:'original-sync',operations:Object.freeze(['http_learner_offline_original_sync'])}),
 Object.freeze({id:'supplemental-sync',operations:Object.freeze(['http_learner_offline_supplemental_sync'])}),
 Object.freeze({id:'original-recovery',operations:Object.freeze(['http_learner_offline_original_recover'])})
]);
const builders={'offline-inventory':prepareOfflineInventoryUpgrade,'original-sync':prepareOfflineOriginalSyncUpgrade,
 'supplemental-sync':prepareOfflineSupplementalSyncUpgrade,'original-recovery':prepareOfflineOriginalRecoveryUpgrade};
export async function prepareStep4OfflineRelease({mode,scoped}={}){
 if(mode!=='review-only')throw Error('Review-only Step 4 offline release required');
 const steps=[];
 for(const {id,operations} of STEP4_OFFLINE_ORDER){
  const p=await builders[id]({mode,scoped});
  if(p.hostedInstallationAuthorized!==false||p.deploymentAllowed!==false||p.activationAllowed!==false||
   p.forwardSha256!==sha(p.forward)||p.rollbackSha256!==sha(p.rollback))throw Error('Step 4 packet '+id+' is not a sealed review packet');
  // Each successor must replace exactly the dispatcher its predecessor installed.
  if(steps.length&&!p.forward.includes(dispatcherBody(steps.at(-1).forward)))throw Error('Step 4 packet '+id+' does not follow '+steps.at(-1).id);
  steps.push(Object.freeze({id,operations,forward:p.forward,rollback:p.rollback,forwardSha256:p.forwardSha256,rollbackSha256:p.rollbackSha256}));
 }
 const forward=steps.map(s=>s.forward).join('\n'),rollback=[...steps].reverse().map(s=>s.rollback).join('\n');
 return Object.freeze({mode,steps:Object.freeze(steps),forward,rollback,forwardSha256:sha(forward),rollbackSha256:sha(rollback),
  predecessor:'original-learning',hostedInstallationAuthorized:false,deploymentAllowed:false,activationAllowed:false});
}
function dispatcherBody(forward){
 const anchor='create or replace function cp_excel_rpc_private.invoke(';
 if(forward.split(anchor).length!==2)throw Error('Step 4 dispatcher anchor mismatch');
 const tail=forward.slice(forward.indexOf(anchor)),body=tail.split('$$')[1];
 if(typeof body!=='string'||!body.length)throw Error('Step 4 dispatcher body missing');
 return body;
}
