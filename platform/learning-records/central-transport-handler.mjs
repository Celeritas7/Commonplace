// R4-4 uninstalled server candidate. The browser never receives the service
// client or permission to invoke the service-only append/read SQL functions.
import {validateScope,verifyCentralTarget} from "./record-contracts.mjs";
import {CENTRAL_APPEND_ROWS,CENTRAL_TRANSPORT_BYTES,centralCursor,centralTransportBytes,
  centralTransportIdentity,verifyCentralTransportEvent,verifyCentralAuthorization,
  verifyCentralAppendResponse,finalizeCentralReadPage,verifyCentralReadResponse,
  boundCentralRead} from "./central-transport-contract.mjs";

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const fail=(code,message)=>{throw Object.assign(Error(message),{code});};
function fields(value,names){
  if(!value||Object.getPrototypeOf(value)!==Object.prototype||Object.keys(value).length!==names.length||
      names.some(name=>!Object.hasOwn(value,name)))fail("invalid_request","Invalid transport request.");
}
async function readBody(request){
  if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get("Content-Type")??""))
    fail("invalid_request","A JSON transport request is required.");
  const reader=request.body?.getReader();
  if(!reader)fail("invalid_request","A transport request is required.");
  const chunks=[];let size=0;
  try{
    for(;;){
      const {done,value}=await reader.read();if(done)break;
      size+=value.byteLength;
      if(size>CENTRAL_TRANSPORT_BYTES){await reader.cancel();fail("invalid_request","Transport request exceeds its byte bound.");}
      chunks.push(value);
    }
  }finally{reader.releaseLock();}
  const bytes=new Uint8Array(size);let offset=0;
  for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
  try{return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));}
  catch{fail("invalid_request","Invalid transport JSON.");}
}

