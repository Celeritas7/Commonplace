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
 if(mode==='review-only'&&from==='packages'&&target==='preauthorized'){
  const packet=await preparePreauthorizedUpgrade({mode});
  return Object.freeze({...packet,from,target,projectRef:'wylxvmkcrexwfpjpbhyy',phases:['EA-5R7-Step-1A'],
   flags:Object.freeze({CP_EXCEL_PACKAGES_ENABLED:'true',CP_EXCEL_CONTENT_ENABLED:'false',CP_EXCEL_PERFORMANCE_ENABLED:'false',CP_EXCEL_WORKBOOKS_ENABLED:'false',CP_EXCEL_OFFLINE_ENABLED:'false'}),
   workbookCapacityApprovalRequired:false,offlinePolicyApprovalRequired:true,hostedInstallationAuthorized:false,deploymentAllowed:false,activationAllowed:false});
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
