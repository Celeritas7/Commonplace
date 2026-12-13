// Fictional, disposable evidence only. No connected account or real records.
import { exampleBundle } from "../../content/examples.mjs";
import { progressIdentity } from "../../content/contracts.mjs";
import { ownedKey } from "../../offline/database.mjs";
import { appendCalculation } from "../../../Office_work/Excel_study/calculation-history.mjs";
export const scope={kind:"central",namespace:"lr-fixture",owner_id:"10000000-0000-4000-8000-000000000002"};
export const other={...scope,owner_id:"10000000-0000-4000-8000-000000000003"};
export const id=n=>"30000000-0000-4000-8000-"+String(n).padStart(12,"0");
export const material={id:"20000000-0000-4000-8000-000000000001",version:1};
const submittedAt="2026-11-26T12:00:00.000Z";
export function attempt(n,values=["12","8","5"]){
  return appendCalculation([],values," =sum( B2:B4 ) ",{id:id(n),submittedAt})[0];
}
export const state=attempts=>({version:1,completed:true,responses:[],
  worksheet:{values:["12","8","5"],formula:"=SUM(B2:B4)",applied:true,attempts}});
export async function fixture(owner=scope,options={}){
  const bundle=exampleBundle("trade");
  const assignment={schema_version:1,kind:"assignment",id:"material."+material.id,
    version:1,section_id:"office.excel",lesson_ref:{id:bundle.lesson.id,version:bundle.lesson.version},status:"assigned"};
  const activityId=bundle.lesson.activities.find(a=>a.type==="sum-column").id;
  const originalProgressIdentity=await progressIdentity(assignment,bundle,activityId);
  const sourceKey=ownedKey(owner.owner_id,"office.excel","progress",originalProgressIdentity);
  const a=attempt(1),b=attempt(2);
  const data={owner:owner.owner_id,identity:{section:"office.excel",kind:"progress",id:originalProgressIdentity},
    material:material.id,local_version:1,base_revision:"0",dirty:true,
    value:state([a,b,{...attempt(99),evaluation_version:99}]),
    pending:{id:id(100),value:state([a,attempt(3)]),revision:"0",local_version:1},
    base_value:state([a]),conflicts:[{id:id(101),source:"tab",value:state([attempt(1,["13","8","5"])])}],
    history:[{value:state([attempt(4)]),conflicts:[
      {id:id(102),source:"cloud",value:state([attempt(5)])},
      {id:id(103),source:"backup",value:{version:99,unknown:"未検証・halaga ₱"}}]}],
    ...options.entry};
  const row={key:sourceKey,data};
  return {row,binding:{material,assignment,bundle,activityId,sourceKey},
    capture:{material,assignment,bundle,activityId,sourceKey,origin:"u8-study-row",
      locator:options.locator??"synthetic:study",raw:JSON.stringify(row)}};
}
