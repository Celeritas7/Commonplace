// EA-5R7 existing-installation upgrade packet, never a database executor.
// Build from the reviewed exact prior definitions. Apply all selected DDL in
// ONE transaction; rollback disables the selected routes and retains records.
import {createHash} from 'node:crypto';
import {prepareRegistrationUpgrade} from './ea-5r6a-registration-upgrade.mjs';
import {preparePackageUpgrade} from './ea-5r6b-package-upgrade.mjs';
import {prepareContentUpgrade} from './ea-5r6d-content-upgrade.mjs';
import {preparePerformanceUpgrade} from './ea-5r6e-performance-upgrade.mjs';
import {prepareOfflineUpgrade} from './ea-5r6f-offline-upgrade.mjs';
import {prepareWorkbookUpgrade} from './ea-5r7-workbook-upgrade.mjs';
import {preparePreauthorizedUpgrade} from './ea-5r7-preauthorized-upgrade.mjs';
import {prepareSubmissionUpgrade} from './ea-5r7-submission-upgrade.mjs';
import {prepareImageUpgrade} from './ea-5r7-image-upgrade.mjs';
import {prepareOriginalUpgrade} from './ea-5r7-original-upgrade.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
function body(s){
 const first=s.indexOf('\nbegin;\n'),last=s.lastIndexOf('\ncommit;\n');
 if(first<0||last<first||s.slice(last)!=='\ncommit;\n')throw Error('Unexpected upgrade transaction envelope');
 return s.slice(first+8,last);
}
function atomic(packets,key){
 return '-- EA-5R7 existing General_apps restricted learner upgrade; REVIEW ONLY.\nbegin;\n'+packets.map(p=>body(p[key])).join('\n')+'\ncommit;\n';
}
export async function prepareOperationalUpgrade({mode,from='baseline',target='online'}={}){
 if(mode==='review-only'&&from==='images'&&target==='original-learning'){
  const packet=await prepareOriginalUpgrade({mode});
  return Object.freeze({...packet,from,target,projectRef:'wylxvmkcrexwfpjpbhyy',phases:['EA-5R7-original-learning'],
   flags:Object.freeze({CP_EXCEL_PACKAGES_ENABLED:'true',CP_EXCEL_CONTENT_ENABLED:'true',CP_EXCEL_PERFORMANCE_ENABLED:'true',CP_EXCEL_WORKBOOKS_ENABLED:'true',CP_EXCEL_SUBMISSIONS_ENABLED:'true',CP_EXCEL_IMAGES_ENABLED:'true',CP_EXCEL_ORIGINAL_LEARNING_ENABLED:'true',CP_EXCEL_OFFLINE_ENABLED:'false'}),
   workbookCapacityApprovalRequired:true,workbookLimits:Object.freeze({fileBytes:2097152,retainedBytes:16777216,versions:100,assignments:500}),
   submissionCapacityApprovalRequired:true,submissionLimits:Object.freeze({fileBytes:2097152,retainedBytes:8388608,records:100}),
   imageCapacityApprovalRequired:true,imageLimits:Object.freeze({fileBytes:1048576,retainedBytes:8388608,records:100,perVersion:6}),
   originalCapacityApprovalRequired:true,originalLimits:Object.freeze({checkpointBytes:32768,requestBytes:307200,retainedBytes:16777216,recordsPerLearner:2000,totalRecords:10000}),
   offlineInstalled:false,offlinePolicyApprovalRequired:true,hostedInstallationAuthorized:false,deploymentAllowed:false,activationAllowed:false});
 }
 if(mode==='review-only'&&from==='submissions'&&target==='images'){
  const packet=await prepareImageUpgrade({mode});
  return Object.freeze({...packet,from,target,projectRef:'wylxvmkcrexwfpjpbhyy',phases:['EA-5R7-lesson-images'],
   flags:Object.freeze({CP_EXCEL_PACKAGES_ENABLED:'true',CP_EXCEL_CONTENT_ENABLED:'true',CP_EXCEL_PERFORMANCE_ENABLED:'true',CP_EXCEL_WORKBOOKS_ENABLED:'true',CP_EXCEL_SUBMISSIONS_ENABLED:'true',CP_EXCEL_IMAGES_ENABLED:'true',CP_EXCEL_OFFLINE_ENABLED:'false'}),
   workbookCapacityApprovalRequired:true,workbookLimits:Object.freeze({fileBytes:2097152,retainedBytes:16777216,versions:100,assignments:500}),
   submissionCapacityApprovalRequired:true,submissionLimits:Object.freeze({fileBytes:2097152,retainedBytes:8388608,records:100}),
   imageCapacityApprovalRequired:true,imageLimits:Object.freeze({fileBytes:1048576,retainedBytes:8388608,records:100,perVersion:6}),
   offlineInstalled:false,offlinePolicyApprovalRequired:true,hostedInstallationAuthorized:false,deploymentAllowed:false,activationAllowed:false});
 }
 if(mode==='review-only'&&from==='online'&&target==='submissions'){
  const packet=await prepareSubmissionUpgrade({mode});
  return Object.freeze({...packet,from,target,projectRef:'wylxvmkcrexwfpjpbhyy',phases:['EA-5R7-submissions'],
   flags:Object.freeze({CP_EXCEL_PACKAGES_ENABLED:'true',CP_EXCEL_CONTENT_ENABLED:'true',CP_EXCEL_PERFORMANCE_ENABLED:'true',CP_EXCEL_WORKBOOKS_ENABLED:'true',CP_EXCEL_SUBMISSIONS_ENABLED:'true',CP_EXCEL_OFFLINE_ENABLED:'false'}),
   workbookCapacityApprovalRequired:true,workbookLimits:Object.freeze({fileBytes:2097152,retainedBytes:16777216,versions:100,assignments:500}),
   submissionCapacityApprovalRequired:true,submissionLimits:Object.freeze({fileBytes:2097152,retainedBytes:8388608,records:100}),
   offlineInstalled:false,offlinePolicyApprovalRequired:true,hostedInstallationAuthorized:false,deploymentAllowed:false,activationAllowed:false});
 }
 if(mode==='review-only'&&from==='packages'&&target==='preauthorized'){
  const packet=await preparePreauthorizedUpgrade({mode});
  return Object.freeze({...packet,from,target,projectRef:'wylxvmkcrexwfpjpbhyy',phases:['EA-5R7-Step-1A'],
   flags:Object.freeze({CP_EXCEL_PACKAGES_ENABLED:'true',CP_EXCEL_CONTENT_ENABLED:'false',CP_EXCEL_PERFORMANCE_ENABLED:'false',CP_EXCEL_WORKBOOKS_ENABLED:'false',CP_EXCEL_OFFLINE_ENABLED:'false'}),
   workbookCapacityApprovalRequired:false,offlinePolicyApprovalRequired:true,hostedInstallationAuthorized:false,deploymentAllowed:false,activationAllowed:false});
 }
 if(mode==='review-only'&&from==='preauthorized'&&target==='online'){
  const profile='preauthorized',access=await preparePreauthorizedUpgrade({mode});
  // Match the exact installed Step 1A admission and studio routines too,
  // before composing the new signed dispatcher. No old registration writes.
  const parts=[
   ['EA-5R6D',await prepareContentUpgrade({mode,profile})],
   ['EA-5R6E',await preparePerformanceUpgrade({mode,profile})],
   ['EA-5R7-workbooks',await prepareWorkbookUpgrade({mode,profile})]
  ];
  const check=accessGuard(access.forward);
  const forward=atomic([{forward:check},...parts.map(x=>x[1])],'forward');
  const rollback=atomic(parts.map(x=>x[1]).reverse(),'rollback');
  return Object.freeze({from,target,projectRef:'wylxvmkcrexwfpjpbhyy',phases:parts.map(x=>x[0]),forward,rollback,forwardSha256:sha(forward),rollbackSha256:sha(rollback),
   flags:Object.freeze({CP_EXCEL_PACKAGES_ENABLED:'true',CP_EXCEL_CONTENT_ENABLED:'true',CP_EXCEL_PERFORMANCE_ENABLED:'true',CP_EXCEL_WORKBOOKS_ENABLED:'true',CP_EXCEL_OFFLINE_ENABLED:'false'}),
   workbookCapacityApprovalRequired:true,workbookLimits:Object.freeze({fileBytes:2097152,retainedBytes:16777216,versions:100,assignments:500}),
   offlineInstalled:false,offlinePolicyApprovalRequired:true,hostedInstallationAuthorized:false,deploymentAllowed:false,activationAllowed:false,
   rollbackPolicy:'Disable online-management flags before rollback. Restore the exact Step 1A dispatcher, preserving access policy, identity bindings, permissions, history and all new material/learning records. Re-enable retained catalogs only after a separate review.'});
 }
 if(mode!=='review-only'||!['baseline','packages'].includes(from)||!['packages','online'].includes(target)||from===target)throw Error('Explicit reviewed upgrade path required');
 const parts=[];
 if(from==='baseline')parts.push(['EA-5R6A',await prepareRegistrationUpgrade({mode,target:'hosted-review'})],['EA-5R6B',await preparePackageUpgrade({mode})]);
 if(target==='online')parts.push(['EA-5R6D',await prepareContentUpgrade({mode})],['EA-5R6E',await preparePerformanceUpgrade({mode})],['EA-5R6F',await prepareOfflineUpgrade({mode})],['EA-5R7-workbooks',await prepareWorkbookUpgrade({mode})]);
 const forward=atomic(parts.map(x=>x[1]),'forward'),rollback=atomic(parts.map(x=>x[1]).reverse(),'rollback');
 return Object.freeze({from,target,projectRef:'wylxvmkcrexwfpjpbhyy',phases:parts.map(x=>x[0]),forward,rollback,forwardSha256:sha(forward),rollbackSha256:sha(rollback),
  flags:Object.freeze({CP_EXCEL_PACKAGES_ENABLED:'true',CP_EXCEL_CONTENT_ENABLED:target==='online'?'true':'false',
   CP_EXCEL_PERFORMANCE_ENABLED:target==='online'?'true':'false',CP_EXCEL_WORKBOOKS_ENABLED:target==='online'?'true':'false',
   CP_EXCEL_OFFLINE_ENABLED:'false'}),
  workbookCapacityApprovalRequired:target==='online',offlinePolicyApprovalRequired:true,hostedInstallationAuthorized:false,deploymentAllowed:false,activationAllowed:false,
  rollbackPolicy:'Disable affected gateway flags or restore the previous compatible private deployment BEFORE rollback. Preserve new records/tables; no DROP or truncate. Re-enabling retained catalogs needs a separately reviewed reactivation packet.'});
}