export function createCentralTransportHandler({clients,origin,namespace}){
  if(typeof clients!=="function"||typeof origin!=="string"||!origin.startsWith("https://")||
      new URL(origin).origin!==origin||!/^[a-z0-9-]{1,80}$/.test(namespace??""))
    throw Error("Reviewed HTTPS origin, namespace and server-held clients are required.");
  return async request=>{
    const headers={"Access-Control-Allow-Origin":origin,Vary:"Origin","Cache-Control":"no-store",
      "Content-Type":"application/json","X-Content-Type-Options":"nosniff",
      "Content-Security-Policy":"default-src 'none'; sandbox"};
    const json=(status,value)=>new Response(JSON.stringify(value),{status,headers});
    const error=(status,code,message)=>json(status,{version:1,status:"error",code,message});
    if(request.headers.get("Origin")!==origin)return error(403,"origin_denied","Application origin is not authorized.");
    if(request.method==="OPTIONS")return new Response(null,{status:204,headers:{...headers,
      "Access-Control-Allow-Methods":"POST, OPTIONS",
      "Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info"}});
    if(request.method!=="POST")return error(405,"invalid_request","POST required.");
    try{
      const authorization=request.headers.get("Authorization");
      if(!authorization?.startsWith("Bearer ")||!authorization.slice(7).trim())
        return error(401,"authentication_required","Sign in online to sync learning history.");
      // getUser verifies the supplied credential with Auth. No decoded claim,
      // saved-owner marker, offline lease or request owner is an identity proof.
      const pair=clients(authorization),verified=await pair.user.auth.getUser();
      const actor=verified.data?.user?.id;
      if(verified.error||typeof actor!=="string"||!UUID.test(actor))
        return error(401,"authentication_required","Sign in online to sync learning history.");
      const body=await readBody(request);
      const common=["version","operation","expected_owner","namespace","material_id"];
      if(body?.operation==="append")fields(body,[...common,"events"]);
      else if(body?.operation==="read")fields(body,[...common,"target","authorization","after","upper","limit","max_bytes"]);
      else fail("invalid_request","Unsupported transport operation.");
      if(body.version!==1||body.namespace!==namespace||!UUID.test(body.material_id??""))
        fail("invalid_request","Transport namespace, material or version is invalid.");
      if(body.expected_owner!==actor)fail("access_denied","The signed-in account changed.");
      const scope=validateScope({kind:"central",namespace,owner_id:actor});
      const rpc=async(name,args)=>{
        const result=await pair.service.rpc(name,{authenticated_owner:actor,expected_owner:actor,
          namespace,target:body.material_id,...args});
        if(result.error){
          if(result.error.code==="42501")fail("access_denied","Current assigned learning access is unavailable.");
          if(result.error.code==="22023")fail("invalid_request","The transport request is not supported.");
          // An unknown error may follow a committed append. The client keeps
          // its original pending identity and retries instead of inventing a receipt.
          fail("unavailable","Sync was not confirmed. Keep the saved attempt and retry.");
        }
        return result.data;
      };
      if(body.operation==="append"){
        if(!Array.isArray(body.events)||body.events.length<1||body.events.length>CENTRAL_APPEND_ROWS)
          fail("invalid_request","Invalid append batch size.");
        const requests=[],entries=[],seen=new Set();
        for(const event of body.events){
          let pointer;
          try{pointer=centralTransportIdentity({event_id:event?.record?.event_id,digest:event?.digest});}
          catch{fail("invalid_request","Each append needs its frozen event identity and digest.");}
          const key=pointer.event_id+"/"+pointer.digest;
          if(seen.has(key))fail("invalid_request","Duplicate append batch identity.");
          seen.add(key);
          try{
            const prepared=await verifyCentralTransportEvent(scope,event),r=prepared.sealed.record;
            if(r.target.material_id!==body.material_id)throw Error("Wrong material.");
            requests.push({pointer,event:prepared.sealed});
            entries.push({...pointer,canonical_record:prepared.canonical_record,target:r.target,kind:r.kind,source_type:r.source_type});
          }catch{
            requests.push({pointer,rejected:{event_id:pointer.event_id,request_digest:pointer.digest,
              status:"rejected",receipt:null,existing:null,reason:"unsupported_event"}});
          }
        }
        // Even an entirely rejected batch rechecks current owner/material access
        // under the SQL mutation lock. Validation never creates browser authority.
        const result=await rpc("cp_service_learning_append",{entries});
        fields(result,["version","owner_id","namespace","material_id","authorization","results"]);
        if(result.version!==1||result.owner_id!==actor||result.namespace!==namespace||result.material_id!==body.material_id||
            !Array.isArray(result.results)||result.results.length!==entries.length)
          fail("unavailable","The append receipt was incomplete. Retry the same saved events.");
        verifyCentralAuthorization(scope,result.authorization,{materialId:body.material_id});
        const returned=new Map();
        for(const response of result.results){
          const key=response?.event_id+"/"+response?.request_digest;
          const original=requests.find(item=>item.event&&item.pointer.event_id+"/"+item.pointer.digest===key);
          if(!original||returned.has(key))fail("unavailable","Unexpected append receipt. Retry the same saved events.");
          returned.set(key,await verifyCentralAppendResponse(scope,{event:original.event,response}));
        }
        const response={...result,results:requests.map(item=>item.rejected??returned.get(item.pointer.event_id+"/"+item.pointer.digest))};
        if(response.results.some(item=>!item)||centralTransportBytes(response)>CENTRAL_TRANSPORT_BYTES)
          fail("unavailable","The append receipt was incomplete. Retry the same saved events.");
        return json(200,response);
      }
      let target;
      try{
        target=await verifyCentralTarget(body.target);
        if(target.material_id!==body.material_id)throw Error("Target mismatch.");
        boundCentralRead(body.limit,body.max_bytes);centralCursor(body.after);
        if(body.upper!==null)centralCursor(body.upper);
        if(body.authorization===null){if(body.after!=="0"||body.upper!==null)throw Error("Initial cursor required.");}
        else verifyCentralAuthorization(scope,body.authorization,{materialId:body.material_id});
        if(body.upper!==null&&BigInt(body.upper)<BigInt(body.after))throw Error("Invalid upper checkpoint.");
      }catch{fail("invalid_request","Invalid authorized read checkpoint or bounds.");}
      const result=await rpc("cp_service_learning_read",{expected_target:target,expected_authorization:body.authorization,
        after_cursor:body.after,captured_upper:body.upper,row_limit:body.limit,byte_limit:body.max_bytes});
      const page=finalizeCentralReadPage(result);
      try{
        await verifyCentralReadResponse(scope,{target,authorization:body.authorization,after:body.after,
          upper:body.upper,page,limit:body.limit,maxBytes:body.max_bytes});
      }catch(cause){
        if(cause.code==="CENTRAL_AUTHORIZATION_CHANGED")return json(200,cause.page);
        throw cause;
      }
      return json(200,page);
    }catch(cause){
      const code=["access_denied","invalid_request","unavailable"].includes(cause?.code)?cause.code:"unavailable";
      const status=code==="access_denied"?403:code==="invalid_request"?400:503;
      return error(status,code,code==="access_denied"?"Current assigned learning access is unavailable.":
        code==="invalid_request"?"The transport request is not supported.":"Sync was not confirmed. Keep saved attempts and retry.");
    }
  };
}
