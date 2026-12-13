// Offline assessment of the unchanged EA-5R2C2 query. Never connects or applies SQL.
// Agreement proves only consistency of supplied metadata, not origin/completeness.
import {constants} from 'node:fs';
import {open} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

export const CATALOG_SOURCE_SHA256='0620b5e86a11d06ed2f52d040e81fa55deee622e4df401a5780936315f8e5fb6';
export const CATALOG_LIMITS=Object.freeze({bytes:16*1024*1024,rows:25000,stringBytes:65536,depth:16,nodes:400000});
const scopeText='PUBLIC ACLs, existing role-name collisions, database privileges, extensions and recorded cross-schema dependencies';
const kinds=Object.freeze(['scope','database_public','schema_public','relation_public','column_public',
  'routine_public','core_routine_public','default_acl','extension','foreign_key_cross_schema',
  'trigger_cross_schema','routine_relation_dependency','routine_routine_dependency',
  'foreign_server_public','large_object_public','proposed_role_collision']);
const privileges=['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER','MAINTAIN','USAGE','CREATE','CONNECT','TEMPORARY','EXECUTE'];
const reasonsAlways=['CATALOG_PROVENANCE_NOT_ESTABLISHED','CAPTURE_COMPLETENESS_NOT_ATTESTED',
  'CONNECTION_NOT_VERIFIED','GATEWAY_AUTHORIZATION_NOT_VERIFIED','HOSTING_NOT_ACCEPTED',
  'RECORDED_DEPENDENCIES_NOT_A_COMPLETE_CALL_GRAPH'];
class Refusal extends Error { constructor(code){super('Catalog input refused');this.code=code;} }
const refuse=code=>{throw new Refusal(code);};
const bool=value=>typeof value==='boolean';
const oneOf=values=>value=>values.includes(value);
const count=value=>Number.isSafeInteger(value)&&value>=0&&value<=1000000;
const positive=value=>count(value)&&value>0;
const text=value=>typeof value==='string'&&value.length>0&&value.isWellFormed()&&!value.includes('\0')&&Buffer.byteLength(value)<=CATALOG_LIMITS.stringBytes;
const nullable=check=>value=>value===null||check(value);
const md5=value=>typeof value==='string'&&/^[a-f0-9]{32}$/.test(value);
function record(value,fields){
  if(!value||typeof value!=='object'||Array.isArray(value)||![Object.prototype,null].includes(Object.getPrototypeOf(value)))return false;
  const keys=Reflect.ownKeys(value);
  return keys.length===Object.keys(fields).length&&keys.every(key=>typeof key==='string'&&Object.hasOwn(fields,key)
    &&Object.hasOwn(Object.getOwnPropertyDescriptor(value,key),'value')&&fields[key](value[key]));
}
const routineFields={schema_public_usage:bool,definer:bool,kind:oneOf(['f','p','a','w']),volatility:oneOf(['i','s','v']),
  language:text,extension:nullable(text),owner:text,grantable:bool,explicit_acl:bool,body_md5:md5,config_md5:nullable(md5)};
