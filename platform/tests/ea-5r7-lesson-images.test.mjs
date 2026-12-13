import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {Readable} from 'node:stream';
import {PGlite} from '@electric-sql/pglite';
import {prepareHttpsSchemaCandidate} from '../acceptance/ea-5r2-private-schema.mjs';
import {prepareOperationalUpgrade} from '../acceptance/ea-5r7-operational-upgrade.mjs';
import {createPreparedHttpsStore} from '../acceptance/ea-5r2-capability-store.mjs';
import {createReviewHttpsTransport} from '../acceptance/ea-5r2-https-transport.mjs';
import {PROJECT_REF} from '../acceptance/ea-5r2-runtime-transport.mjs';
import {DEFAULT_PACKAGE} from '../acceptance/ea-5r6b-packages.mjs';
import {createLessonImageRuntime} from '../acceptance/ea-5r7-image-runtime.mjs';
import {projectContentAsset} from '../acceptance/ea-5r6d-content.mjs';
import {inspectAttachment} from '../materials/file-policy.mjs';
import {createOriginBoundNodeHandler} from '../acceptance/ea-5r2-node-review-adapter.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex'),random=()=>randomBytes(32).toString('hex');
const origin='https://lesson-images.example.invalid',lesson='Section_1_Study.html',engineering='00000000-0000-4000-8000-000000000004';
const grant=(email,mask=1,packageId=engineering)=>({op:'save',id:null,revision:0,email,displayName:'',mask,packageId,version:1,expiresAt:null});
const fixture=JSON.parse(await readFile(new URL('./fixtures/image-bytes.json',import.meta.url),'utf8'));
const png=Buffer.from(fixture.png,'base64');
// Add a valid bounded ancillary PNG text chunk so the test exercises the
// larger signed request guard without relying on a huge checked-in file.
function largePNG(){
 const data=Buffer.from('Note\0'+'a'.repeat(12000)),type=Buffer.from('tEXt'),payload=Buffer.concat([type,data]);
 let crc=0xffffffff;
 for(const v of payload){crc^=v;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
 const size=Buffer.alloc(4),checksum=Buffer.alloc(4);size.writeUInt32BE(data.length);checksum.writeUInt32BE((crc^0xffffffff)>>>0);
 return Buffer.concat([png.subarray(0,png.length-12),size,payload,checksum,png.subarray(png.length-12)]);
}
test('Step 3 image migration is review-only and retains all bytes on rollback',async()=>{
 const p=await prepareOperationalUpgrade({mode:'review-only',from:'submissions',target:'images'});
 assert.equal(p.flags.CP_EXCEL_IMAGES_ENABLED,'true');assert.equal(p.flags.CP_EXCEL_OFFLINE_ENABLED,'false');
 assert.equal(p.imageCapacityApprovalRequired,true);
 assert.deepEqual(p.imageLimits,{fileBytes:1048576,retainedBytes:8388608,records:100,perVersion:6});
 assert.equal(p.forwardSha256,sha(p.forward));assert.equal(p.rollbackSha256,sha(p.rollback));
 assert.equal(p.hostedInstallationAuthorized,false);assert.equal(p.activationAllowed,false);
 assert.match(p.forward,/Image dispatcher source or authority mismatch/);
 assert.doesNotMatch(p.rollback,/\bdrop\s+(table|schema|role)\b/i);
 await assert.rejects(()=>prepareOperationalUpgrade({mode:'live',from:'submissions',target:'images'}));
 await assert.rejects(()=>prepareOperationalUpgrade({mode:'review-only',from:'online',target:'images'}));
});
test('signed image lifecycle preserves private content versions, scope, integrity and rollback',async()=>{
 const seed=new PGlite();let data;try{data=await seed.dumpDataDir('none');}finally{await seed.close();}
 const db=new PGlite({loadDataDir:data,database:'postgres'});
 try{
  await db.exec('set session authorization postgres;');
  await db.exec("create role anon nologin;create role authenticated nologin;create role authenticator nologin;create role service_role nologin;grant usage on schema public to anon;create table public.incumbent_witness(id int primary key);insert into public.incumbent_witness values(1);");
  await db.exec((await prepareHttpsSchemaCandidate({mode:'review-only'})).sql);
  const keys=Object.fromEntries(['admission','delivery','admin'].map(k=>[k,random()]));
  await db.transaction(async tx=>{await tx.exec('set local role cp_excel_owner');for(const [cap,key] of Object.entries(keys))await tx.query("insert into cp_excel_rpc_private.capability_keys values($1,decode($2,'hex'))",[cap,key]);});
  let large=0;
  const invoke=createReviewHttpsTransport({mode:'review-only',projectRef:PROJECT_REF,publishableKey:'sb_publishable_fixture_only_1234567890',keys,transport:async(_url,opts)=>{
   const b=JSON.parse(opts.body),q=JSON.parse(b.request);
   if(q.op==='admin_action'&&q.args[2]==='adminLessonImage'&&Buffer.byteLength(b.request)>8192)large++;
   const value=await db.transaction(async tx=>{await tx.exec('set local role anon');return (await tx.query('select public.cp_excel_https_v1($1::text,$2::bigint,$3::text,$4::text,$5::text) value',[b.capability,b.issued_at,b.nonce,b.request,b.proof])).rows[0].value;});
   return new Response(JSON.stringify(value),{status:200,headers:{'content-type':'application/json'}});
  }});
  const store=createPreparedHttpsStore({mode:'review-only',invoke});
  async function flow(purpose){const s=random(),b=random(),n=random(),v=random(),t=random();assert.equal(await store.begin(s,b,n,v,purpose),true);assert.equal((await store.consume(s,b)).purpose,purpose);return {s,b,t};}
  const af=await flow('admin');assert.equal(await store.adminLogin(af.s,af.b,af.t),true);
  const admin=async(op,q={})=>{const r=await store.adminAction(af.b,af.t,op,q);assert.equal(r.allowed,true);return r.value;};
  for(const [from,target] of [['baseline','packages'],['packages','preauthorized'],['preauthorized','online'],['online','submissions']])await db.exec((await prepareOperationalUpgrade({mode:'review-only',from,target})).forward);
  const a=await admin('preauthManage',grant('a@example.invalid')),b=await admin('preauthManage',grant('b@example.invalid',2)),c=await admin('preauthManage',grant('c@example.invalid',1,DEFAULT_PACKAGE));
  const login=async email=>{const f=await flow('learner');assert.equal(await store.learnerLogin(f.s,f.b,email,'sub-'+email,f.t),'ready');return f;};
  const A=await login('a@example.invalid'),B=await login('b@example.invalid'),C=await login('c@example.invalid');
  const base={op:'new',id:'',version:0,expected:0,section:1,lesson,packageId:engineering,packageVersion:1,kind:'explanation',title:'Engineering diagram',blocks:[{kind:'paragraph',text:'Study the diagram.'}]};
  let v=await admin('contentSave',base);
  const snapshot=()=>admin('contentSnapshot'),members=()=>admin('studioSnapshot');
  const contentBefore=await snapshot(),membersBefore=await members();
  const packet=await prepareOperationalUpgrade({mode:'review-only',from:'submissions',target:'images'});
  await db.exec(packet.forward);
  assert.deepEqual(await snapshot(),contentBefore);assert.deepEqual(await members(),membersBefore);
  const runtime=createLessonImageRuntime({inspectImage:inspectAttachment});
  const aa={adminContextValid:true,readAllowed:true,postAllowed:true,adminCheck:async()=>true,adminImage:q=>store.adminAction(af.b,af.t,'adminLessonImage',q)};
  const la=f=>({readAllowed:true,learnerImage:q=>store.learnerLessonImage(f.b,f.t,q)});
  const req=(auth,path,method='GET',q)=>runtime.handle(new Request(origin+path,{method,headers:q?{'content-type':'application/json'}:{},body:q?JSON.stringify(q):undefined}),path,auth);
  const list=f=>store.learnerLessonImage(f.b,f.t,{op:'list',section:1,lesson});
  const catalog=()=>admin('adminLessonImage',{op:'list'});
  const id=randomUUID(),bytes=largePNG(),q={id,contentId:v.id,version:v.version,expected:v.revision,filename:'diagram.png',alt:'Cell range <A1:B2>',caption:'Review "the range"',data:bytes.toString('base64')};
  const upload=(d=q,auth=aa)=>req(auth,'/admin/content/images/upload','POST',d);
  const delivery='/learner/content/images/file/'+id,preview='/admin/content/images/file/'+id;
  assert.equal((await upload(q,{...aa,adminContextValid:false})).status,403);
  assert.equal((await upload({...q,filename:'diagram.svg'})).status,400);
  assert.equal((await upload({...q,data:Buffer.from('<svg/>').toString('base64')})).status,400);
  assert.equal((await catalog()).records.length,0);
  const attached=await upload();assert.equal(attached.status,200);const saved=(await attached.json()).value;
  assert.equal(saved.image.sha256,sha(bytes));assert.equal(saved.revision,v.revision+1);assert.ok(large>0);
  assert.notEqual((await upload({...q,id:randomUUID()})).status,200);
  assert.equal((await catalog()).records.length,1);assert.deepEqual(await list(A),[]);assert.equal(await list(B),null);
  assert.equal((await req(la(A),delivery)).status,403);
  const pre=await req(aa,preview);assert.equal(pre.status,200);assert.equal(sha(Buffer.from(await pre.arrayBuffer())),sha(bytes));
  assert.equal((await req({...aa,adminContextValid:false},preview)).status,403);
  assert.equal((await store.adminAction(A.b,A.t,'adminLessonImage',{op:'list'})).allowed,false);
  v=(await snapshot()).find(x=>x.id===v.id);
  const transition=(op,expectedCurrent)=>admin('contentTransition',{op,id:v.id,version:v.version,expected:v.revision,expectedCurrent});
  v=await transition('publish',0);
  const published=await list(A);assert.equal(published.length,1);assert.equal(published[0].id,id);assert.deepEqual(await list(C),[]);
  const image=await req(la(A),delivery);assert.equal(image.status,200);assert.equal(image.headers.get('content-type'),'image/png');assert.match(image.headers.get('cache-control'),/no-store/);assert.equal(sha(Buffer.from(await image.arrayBuffer())),sha(bytes));
  assert.equal((await req(la(B),delivery)).status,403);assert.equal((await req(la(C),delivery)).status,403);assert.equal((await req({...la(A),readAllowed:false},delivery)).status,403);
  const records=await store.learnerContent(A.b,A.t,1,lesson),access=await store.learnerPackage(A.b,A.t);
  const rendered=projectContentAsset('/excel/section-1/'+lesson,{body:'<html><head></head><body><main></main></body></html>'},records,access,{images:published});
  assert.match(rendered.body,new RegExp('/learner/content/images/file/'+id));assert.match(rendered.body,/Cell range &lt;A1:B2&gt;/);assert.doesNotMatch(rendered.body,/data:image/);
  assert.notEqual((await upload({...q,id:randomUUID(),expected:v.revision})).status,200);
  v=await transition('archive',1);assert.equal((await req(la(A),delivery)).status,403);
  v=await transition('restore',0);assert.equal((await req(la(A),delivery)).status,200);
  const draft=await admin('contentSave',{...base,op:'revise',id:v.id,version:v.version,expected:v.revision});
  const id2=randomUUID(),second={...q,id:id2,version:draft.version,expected:draft.revision,data:png.toString('base64')};
  const secondUpload=await upload(second);assert.equal(secondUpload.status,200);
  const secondSaved=(await secondUpload.json()).value;
  const removed=await req(aa,'/admin/content/images/retire','POST',{id:id2,contentId:v.id,version:draft.version,expected:secondSaved.revision});
  assert.equal(removed.status,200);assert.equal((await removed.json()).value.image.retired,true);
  assert.equal((await catalog()).records.length,2);
  const draft2=(await snapshot()).find(x=>x.id===v.id&&x.version===draft.version);
  await admin('contentTransition',{op:'publish',id:draft2.id,version:draft2.version,expected:draft2.revision,expectedCurrent:v.version});
  assert.deepEqual(await list(A),[]);assert.equal((await req(la(A),delivery)).status,403);
  assert.equal((await req(la(A),'/learner/content/images/file/'+id2)).status,403);
  assert.equal((await req(aa,'/admin/content/images/file/'+id2)).status,200);
  // Restore version 1 and then remove access: bytes stay retained but cannot be delivered.
  const old=(await snapshot()).find(x=>x.id===v.id&&x.version===1);
  await admin('contentTransition',{op:'restore',id:old.id,version:1,expected:old.revision,expectedCurrent:2});
  assert.equal((await req(la(A),delivery)).status,200);
  const ar=(await members()).members.find(x=>x.id===a.id);
  await admin('preauthManage',{op:'disable',id:a.id,revision:ar.revision,state:'suspended'});
  assert.equal((await req(la(A),delivery)).status,403);
  for(const role of ['anon','authenticated','cp_excel_admin','cp_excel_delivery','cp_excel_admission'])await assert.rejects(()=>db.transaction(async tx=>{await tx.exec('set local role '+role);await tx.query('select * from cp_excel_private.lesson_images');}),e=>e.code==='42501');
  const preserved=await snapshot(),retained=(await db.query('select id,sha256,retired from cp_excel_private.lesson_images order by id')).rows;
  await db.exec(packet.rollback);
  assert.deepEqual(await snapshot(),preserved);assert.deepEqual((await db.query('select id,sha256,retired from cp_excel_private.lesson_images order by id')).rows,retained);
  await assert.rejects(()=>catalog());
  assert.equal((await admin('adminSubmission',{op:'list'})).records.length,0);
  assert.equal((await db.query('select count(*)::int n from public.incumbent_witness')).rows[0].n,1);
 }finally{await db.close();}
});
test('large image request ceiling is restricted to the enabled exact upload path',async()=>{
 const bytes=Buffer.alloc(10000,65);
 async function send({path='/admin/content/images/upload',images=true,context='a'.repeat(64),type='application/json'}={}){
  const req=Readable.from([bytes]);req.method='POST';req.url=path;
  req.rawHeaders=['Host',new URL(origin).host,'Origin',origin,'Content-Type',type,'Content-Length',String(bytes.length),'X-CP-Admin-Context',context];
  let status=0;const res={set statusCode(v){status=v},setHeader(){},end(){}};
  await createOriginBoundNodeHandler({origin,images,gateway:async r=>new Response(String((await r.arrayBuffer()).byteLength))})(req,res);
  return status;
 }
 assert.equal(await send(),200);assert.equal(await send({images:false}),413);assert.equal(await send({path:'/admin/content/save'}),413);assert.equal(await send({context:'bad'}),413);assert.equal(await send({type:'application/octet-stream'}),413);
});
