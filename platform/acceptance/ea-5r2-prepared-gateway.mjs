// Single sealed-payload review gateway. No live configuration, default network,
// credential discovery, database pool creation, server listener or deploy entry.
import {createRequestCore} from './ea-5r2-request-core.mjs';
import {createPreparedStore,createPreparedHttpsStore} from './ea-5r2-capability-store.mjs';
import {createGoogleReviewVerifier,GOOGLE_REVIEW} from './ea-5r2-google-oidc.mjs';
import {restorePrivateFunctionPayload} from './ea-5r2-private-assets-runtime.mjs';
import {createCapabilityTransport,PROJECT_REF} from './ea-5r2-runtime-transport.mjs';
export const REVIEW=Object.freeze({
 origin:'https://commonplace-review.example.invalid',
 administrator:Object.freeze({email:'review-owner@example.invalid',sub:'prepared-review-owner'}),
 cookies:Object.freeze({flow:'__Host-cp_ea5r2_review_flow',learner:'__Host-cp_ea5r2_review_learner',admin:'__Host-cp_ea5r2_review_admin'})
});
const exact=(x,fields)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===fields.length&&fields.every(k=>Object.hasOwn(x,k));
const bad=()=>{throw Error('PREPARED_GATEWAY_REVIEW_REQUIRED');};
const handlers=new WeakSet();
export const isPreparedReviewGateway=handle=>handlers.has(handle);
// This validates the configuration *shape* offline, not ownership, Google
// provider settings, eligibility, deployment or authority to make a call.
// Never accept a secret or infer the origin from a browser/forwarded header.
export function reviewGoogleConfiguration(config){
 if(!exact(config,['mode','projectRef','origin','clientId','redirectUri','administrator'])||
  config.mode!=='review-only'||config.projectRef!==PROJECT_REF||
  typeof config.origin!=='string'||config.origin.length>253||
  !/^https:\/\/(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(config.origin)||
  config.origin==='https://commonplace-gamma.vercel.app'||
  /\.(?:invalid|localhost|test|example)$/.test(config.origin)||
  config.redirectUri!==config.origin+'/auth/callback'||
  typeof config.clientId!=='string'||!/^[0-9]{6,30}-[a-zA-Z0-9_-]{8,120}\.apps\.googleusercontent\.com$/.test(config.clientId)||
  !exact(config.administrator,['email','sub'])||typeof config.administrator.email!=='string'||
  config.administrator.email.length>254||! /^[^@\s]+@[^@\s]+$/.test(config.administrator.email)||
  config.administrator.email!==config.administrator.email.toLowerCase()||
  typeof config.administrator.sub!=='string'||! /^\d{1,255}$/.test(config.administrator.sub))bad();
 return Object.freeze({status:'HOLD_CONFIGURATION_SHAPE_ONLY',projectRef:PROJECT_REF,
  exactRedirectRequired:true,dedicatedOriginRequired:true,
  clientSecretRequiredServerSide:true,administratorBindingRequired:true,
  providerSettingsVerified:false,hostingVerified:false,productionQualified:false,providerCallsAllowed:false,deploymentAllowed:false});
}
export function createPreparedReviewGateway(options){
 if(!exact(options,['mode','payload','metadata','pools','googleTransport','now'])||
  options.mode!=='review-only'||typeof options.googleTransport!=='function'||typeof options.now!=='function')bad();
 const {payload,metadata,pools,googleTransport,now}=options;
 const assets=restorePrivateFunctionPayload(payload,metadata);
 const transaction=createCapabilityTransport({mode:'review-only',pools});
 const store=createPreparedStore({mode:'review-only',transaction});
 const verify=createGoogleReviewVerifier({mode:'review-only',transport:googleTransport,now});
 const handle=createRequestCore({...REVIEW,profile:GOOGLE_REVIEW,verify,store,
  scoped:assets.curriculum,adminStudio:true,google:true,readShell:assets.shell,landingNavigation:true,now});
 handlers.add(handle);return handle;
}

// Same sealed curriculum, browser guards and independently signed Google
// verification; only the injected disposable database transport differs.
export function createPreparedHttpsReviewGateway(options){
 if(!exact(options,['mode','payload','metadata','invoke','googleTransport','now'])||
  options.mode!=='review-only'||typeof options.invoke!=='function'||typeof options.googleTransport!=='function'||typeof options.now!=='function')bad();
 const {payload,metadata,invoke,googleTransport,now}=options;
 const assets=restorePrivateFunctionPayload(payload,metadata);
 const store=createPreparedHttpsStore({mode:'review-only',invoke});
 const verify=createGoogleReviewVerifier({mode:'review-only',transport:googleTransport,now});
 const handle=createRequestCore({...REVIEW,profile:GOOGLE_REVIEW,verify,store,
  scoped:assets.curriculum,adminStudio:true,google:true,readShell:assets.shell,landingNavigation:true,now});
 handlers.add(handle);return handle;
}