function accessGuard(sql){
 const routines=[['observe_google','text,text,text'],['studio_snapshot','']];
 const guards=routines.map(([name,args])=>{
  const anchor='create or replace function cp_excel_private.'+name+'(';
  if(sql.split(anchor).length!==2)throw Error('Step 1A source mismatch: '+name);
  const def=sql.slice(sql.indexOf(anchor)),end=def.indexOf('$$;');
  if(end<0)throw Error('Step 1A delimiter missing');
  const source=def.slice(0,end+3).split('$$')[1];
  return " if not exists(select 1 from pg_catalog.pg_proc p where p.oid=pg_catalog.to_regprocedure('cp_excel_private."+name+"("+args+")') and p.proowner='cp_excel_owner'::pg_catalog.regrole and p.prosecdef and p.proconfig=array['search_path=pg_catalog']::text[] and p.prosrc=$online_body$"+source+"$online_body$) then raise exception 'Step 2 access source or authority mismatch: "+name+"'; end if;";
 });
 // Hold the private admission/catalog tables for the whole upgrade, then
 // each existing subpacket verifies its exact predecessor dispatcher.
 return "\nbegin;\nset local role cp_excel_owner;\nset local lock_timeout='5s';\nlock table cp_excel_private.oauth_gate,cp_excel_private.admin_session,cp_excel_private.members,cp_excel_private.control,cp_excel_private.section_grants,cp_excel_private.sessions,cp_excel_private.oauth_flows,cp_excel_private.events,cp_excel_private.package_versions,cp_excel_private.package_assignments,cp_excel_private.access_policy,cp_excel_private.access_history in access exclusive mode nowait;\ndo $online_guard$\nbegin\n"+guards.join('\n')+"\nend\n$online_guard$;\ncommit;\n";
}