const dependency=oneOf(['n','a','i','P','S','e','x']);
const fields={
  scope:{status:oneOf(['HOLD_REVIEW_ONLY','HOLD_INVALID_CONTEXT']),connection_verified:v=>v===false,
    gateway_verified:v=>v===false,authorization_verified:v=>v===false,scope:v=>v===scopeText},
  database_public:{privilege:oneOf(['CONNECT','CREATE','TEMPORARY']),grantable:bool,explicit_acl:bool},
  schema_public:{privilege:oneOf(['USAGE','CREATE']),grantable:bool,explicit_acl:bool,owner:text},
  relation_public:{kind:oneOf(['r','p','v','m','f','S']),privilege:oneOf(privileges),grantable:bool,
    schema_public_usage:bool,rls:bool,force_rls:bool,owner:text,explicit_acl:bool},
  column_public:{privilege:oneOf(['SELECT','INSERT','UPDATE','REFERENCES']),grantable:bool,schema_public_usage:bool,rls:bool},
  routine_public:routineFields,
  core_routine_public:{kind:routineFields.kind,volatility:routineFields.volatility,language:text,
    schema_public_usage:bool,count:positive,fingerprint:md5},
  default_acl:{fingerprint:md5,public_privileges:v=>Array.isArray(v)&&v.length<=1024&&v.every(oneOf(privileges))},
  extension:{schema:nullable(text),version:text,owner:text},
  foreign_key_cross_schema:{target:text,on_update:oneOf(['a','r','c','n','d']),on_delete:oneOf(['a','r','c','n','d'])},
  trigger_cross_schema:{routine:text,enabled:oneOf(['O','D','R','A']),internal:bool,definer:bool},
  routine_relation_dependency:{target:text,dependency_type:dependency,column_number:v=>count(v)&&v<=32767},
  routine_routine_dependency:{target:text,dependency_type:dependency},
  foreign_server_public:{privilege:v=>v==='USAGE',grantable:bool},
  large_object_public:{privilege:oneOf(['SELECT','UPDATE']),count:positive},
  proposed_role_collision:{login:bool,inherit:bool,superuser:bool,bypass_rls:bool,membership_count:count},
};
function canonical(value){
  if(Array.isArray(value))return `[${value.map(canonical).join(',')}]`;
  if(value&&typeof value==='object')return `{${Object.keys(value).sort().map(key=>`${JSON.stringify(key)}:${canonical(value[key])}`).join(',')}}`;
  return JSON.stringify(value);
}
function validateCapture(rows){
  if(!Array.isArray(rows)||!rows.length)refuse('INVALID_CAPTURE_SHAPE');
  if(rows.length>CATALOG_LIMITS.rows)refuse('CAPTURE_LIMIT_EXCEEDED');
  let bytes=0,scope=null;
  const serialized=[];
  for(const row of rows){
    if(!record(row,{kind:text,object:text,details:v=>v&&typeof v==='object'}))refuse('INVALID_CAPTURE_SHAPE');
    if(!kinds.includes(row.kind))refuse('UNKNOWN_CAPTURE_KIND');
    if(!record(row.details,fields[row.kind]))refuse('INVALID_CAPTURE_SHAPE');
    const d=row.details;
    if(row.kind==='scope'){
      if(scope||row.object!=='review')refuse('INVALID_CAPTURE_SHAPE');
      scope=d;
    }
    if(row.kind==='core_routine_public'&&!['pg_catalog','information_schema'].includes(row.object))refuse('INVALID_CAPTURE_SHAPE');
    if(row.kind==='large_object_public'&&row.object!=='aggregate')refuse('INVALID_CAPTURE_SHAPE');
    if(row.kind==='proposed_role_collision'&&!['cp_excel_owner','cp_excel_admission','cp_excel_delivery','cp_excel_admin'].includes(row.object))refuse('INVALID_CAPTURE_SHAPE');
    if(row.kind==='relation_public'&&!(d.kind==='S'?['USAGE','SELECT','UPDATE']:['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER','MAINTAIN']).includes(d.privilege))refuse('INVALID_CAPTURE_SHAPE');
    const encoded=canonical(row);
    bytes+=Buffer.byteLength(encoded);
    if(bytes>CATALOG_LIMITS.bytes)refuse('CAPTURE_LIMIT_EXCEEDED');
    serialized.push(encoded);
  }
  if(!scope)refuse('INVALID_CAPTURE_SHAPE');
  return {rows,serialized:serialized.sort(),contextValid:scope.status==='HOLD_REVIEW_ONLY'};
}
function aggregate(rows){
  const byKind=Object.fromEntries(kinds.map(kind=>[kind,0]));
  const leads={reachablePublicRoutines:0,latentPublicRoutines:0,reachablePublicDefiners:0,latentPublicDefiners:0,
    reachablePublicSchemaRoutines:0,reachablePublicSchemaDefiners:0,reachableExtensionRoutines:0,
    corePublicRoutines:0,reachableRelationGrantRows:0,latentRelationGrantRows:0,publicSequenceGrantRows:0,
    reachableColumnGrantRows:0,latentColumnGrantRows:0,publicDefaultAclRows:0,
    databaseConnectGrantRows:0,databaseTemporaryGrantRows:0,databaseCreateGrantRows:0};
  for(const {kind,object,details:d} of rows){
    byKind[kind]++;
    if(kind==='routine_public'){
      leads[d.schema_public_usage?'reachablePublicRoutines':'latentPublicRoutines']++;
      if(d.definer)leads[d.schema_public_usage?'reachablePublicDefiners':'latentPublicDefiners']++;
      if(d.schema_public_usage&&object.startsWith('public.')){
        leads.reachablePublicSchemaRoutines++;
        if(d.definer)leads.reachablePublicSchemaDefiners++;
      }
      if(d.schema_public_usage&&d.extension!==null)leads.reachableExtensionRoutines++;
    }
    if(kind==='core_routine_public')leads.corePublicRoutines+=d.count;
    if(kind==='relation_public'){
      leads[d.schema_public_usage?'reachableRelationGrantRows':'latentRelationGrantRows']++;
      if(d.kind==='S')leads.publicSequenceGrantRows++;
    }
    if(kind==='column_public')leads[d.schema_public_usage?'reachableColumnGrantRows':'latentColumnGrantRows']++;
    if(kind==='default_acl'&&d.public_privileges.length)leads.publicDefaultAclRows++;
    if(kind==='database_public')leads[{CONNECT:'databaseConnectGrantRows',TEMPORARY:'databaseTemporaryGrantRows',CREATE:'databaseCreateGrantRows'}[d.privilege]]++;
  }
  return {counts:Object.freeze({rows:rows.length,byKind:Object.freeze(byKind)}),leads:Object.freeze(leads)};
}
function result({validCaptureShape=false,declaredSourceHashMatches=false,capturesAgree=false,evidenceInternallyConsistent=false,
  counts=null,leads=null,reasons=[]}={}){
  return Object.freeze({status:'HOLD',validCaptureShape,declaredSourceHashMatches,capturesAgree,evidenceInternallyConsistent,
    counts,leads,reasons:Object.freeze([...new Set([...reasons,...reasonsAlways])]),
    provenanceVerified:false,captureCompletenessVerified:false,connectionVerified:false,gatewayVerified:false,
    authorizationVerified:false,hostingAccepted:false,productionQualified:false,executionAllowed:false,
    installationAllowed:false,deploymentAllowed:false,activationAllowed:false,enrollmentAllowed:false});
}
export function assessCatalogCaptures(firstRows,secondRows,options){
  const reasons=[];
  let first,second,declaredSourceHashMatches=false;
  try{
    if(!record(options,{sourceSha256:v=>typeof v==='string'}))refuse('INVALID_OPTIONS');
    declaredSourceHashMatches=options.sourceSha256===CATALOG_SOURCE_SHA256;
    if(!declaredSourceHashMatches)reasons.push('SOURCE_HASH_MISMATCH');
    first=validateCapture(firstRows);second=validateCapture(secondRows);
  }catch(error){
    return result({declaredSourceHashMatches,reasons:[...reasons,error instanceof Refusal?error.code:'INVALID_CAPTURE_SHAPE']});
  }
  const capturesAgree=first.serialized.length===second.serialized.length&&first.serialized.every((row,i)=>row===second.serialized[i]);
  if(!capturesAgree)reasons.push('CAPTURE_DRIFT');
  if(!first.contextValid||!second.contextValid)reasons.push('INVALID_SCOPE_CONTEXT');
  const evidenceInternallyConsistent=declaredSourceHashMatches&&capturesAgree&&first.contextValid&&second.contextValid;
  const totals=evidenceInternallyConsistent?aggregate(first.rows):{counts:null,leads:null};
  if(totals.leads){
    const l=totals.leads,k=totals.counts.byKind;
    for(const [present,code] of [
      [l.reachablePublicRoutines,'REACHABLE_PUBLIC_ROUTINES_REQUIRE_REVIEW'],
      [l.reachablePublicDefiners,'REACHABLE_PUBLIC_DEFINERS_REQUIRE_REVIEW'],
      [l.latentPublicRoutines,'LATENT_PUBLIC_ROUTINE_GRANTS_REQUIRE_REVIEW'],
      [l.corePublicRoutines,'CORE_ROUTINES_REQUIRE_REVIEW'],
      [k.extension,'EXTENSIONS_REQUIRE_REVIEW'],
      [k.schema_public,'PUBLIC_SCHEMA_GRANTS_REQUIRE_REVIEW'],
      [k.relation_public+k.column_public,'PUBLIC_RELATION_OR_COLUMN_GRANTS_REQUIRE_REVIEW'],
      [l.publicSequenceGrantRows,'PUBLIC_SEQUENCE_GRANTS_REQUIRE_REVIEW'],
      [l.publicDefaultAclRows,'DEFAULT_PUBLIC_GRANTS_REQUIRE_REVIEW'],
      [l.databaseConnectGrantRows,'DATABASE_PUBLIC_CONNECT_REQUIRES_REVIEW'],
      [l.databaseTemporaryGrantRows,'DATABASE_PUBLIC_TEMPORARY_REQUIRES_REVIEW'],
      [l.databaseCreateGrantRows,'DATABASE_PUBLIC_CREATE_REQUIRES_REVIEW'],
      [k.foreign_server_public,'PUBLIC_FOREIGN_SERVER_GRANTS_REQUIRE_REVIEW'],
      [k.large_object_public,'PUBLIC_LARGE_OBJECT_GRANTS_REQUIRE_REVIEW'],
      [k.proposed_role_collision,'PROPOSED_ROLE_COLLISION_REQUIRES_REVIEW'],
    ])if(present)reasons.push(code);
  }
  return result({validCaptureShape:true,declaredSourceHashMatches,capturesAgree,evidenceInternallyConsistent,...totals,reasons});
}

