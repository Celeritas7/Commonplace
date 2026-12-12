// Private Node function only. No default active origin, secrets or provider calls.
import {readFileSync} from 'node:fs';
import {createHostedUi} from './ea-5r6-ui.mjs';
import {createHostedRequestCore} from './ea-5r2-request-core.mjs';
import {createHostedGoogleVerifier} from './ea-5r2-google-oidc.mjs';
import {createHostedHttpsTransport} from './ea-5r2-https-transport.mjs';
import {createHostedHttpsStore} from './ea-5r2-capability-store.mjs';
import {restorePrivateFunctionPayload} from './ea-5r2-private-assets-runtime.mjs';
import {createOriginBoundNodeHandler} from './ea-5r2-node-review-adapter.mjs';
import {PROJECT_REF} from './ea-5r2-runtime-transport.mjs';
import {createRestrictedOffline} from './ea-5r6f-offline.mjs';
import {createDurableWorkbookRuntime,restoreWorkbookTemplates} from './ea-5r7-workbook-runtime.mjs';
import {createLessonImageRuntime} from './ea-5r7-image-runtime.mjs';
import {createOriginalLearningRuntime} from './ea-5r7-original-runtime.mjs';
export const HOSTED_COOKIES=Object.freeze({flow:'__Host-cp_excel_flow',learner:'__Host-cp_excel_learner',admin:'__Host-cp_excel_admin'});
const fail=()=>{throw Error('EXCEL_HOSTED_CONFIGURATION_REQUIRED');};
const hex=/^[0-9a-f]{64}$/;
const mailbox=/^[^@\s]+@[^@\s]+$/;
export const unavailable=(_req,res)=>{
 res.statusCode=503;
 res.setHeader('Cache-Control','private, no-store, max-age=0');
 res.setHeader('Content-Type','text/plain; charset=utf-8');
 res.setHeader('Referrer-Policy','no-referrer');
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Content-Security-Policy',"default-src 'none'; frame-ancestors 'none'");
 res.end('Unavailable');
};
export function createHostedHandler({env,payload,metadata,transport,inspectWorkbook,now=Date.now}={}){
 try{
  if(!env||env.CP_EXCEL_GATEWAY_ENABLED!=='true'||env.VERCEL_ENV!=='production'||
   env.CP_EXCEL_PROJECT_REF!==PROJECT_REF||typeof transport!=='function'||
   env.NODE_TLS_REJECT_UNAUTHORIZED&&env.NODE_TLS_REJECT_UNAUTHORIZED!=='1'||env.NODE_EXTRA_CA_CERTS)fail();
  const origin=env.CP_EXCEL_LEARNER_ORIGIN;
  if(typeof origin!=='string'||!/^https:\/\/[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.vercel\.app$/.test(origin)||
   origin==='https://commonplace-gamma.vercel.app'||env.VERCEL_PROJECT_PRODUCTION_URL!==new URL(origin).host)fail();
  const administrator=Object.freeze({email:env.CP_EXCEL_ADMIN_EMAIL,sub:env.CP_EXCEL_ADMIN_SUB});
  if(typeof administrator.email!=='string'||administrator.email.length>254||!mailbox.test(administrator.email)||
   administrator.email!==administrator.email.toLowerCase()||typeof administrator.sub!=='string'||!/^\d{1,255}$/.test(administrator.sub))fail();
  const keys={admission:env.CP_EXCEL_ADMISSION_KEY,delivery:env.CP_EXCEL_DELIVERY_KEY,admin:env.CP_EXCEL_ADMIN_KEY};
  if(!Object.values(keys).every(k=>typeof k==='string'&&hex.test(k))||new Set(Object.values(keys)).size!==3)fail();
  const {profile,verify}=createHostedGoogleVerifier({mode:'hosted-candidate',clientId:env.CP_EXCEL_GOOGLE_CLIENT_ID,
   clientSecret:env.CP_EXCEL_GOOGLE_CLIENT_SECRET,origin,transport,now});
  const invoke=createHostedHttpsTransport({mode:'hosted-candidate',projectRef:PROJECT_REF,publishableKey:env.CP_EXCEL_PUBLISHABLE_KEY,keys,transport,now});
  const store=createHostedHttpsStore({mode:'hosted-candidate',invoke});
  const assets=restorePrivateFunctionPayload(payload,metadata);
  const presentation=createHostedUi(readFileSync(new URL('./ea-5r6-homepage.html',import.meta.url)),metadata.homepageSha256);
  const readShell=path=>{
   const asset=assets.shell(path);
   if(path!=='/account.js'||!asset)return asset;
   return {...asset,body:Buffer.from(asset.body.toString('utf8').replace('Choose your account.','Use your approved Google account.'))};
  };
  const packageFlag=env.CP_EXCEL_PACKAGES_ENABLED;
  if(packageFlag!==undefined&&!['true','false'].includes(packageFlag))fail();
  const contentFlag=env.CP_EXCEL_CONTENT_ENABLED;
  if(contentFlag!==undefined&&!['true','false'].includes(contentFlag)||contentFlag==='true'&&packageFlag!=='true')fail();
  const performanceFlag=env.CP_EXCEL_PERFORMANCE_ENABLED;
  if(performanceFlag!==undefined&&!['true','false'].includes(performanceFlag)||performanceFlag==='true'&&contentFlag!=='true')fail();
  const offlineFlag=env.CP_EXCEL_OFFLINE_ENABLED;
  if(offlineFlag!==undefined&&!['true','false'].includes(offlineFlag)||offlineFlag==='true'&&(performanceFlag!=='true'||env.CP_EXCEL_OFFLINE_POLICY_APPROVED!=='true'))fail();
  let offline=null;
  if(offlineFlag==='true'){
   if(!/^[1-9][0-9]{0,2}$/.test(env.CP_EXCEL_OFFLINE_HOURS??''))fail();
   offline=createRestrictedOffline({mode:'hosted-candidate',origin,scoped:assets.curriculum,hours:Number(env.CP_EXCEL_OFFLINE_HOURS),privateJwk:JSON.parse(env.CP_EXCEL_OFFLINE_SIGNING_JWK??''),now});
  }
  const workbookFlag=env.CP_EXCEL_WORKBOOKS_ENABLED;
  if(workbookFlag!==undefined&&!['true','false'].includes(workbookFlag)||workbookFlag==='true'&&(performanceFlag!=='true'||env.CP_EXCEL_WORKBOOK_CAPACITY_APPROVED!=='true'))fail();
  const submissionFlag=env.CP_EXCEL_SUBMISSIONS_ENABLED;
  if(submissionFlag!==undefined&&!['true','false'].includes(submissionFlag)||submissionFlag==='true'&&(workbookFlag!=='true'||env.CP_EXCEL_SUBMISSION_CAPACITY_APPROVED!=='true'))fail();
  const workbookRuntime=workbookFlag==='true'?createDurableWorkbookRuntime({mode:'hosted-candidate',inspectWorkbook,submissions:submissionFlag==='true',templates:restoreWorkbookTemplates(readFileSync(new URL('./workbook-templates.json',import.meta.url)),metadata.workbookTemplatesSha256)}):null;
  const imageFlag=env.CP_EXCEL_IMAGES_ENABLED;
  if(imageFlag!==undefined&&!['true','false'].includes(imageFlag)||imageFlag==='true'&&(contentFlag!=='true'||submissionFlag!=='true'||offlineFlag==='true'||env.CP_EXCEL_IMAGE_CAPACITY_APPROVED!=='true'))fail();
  const imageRuntime=imageFlag==='true'?createLessonImageRuntime({inspectImage:inspectWorkbook}):null;
  const originalFlag=env.CP_EXCEL_ORIGINAL_LEARNING_ENABLED;
  if(originalFlag!==undefined&&!['true','false'].includes(originalFlag)||originalFlag==='true'&&(imageFlag!=='true'||offlineFlag==='true'||metadata.originalLearning!==true||env.CP_EXCEL_ORIGINAL_CAPACITY_APPROVED!=='true'))fail();
  const originalRuntime=originalFlag==='true'?createOriginalLearningRuntime({scoped:assets.curriculum}):null;
  const gateway=createHostedRequestCore({workbookRuntime,offline,imageRuntime,originalRuntime,performanceEnabled:performanceFlag==='true',contentEnabled:contentFlag==='true',packagesEnabled:packageFlag==='true',mode:'hosted-candidate',origin,administrator,cookies:HOSTED_COOKIES,
   profile,verify,store,scoped:assets.curriculum,adminStudio:true,google:true,readShell,landingNavigation:true,now,presentation});
  return createOriginBoundNodeHandler({origin,gateway,workbooks:!!workbookRuntime,submissions:submissionFlag==='true',images:imageFlag==='true',originalLearning:originalFlag==='true'});
 }catch{return unavailable;}
}
