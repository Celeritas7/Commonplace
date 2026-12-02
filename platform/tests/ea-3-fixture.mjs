import assert from 'node:assert/strict';
import {request} from 'node:http';
import {buildOnlineBundle} from '../excel-online/build.mjs';
import {createGateway} from '../excel-online/gateway.mjs';
export const config={version:1,environment:'excel-online',origin:'https://learner.example.invalid',project_ref:'abcdefghijklmnopqrst',publishable_key:'sb_publishable_fixture_only_12345'};
export const fixtureCommit='2f4e110ebfdd57ef7b54d64846046976241583b6';
export const a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002';
export const base='https://'+config.project_ref+'.supabase.co';
const expires=()=>Math.floor(Date.now()/1000)+3600;
const encode=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
export const fixtureToken=(sub=a,patch={})=>encode({alg:'HS256',typ:'JWT'})+'.'+encode({iss:base+'/auth/v1',sub,session_id:'00000000-0000-4000-8000-000000000003',aud:'authenticated',role:'authenticated',is_anonymous:false,amr:[{method:'oauth'}],exp:expires(),...patch})+'.synthetic';
let building;
export const getBundle=()=>building??=buildOnlineBundle({configuration:config,sourceCommit:fixtureCommit});
export async function startFixture(bundle,verify){
 const server=createGateway(bundle,{verify});
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 const port=server.address().port;
 const call=(path,{method='GET',cookie,body,headers={}}={})=>new Promise((resolve,reject)=>{
  const payload=body===undefined?null:Buffer.from(JSON.stringify(body));
  const req=request({host:'127.0.0.1',port,path,method,headers:{Host:new URL(config.origin).host,
   ...(cookie?{Cookie:cookie}:{}),...(payload?{'Content-Type':'application/json','Content-Length':payload.length,Origin:config.origin}:{}),...headers}},res=>{
   const chunks=[];res.on('data',c=>chunks.push(c));res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(chunks),get text(){return this.body.toString('utf8');}}));
  });req.on('error',reject);req.end(payload);
 });
 async function login(previousCookie){
  const page=await call('/platform/auth/index.html?account',{cookie:previousCookie});
  assert.equal(page.status,200);
  const cookie=page.headers['set-cookie'][0].split(';')[0];
  const challenge=page.text.match(/name="cp-ea-challenge" content="([a-f0-9]{64})"/)?.[1];
  assert.ok(challenge);
  return {cookie,challenge};
 }
 async function open(session,token){return call('/ea/session/open',{method:'POST',cookie:session.cookie,body:{challenge:session.challenge,token}});}
 return {call,login,open,close:()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections();})};
}
