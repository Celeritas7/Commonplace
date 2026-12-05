// R4-4 candidate coordinator. No background drain or public page activation.
// A host supplies fresh online owner/material authorization around every request.
import {validateScope,verifyCentralTarget,canonicalRecordJSON} from "./record-contracts.mjs";
import {CENTRAL_APPEND_ROWS,CENTRAL_READ_ROWS,CENTRAL_TRANSPORT_BYTES,centralTransportBytes,
  verifyCentralAuthorization,verifyCentralAppendRow,verifyCentralAppendResponse,
  verifyCentralReadResponse,boundCentralRead} from "./central-transport-contract.mjs";

const fail=(message,code="CENTRAL_TRANSPORT_UNCONFIRMED")=>{throw Object.assign(Error(message),{code});};
const same=(a,b)=>canonicalRecordJSON(a)===canonicalRecordJSON(b);
const pointer=row=>({event_id:row.event_id,digest:row.digest});
function exact(value,fields){
  if(!value||Object.getPrototypeOf(value)!==Object.prototype||Object.keys(value).length!==fields.length||
      fields.some(key=>!Object.hasOwn(value,key)))fail("Unexpected central transport response.");
}
async function boundedError(response){
  if(!(response instanceof Response))return null;
  const reader=response.body?.getReader();if(!reader)return null;
  let text="",size=0;const decoder=new TextDecoder();
  try{
    for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;
      if(size>4096){await reader.cancel();return null;}text+=decoder.decode(value,{stream:true});}
    text+=decoder.decode();return JSON.parse(text);
  }catch{return null;}finally{reader.releaseLock();}
}
export function createCentralTransportRequest(client){
  if(typeof client?.functions?.invoke!=="function")throw Error("An authenticated function client is required.");
  return async(body,{signal}={})=>{
    const response=await client.functions.invoke("learning-records",{body,signal});
    if(response.error){
      const detail=await boundedError(response.error.context);
      if(detail?.version===1&&detail.status==="error"&&["access_denied","authentication_required"].includes(detail.code))
        fail("Online learning access needs to be verified again.","CENTRAL_TRANSPORT_DENIED");
      fail("Sync was not confirmed. Saved attempts remain available to retry.");
    }
    if(centralTransportBytes(response.data)>CENTRAL_TRANSPORT_BYTES)fail("The central response exceeded its byte bound.");
    return response.data;
  };
}

