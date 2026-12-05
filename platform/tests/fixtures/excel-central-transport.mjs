// Disposable protocol values; no credentials, deployed endpoint or live grants.
import {canonicalRecordJSON} from "../../learning-records/record-contracts.mjs";
import {finalizeCentralReadPage} from "../../learning-records/central-transport-contract.mjs";
export const transportTime="2026-12-05T10:00:00.000Z";
export function transportAuthorization(event,revision="a".repeat(64)){
  const r=event.record;return {version:1,namespace:r.scope.namespace,owner_id:r.scope.owner_id,
    material_id:r.target.material_id,revision:"lr4:sha256:"+revision};
}
export function transportReceipt(event,cursor="1"){
  const r=event.record;return {version:1,owner_id:r.scope.owner_id,namespace:r.scope.namespace,
    material_id:r.target.material_id,event_id:r.event_id.toLowerCase(),kind:r.kind,source_type:r.source_type,
    target:r.target,digest:event.digest,cursor,accepted_at:transportTime};
}
export function transportResult(event,{status="accepted",cursor="1",reason=null,existing=null}={}){
  return {event_id:event.record.event_id.toLowerCase(),request_digest:event.digest,status,
    receipt:["accepted","replay"].includes(status)?transportReceipt(event,cursor):null,existing,reason};
}
export function transportPage(events,{event=events[0],authorization=transportAuthorization(event),after="0",
    upper=String(BigInt(after)+BigInt(events.length)),complete=true,status="page"}={}){
  return finalizeCentralReadPage({version:1,owner_id:event.record.scope.owner_id,namespace:event.record.scope.namespace,
    material_id:event.record.target.material_id,status,authorization,after,upper,
    next:String(BigInt(after)+BigInt(events.length)),complete,rows:events.map((value,index)=>({
      canonical_record:canonicalRecordJSON(value.record),receipt:transportReceipt(value,String(BigInt(after)+BigInt(index+1)))})),bytes:0});
}
