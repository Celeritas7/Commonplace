// Disposable shared-project HTTP boundary, not a deployable gateway.
// No live target, listener, network exchange, real provider identity or credential.
import {readFileSync} from 'node:fs';
import {GOOGLE_FIXTURE,createGoogleFixtureVerifier} from './ea-5r2-google-oidc.mjs';
import {createFixtureCurriculum,ACCOUNT_PAGE,ACCOUNT_SCRIPT} from './ea-5r2-curriculum.mjs';
import {isFixtureSectionCurriculum} from './ea-5r2-section-runtime.mjs';
import {createRequestCore} from './ea-5r2-request-core.mjs';
export {FIXTURE_ROLES,createFixtureStore,createPreparedStore} from './ea-5r2-capability-store.mjs';
export const FIXTURE=Object.freeze({
 origin:'https://commonplace-fixture.example.invalid',
 issuer:'https://accounts.example.invalid',
 clientId:'ea5r2-disposable-client',
 administrator:Object.freeze({email:'owner@example.invalid',sub:'fixture-owner-subject'}),
 cookies:Object.freeze({flow:'__Host-cp_ea5r2_flow',learner:'__Host-cp_ea5r2_learner',admin:'__Host-cp_ea5r2_admin'})
});
const {origin,issuer,clientId,administrator,cookies}=FIXTURE;
const syntheticProfile=Object.freeze({issuer,clientId,authorizationEndpoint:issuer+'/o/oauth2/v2/auth'});
const studioRoutes=Object.freeze({
 '/admin/studio.js':Object.freeze({file:new URL('../admin/restricted-excel.mjs',import.meta.url),type:'text/javascript; charset=utf-8'}),
 '/admin/studio.css':Object.freeze({file:new URL('../admin/studio.css',import.meta.url),type:'text/css; charset=utf-8'})
});
export function createFixtureBoundary({mode,store,exchangeAndVerify,provider='synthetic',googleTransport,bundle,sectionCurriculum,adminStudio=false,now=Date.now,packagesEnabled=false}){
 if(mode!=='disposable-only'||!store||typeof adminStudio!=='boolean'||!['synthetic','google-disposable'].includes(provider))throw Error('Disposable boundary required');
 const google=provider==='google-disposable';
 if(google?(exchangeAndVerify!==undefined||typeof googleTransport!=='function'):
  (typeof exchangeAndVerify!=='function'||googleTransport!==undefined))throw Error('Exact fixture verifier required');
 const profile=google?GOOGLE_FIXTURE:syntheticProfile;
 const verify=google?createGoogleFixtureVerifier({mode,transport:googleTransport,now}):exchangeAndVerify;
 if(sectionCurriculum!==undefined&&(!isFixtureSectionCurriculum(sectionCurriculum)||bundle!==undefined))throw Error('Exact compiled section curriculum required');
 const scoped=sectionCurriculum??null;
 const curriculum=bundle===undefined?null:createFixtureCurriculum(bundle);
 const readShell=path=>{
  if(path==='/account')return {body:ACCOUNT_PAGE,type:'text/html; charset=utf-8'};
  if(path==='/account.js')return {body:ACCOUNT_SCRIPT,type:'text/javascript; charset=utf-8'};
  const a=studioRoutes[path];return a?{body:readFileSync(a.file),type:a.type}:null;
 };
 return createRequestCore({origin,administrator,cookies,profile,verify,store,scoped,curriculum,adminStudio,google,readShell,now,packagesEnabled});
}