export async function openCentralJournalTransport({scope:inputScope,target:inputTarget,journal,request,
    signal,assertActive,authorize}){
  const scope=validateScope(inputScope),target=await verifyCentralTarget(inputTarget);
  if(scope.kind!=="central"||typeof request!=="function"||typeof authorize!=="function"||
      typeof assertActive!=="function"||!signal||typeof signal.addEventListener!=="function")
    throw Error("An authorized central transport host is required.");
  let running=null,authorization=null;
  const check=()=>{
    if(signal.aborted||assertActive(scope)!==true)fail("Central sync account changed.","CENTRAL_TRANSPORT_INACTIVE");
  };
  const fresh=async()=>{check();await authorize();check();};
  const common={version:1,expected_owner:scope.owner_id,namespace:scope.namespace,material_id:target.material_id};
  const send=async body=>{
    await fresh();
    if(centralTransportBytes(body)>CENTRAL_TRANSPORT_BYTES)fail("Central request exceeds its byte bound.");
    const result=await request(body,{signal});check();
    if(centralTransportBytes(result)>CENTRAL_TRANSPORT_BYTES)fail("Central response exceeds its byte bound.");
    await fresh();return result;
  };
  async function appendBatch(rows){
    const intents=[],events=[];
    for(const summary of rows){
      const input=await journal.readCentralAppend(pointer(summary));check();
      if(!input||input.status!=="pending")continue;
      const intent=await verifyCentralAppendRow(scope,input);check();
      if(!same(intent.target,target))fail("Pending append changed its authorized target.");
      const event={record:JSON.parse(intent.canonical_record),digest:intent.digest};
      if(centralTransportBytes({...common,operation:"append",events:[...events,event]})>CENTRAL_TRANSPORT_BYTES)break;
      intents.push(intent);events.push(event);
    }
    if(!events.length)return {accepted:0,replayed:0,collisions:0,denied:0};
    let result;
    try{result=await send({...common,operation:"append",events});}
    catch(error){
      check();
      if(error.code==="CENTRAL_TRANSPORT_DENIED"){
        for(const intent of intents){
          await journal.settleCentralAppend(pointer(intent),{event_id:intent.event_id,request_digest:intent.digest,
            status:"rejected",receipt:null,existing:null,reason:"authorization_denied"});check();
        }
      }
      throw error;
    }
    exact(result,["version","owner_id","namespace","material_id","authorization","results"]);
    if(result.version!==1||result.owner_id!==scope.owner_id||result.namespace!==scope.namespace||
        result.material_id!==target.material_id||!Array.isArray(result.results)||result.results.length!==intents.length)
      fail("Central append acknowledgments were incomplete. Retry keeps the same saved events.");
    const auth=verifyCentralAuthorization(scope,result.authorization,{materialId:target.material_id});
    const validated=[],seen=new Set();
    for(const response of result.results){
      const index=intents.findIndex(row=>row.event_id===response?.event_id&&row.digest===response?.request_digest);
      if(index<0||seen.has(index))fail("Unexpected append acknowledgment. Saved events remain pending.");
      seen.add(index);validated.push({intent:intents[index],response:await verifyCentralAppendResponse(scope,{event:events[index],response})});check();
    }
    // Validate the whole response before settling any identity. A later local
    // attempt or draft edit cannot be acknowledged by this frozen request.
    const counts={accepted:0,replayed:0,collisions:0,denied:0};
    for(const item of validated){
      await journal.settleCentralAppend(pointer(item.intent),item.response);check();
      counts[{accepted:"accepted",replay:"replayed",collision:"collisions",rejected:"denied"}[item.response.status]]++;
    }
    authorization=auth;return counts;
  }
  async function download({pages,limit,maxBytes,report}){
    for(let i=0;i<pages;i++){
      check();
      const expected=authorization?await journal.readCentralCheckpoint({target,authorization}):null;check();
      const after=expected?.after??"0",upper=expected&&!expected.complete?expected.upper:null;
      const previousAuthorization=authorization;
      const page=await send({...common,operation:"read",target,authorization,after,upper,limit,max_bytes:maxBytes});
      try{await verifyCentralReadResponse(scope,{target,authorization,after,upper,page,limit,maxBytes});check();}
      catch(error){
        check();
        if(error.code!=="CENTRAL_AUTHORIZATION_CHANGED")throw error;
        authorization=error.authorization;report.authorizationChanges++;continue;
      }
      authorization=verifyCentralAuthorization(scope,page.authorization,{materialId:target.material_id});
      if(previousAuthorization===null){
        const existing=await journal.readCentralCheckpoint({target,authorization});check();
        if(existing){
          // The first response discovers the current non-secret authorization
          // context. A reopened tab resumes its durable checkpoint on the next
          // bounded request; it never rewinds that checkpoint to this first page.
          continue;
        }
      }
      const committed=await journal.commitCentralPage({target,authorization,expected,page,limit,maxBytes});check();
      report.downloaded+=page.rows.length;report.downloadComplete=committed.checkpoint.complete;
      report.cursor=committed.checkpoint.after;
      if(report.downloadComplete)break;
    }
  }
  async function run({appendBatches=4,readPages=4,discoveryPages=4,retryDenied=false,
      limit=CENTRAL_READ_ROWS,maxBytes=CENTRAL_TRANSPORT_BYTES}={}){
    for(const n of [appendBatches,readPages,discoveryPages])
      if(!Number.isInteger(n)||n<1||n>16)throw Error("Invalid bounded central sync work limit.");
    if(typeof retryDenied!=="boolean")throw Error("Invalid central retry choice.");
    boundCentralRead(limit,maxBytes);await fresh();
    const report={queued:0,accepted:0,replayed:0,collisions:0,denied:0,downloaded:0,
      discoveryComplete:false,uploadComplete:false,downloadComplete:false,authorizationChanges:0,cursor:null};
    for(let i=0;i<discoveryPages;i++){
      const result=await journal.enqueueCentralPage({target,limit,maxBytes});check();
      report.queued+=result.queued;report.discoveryComplete=result.complete;if(result.complete)break;
    }
    if(retryDenied){
      await fresh();
      // Durable round-robin continuation keeps a repeatedly denied prefix from
      // starving later attempts when this view or device is reopened.
      await journal.requeueCentralAppendsPage({target,limit:CENTRAL_APPEND_ROWS,maxBytes});check();
    }
    for(let i=0;i<appendBatches;i++){
      const page=await journal.readCentralAppends({target,status:"pending",limit:CENTRAL_APPEND_ROWS,maxBytes});check();
      if(!page.rows.length){report.uploadComplete=true;break;}
      const result=await appendBatch(page.rows);check();
      for(const name of ["accepted","replayed","collisions","denied"])report[name]+=result[name];
    }
    const pending=await journal.readCentralAppends({target,status:"pending",limit:1,maxBytes});check();
    report.uploadComplete=pending.rows.length===0;
    await download({pages:readPages,limit,maxBytes,report});check();
    const paused=await journal.readCentralAppends({target,status:"denied",limit:1,maxBytes});check();
    const collisions=await journal.readCentralAppends({target,status:"collision",limit:1,maxBytes});check();
    report.hasPaused=paused.rows.length>0;report.hasCollisions=collisions.rows.length>0;
    return Object.freeze(report);
  }
  return Object.freeze({
    sync(options){
      check();if(running)return running;
      running=run(options).finally(()=>{running=null;});return running;
    },
  });
}