// Small bounded JSON reader: duplicate keys and unsafe integers must not silently
// normalize into apparently equal metadata. No input text is used in errors.
function parseCapture(bytes){
  if(bytes.length>CATALOG_LIMITS.bytes)refuse('INPUT_LIMIT_EXCEEDED');
  let source;
  try{source=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes);}catch{refuse('INVALID_JSON_INPUT');}
  let at=0,nodes=0;
  const space=()=>{while(/[\x20\t\r\n]/.test(source[at]??'!'))at++;};
  function string(){
    const begin=at++;let escaped=false;
    while(at<source.length){
      const ch=source[at++];
      if(ch==='"'&&!escaped){
        let value;try{value=JSON.parse(source.slice(begin,at));}catch{refuse('INVALID_JSON_INPUT');}
        if(!value.isWellFormed()||value.includes('\0')||Buffer.byteLength(value)>CATALOG_LIMITS.stringBytes)refuse('INVALID_JSON_INPUT');
        return value;
      }
      if(ch==='\\'&&!escaped)escaped=true;else escaped=false;
    }
    refuse('INVALID_JSON_INPUT');
  }
  function value(depth){
    if(depth>CATALOG_LIMITS.depth||++nodes>CATALOG_LIMITS.nodes)refuse('INPUT_LIMIT_EXCEEDED');
    space();const ch=source[at];
    if(ch==='"')return string();
    if(ch==='{'||ch==='['){
      at++;space();const object=ch==='{',end=object?'}':']',out=object?Object.create(null):[],keys=new Set();
      if(source[at]===end){at++;return out;}
      while(at<source.length){
        if(object){
          if(source[at]!=='"')refuse('INVALID_JSON_INPUT');
          const key=string();if(keys.has(key))refuse('INVALID_JSON_INPUT');keys.add(key);
          space();if(source[at++]!==':')refuse('INVALID_JSON_INPUT');out[key]=value(depth+1);
        }else out.push(value(depth+1));
        space();const separator=source[at++];if(separator===end)return out;
        if(separator!==',')refuse('INVALID_JSON_INPUT');space();
      }
      refuse('INVALID_JSON_INPUT');
    }
    for(const [literal,parsed] of [['true',true],['false',false],['null',null]]){
      if(source.startsWith(literal,at)){at+=literal.length;return parsed;}
    }
    const number=/-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?/y;number.lastIndex=at;
    const token=number.exec(source);if(!token)refuse('INVALID_JSON_INPUT');at=number.lastIndex;
    const parsed=Number(token[0]);
    if(!/^-?(?:0|[1-9][0-9]*)$/.test(token[0])||token[0]==='-0'||!Number.isSafeInteger(parsed))refuse('INVALID_JSON_INPUT');
    return parsed;
  }
  const parsed=value(0);space();if(at!==source.length)refuse('INVALID_JSON_INPUT');return parsed;
}
async function readCapture(path){
  let handle;
  try{
    handle=await open(path,constants.O_RDONLY|(constants.O_NOFOLLOW??0)|(constants.O_NONBLOCK??0));
    const before=await handle.stat({bigint:true});
    if(!before.isFile())refuse('INPUT_UNREADABLE');
    if(before.size>BigInt(CATALOG_LIMITS.bytes))refuse('INPUT_LIMIT_EXCEEDED');
    const chunks=[];let length=0;
    for(;;){
      const chunk=Buffer.alloc(Math.min(65536,CATALOG_LIMITS.bytes+1-length));
      const {bytesRead}=await handle.read(chunk,0,chunk.length,null);
      if(!bytesRead)break;
      length+=bytesRead;if(length>CATALOG_LIMITS.bytes)refuse('INPUT_LIMIT_EXCEEDED');chunks.push(chunk.subarray(0,bytesRead));
    }
    const after=await handle.stat({bigint:true});
    if(before.size!==after.size||before.mtimeNs!==after.mtimeNs||before.ctimeNs!==after.ctimeNs||BigInt(length)!==before.size)refuse('INPUT_CHANGED_DURING_READ');
    return parseCapture(Buffer.concat(chunks,length));
  }catch(error){if(error instanceof Refusal)throw error;refuse('INPUT_UNREADABLE');}
  finally{if(handle)await handle.close().catch(()=>{});}
}
async function main(args){
  let report;
  try{
    const options=Object.create(null);
    if(args.length!==6)refuse('INVALID_ARGUMENTS');
    for(let i=0;i<args.length;i+=2){
      if(!['--first','--second','--source-sha256'].includes(args[i])||Object.hasOwn(options,args[i])||!args[i+1])refuse('INVALID_ARGUMENTS');
      options[args[i]]=args[i+1];
    }
    const [first,second]=await Promise.all([readCapture(options['--first']),readCapture(options['--second'])]);
    report=assessCatalogCaptures(first,second,{sourceSha256:options['--source-sha256']});
  }catch(error){report=result({reasons:[error instanceof Refusal?error.code:'INPUT_UNREADABLE']});}
  process.stdout.write(`${JSON.stringify(report,null,2)}\n`);
  process.exitCode=report.evidenceInternallyConsistent?2:1;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await main(process.argv.slice(2));
