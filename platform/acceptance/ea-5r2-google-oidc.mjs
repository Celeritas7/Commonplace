// Disposable Google protocol verification. No default network transport,
// actual client credentials, live configuration or deployment entry.
import {createLocalJWKSet,decodeProtectedHeader,jwtVerify} from 'jose';
export const GOOGLE_FIXTURE=Object.freeze({
 issuer:'https://accounts.google.com',
 authorizationEndpoint:'https://accounts.google.com/o/oauth2/v2/auth',
 tokenEndpoint:'https://oauth2.googleapis.com/token',
 jwksEndpoint:'https://www.googleapis.com/oauth2/v3/certs',
 clientId:'ea5r2-disposable.apps.googleusercontent.com',
 redirectUri:'https://commonplace-fixture.example.invalid/auth/callback'
});
const fixtureSecret='not-a-real-google-credential-ea5r2';
export const GOOGLE_REVIEW=Object.freeze({...GOOGLE_FIXTURE,clientId:'ea5r2-prepared-review.apps.googleusercontent.com',redirectUri:'https://commonplace-review.example.invalid/auth/callback'});
const reviewSecret='not-a-real-google-credential-prepared-review';
const hex=/^[0-9a-f]{64}$/;
const codePattern=/^[\x21-\x7e]{1,2048}$/;
const kid=/^[A-Za-z0-9_.-]{1,128}$/;
const b64=/^[A-Za-z0-9_-]+$/;
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const max=65536;
const unavailable=()=>Error('GOOGLE_FIXTURE_UNAVAILABLE');
async function jsonAt(transport,url,options){
 try{
  const res=await transport(url,{...options,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(6000)});
  if(!res||res.redirected||res.url&&res.url!==url)throw unavailable();
  if(!res.ok){
   await res.body?.cancel();
   if(url===GOOGLE_FIXTURE.tokenEndpoint&&[400,401,403].includes(res.status))return null;
   throw unavailable();
  }
  if(!/^application\/json(?:\s*;|$)/i.test(res.headers.get('content-type')??''))throw unavailable();
  const length=res.headers.get('content-length');
  if(length!==null&&(!/^\d+$/.test(length)||Number(length)>max))throw unavailable();
  if(!res.body)throw unavailable();
  const reader=res.body.getReader(),chunks=[];
  let size=0;
  try{
   while(true){
    const {done,value}=await reader.read();if(done)break;
    size+=value.byteLength;
    if(size>max){await reader.cancel();throw unavailable();}
    chunks.push(Buffer.from(value));
   }
   const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)));
   if(!plain(data))throw unavailable();
   return data;
  }finally{reader.releaseLock();}
 }catch{throw unavailable();}
}
function keySet(data){
 if(!plain(data)||!Array.isArray(data.keys)||data.keys.length<1||data.keys.length>32)return null;
 const seen=new Set(),keys=[];
 for(const k of data.keys){
  if(!plain(k)||!kid.test(k.kid??'')||seen.has(k.kid)||k.kty!=='RSA'||
   typeof k.n!=='string'||!b64.test(k.n)||k.n.length<342||k.n.length>1366||
   typeof k.e!=='string'||!b64.test(k.e)||k.e.length>16||
   k.alg!==undefined&&k.alg!=='RS256'||k.use!==undefined&&k.use!=='sig'||
   k.key_ops!==undefined&&(!Array.isArray(k.key_ops)||k.key_ops.length!==1||k.key_ops[0]!=='verify')||
   ['d','p','q','dp','dq','qi','oth','jku','x5u'].some(name=>Object.hasOwn(k,name)))return null;
  seen.add(k.kid);keys.push({kty:'RSA',kid:k.kid,n:k.n,e:k.e,alg:'RS256',use:'sig'});
 }
 return keys;
}
function identity(p,nonce,now,profile){
 const t=Math.floor(now()/1000);
 if(p.nonce!==nonce||p.email_verified!==true||
  typeof p.email!=='string'||p.email.length>254||!/^[^@\s]+@[^@\s]+$/.test(p.email)||
  typeof p.sub!=='string'||p.sub.length<1||p.sub.length>255||
  !Number.isSafeInteger(p.iat)||p.iat>t+60||p.iat<t-600||
  !Number.isSafeInteger(p.exp)||p.exp<=t||p.exp>t+7200||p.exp<=p.iat||
  p.aud!==profile.clientId||p.azp!==undefined&&p.azp!==profile.clientId)return null;
 const email=p.email.toLowerCase(),domain=email.split('@')[1];
 // Conservative email admission: Gmail or verified Workspace hosted domain.
 // Third-party mailbox ownership requires separately reviewed verification.
 if(domain!=='gmail.com'&&!(typeof p.hd==='string'&&p.hd.toLowerCase()===domain))return null;
 return Object.freeze({iss:profile.issuer,aud:profile.clientId,sub:p.sub,
  email,email_verified:true,nonce,iat:p.iat,exp:p.exp});
}
export function createGoogleFixtureVerifier({mode,transport,now=Date.now}){
 if(mode!=='disposable-only'||typeof transport!=='function'||typeof now!=='function')throw Error('Disposable Google transport required');
 return makeVerifier(GOOGLE_FIXTURE,fixtureSecret,transport,now,false);
}
export function createGoogleReviewVerifier({mode,transport,now=Date.now}={}){
 if(mode!=='review-only'||typeof transport!=='function'||typeof now!=='function')throw Error('Injected review Google transport required');
 return makeVerifier(GOOGLE_REVIEW,reviewSecret,transport,now,true);
}
// Explicit hosted provider configuration; provider endpoints remain fixed.
export function createHostedGoogleVerifier({mode,clientId,clientSecret,origin,transport,now=Date.now}={}){
 if(mode!=='hosted-candidate'||typeof transport!=='function'||typeof now!=='function'||
  typeof clientId!=='string'||!/^\d{6,30}-[A-Za-z0-9_-]{8,120}\.apps\.googleusercontent\.com$/.test(clientId)||
  typeof clientSecret!=='string'||! /^[\x21-\x7e]{16,512}$/.test(clientSecret)||
  clientSecret.startsWith('not-a-real-google-credential')||
  typeof origin!=='string'||!/^https:\/\/[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.vercel\.app$/.test(origin)||
  origin==='https://commonplace-gamma.vercel.app')throw Error('Hosted Google configuration required');
 const profile=Object.freeze({...GOOGLE_FIXTURE,clientId,redirectUri:origin+'/auth/callback'});
 return Object.freeze({profile,verify:makeVerifier(profile,clientSecret,transport,now,true)});
}
function makeVerifier(profile,secret,transport,now,cacheKeys){
 // Bounded per-instance key cache, no stale fallback or retry on failure.
 // Unknown key refresh is coalesced and rate bounded; this is not a global
 // provider quota or a production cache-policy attestation.
 let cached=null,expiresAt=0,refreshAfter=0,loading=null;
 async function keysFor(id){
  if(!cacheKeys)return keySet(await jsonAt(transport,profile.jwksEndpoint,{method:'GET',headers:{Accept:'application/json'}}));
  const t=now();
  if(cached&&t<expiresAt&&cached.some(k=>k.kid===id))return cached;
  if(loading)return loading;
  if(t<refreshAfter)return null;
  refreshAfter=t+15000;
  loading=(async()=>{
   cached=null;expiresAt=0;
   const keys=keySet(await jsonAt(transport,profile.jwksEndpoint,{method:'GET',headers:{Accept:'application/json'}}));
   if(keys){cached=keys;expiresAt=now()+60000;}
   return keys;
  })();
  try{return await loading;}finally{loading=null;}
 }
 return async function exchangeAndVerify({code,codeVerifier,nonce,redirectUri,clientId}){
  if(typeof code!=='string'||!codePattern.test(code)||!hex.test(codeVerifier??'')||!hex.test(nonce??'')||
   redirectUri!==profile.redirectUri||clientId!==profile.clientId)return null;
  const result=await jsonAt(transport,profile.tokenEndpoint,{method:'POST',
   headers:{Accept:'application/json','Content-Type':'application/x-www-form-urlencoded'},
   body:new URLSearchParams({code,client_id:clientId,client_secret:secret,redirect_uri:redirectUri,
    grant_type:'authorization_code',code_verifier:codeVerifier}).toString()});
  const idToken=result?.id_token;
  if(typeof idToken!=='string'||idToken.length>16000||!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(idToken))return null;
  let header;
  // The unverified header is never identity evidence. It selects only a
  // key from the fixed issuer endpoint; embedded or remote key URLs are denied.
  try{header=decodeProtectedHeader(idToken);}catch{return null;}
  if(header.alg!=='RS256'||!kid.test(header.kid??'')||header.typ!==undefined&&header.typ!=='JWT'||
   Object.keys(header).some(k=>!['alg','kid','typ'].includes(k)))return null;
  const keys=await keysFor(header.kid);
  if(!keys||!keys.some(k=>k.kid===header.kid))return null;
  let payload;
  try{
   ({payload}=await jwtVerify(idToken,createLocalJWKSet({keys}),{
    algorithms:['RS256'],issuer:[profile.issuer,'accounts.google.com'],audience:clientId,
    requiredClaims:['iss','aud','sub','iat','exp','nonce','email','email_verified'],
    currentDate:new Date(now()),maxTokenAge:600,clockTolerance:0
   }));
  }catch{return null;}
  // No ID, access or refresh token and no full provider claims leave this adapter.
  return identity(payload,nonce,now,profile);
 };
}
