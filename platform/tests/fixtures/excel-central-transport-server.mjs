// PGlite/HTTP boundary for the explicit loopback browser fixture. Auth responses
// are fictional; the real candidate handler and role-restricted SQL run intact.
import {createCentralTransportDatabase,APPEND_SQL,READ_SQL,users} from "../excel-central-transport-database-fixture.mjs";
import {createCentralTransportHandler} from "../../learning-records/central-transport-handler.mjs";
import {routeCentralAssignedCandidate,CENTRAL_TRANSPORT_FIXTURE} from "./excel-central-assigned-candidate.mjs";

export async function createCentralBrowserServer(namespace){
  const f=await createCentralTransportDatabase({namespace}),state={calls:[],loseAppendAck:false,beforeResponse:null,
    afterAppend:null,beforeMaterialResponse:null,authAvailable:true};
  const origin="https://learning.example.invalid";
  let queue=Promise.resolve();
  const serial=work=>{const next=queue.catch(()=>{}).then(work);queue=next;return next;};
  const actor=authorization=>{
    const id=authorization?.replace(/^Bearer synthetic-/,"");return Object.values(users).includes(id)?id:null;
  };
  const handler=createCentralTransportHandler({origin,namespace,clients:authorization=>{
    const owner=actor(authorization);
    return {user:{auth:{async getUser(){return {data:{user:owner&&state.authAvailable?{id:owner}:null}};}}},service:{
      async rpc(name,args){
        try{
          const result=await serial(()=>f.service(name==="cp_service_learning_append"?APPEND_SQL:READ_SQL,
            name==="cp_service_learning_append"?[args.authenticated_owner,args.expected_owner,args.namespace,args.target,JSON.stringify(args.entries)]:
              [args.authenticated_owner,args.expected_owner,args.namespace,args.target,JSON.stringify(args.expected_target),
                args.expected_authorization===null?null:JSON.stringify(args.expected_authorization),args.after_cursor,args.captured_upper,args.row_limit,args.byte_limit]));
          if(name==="cp_service_learning_append")await state.afterAppend?.(result.rows[0].data);
          return {data:result.rows[0].data};
        }catch(error){return {error:{code:error.code,message:error.message}};}
      }
    }};
  }});
  async function attach(page){
    await routeCentralAssignedCandidate(page,{transport:true});
    await page.route("**/platform/tests/fixtures/excel-central-transport-config.json",route=>route.fulfill({status:200,contentType:"application/json",
      body:JSON.stringify({scope:f.scope,material:f.material,target:f.target})}));
    await page.route("**/platform/tests/fixtures/excel-central-transport-rpc",async route=>{
      const {name,args}=route.request().postDataJSON(),owner=actor(route.request().headers().authorization);
      let result;
      try{
        if(name!=="cp_read_material"||!owner)throw Error("Unexpected fixture RPC");
        result={data:await serial(()=>f.scalar(owner,"select public.cp_read_material($1) data",[args.target]))};
      }catch(error){result={error:{code:error.code??"42501"}};}
      await state.beforeMaterialResponse?.({name,args,result,page});
      await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(result)});
    });
    await page.route("**/platform/tests/fixtures/excel-central-transport-gateway",async route=>{
      const body=route.request().postDataJSON();state.calls.push(structuredClone(body));
      // Map the explicit HTTP loopback fixture to the configured synthetic
      // HTTPS origin. Handler unit tests independently exercise the origin gate.
      const response=await handler(new Request("https://api.example.invalid/functions/v1/learning-records",{method:"POST",
        headers:{Origin:origin,Authorization:route.request().headers().authorization,"Content-Type":"application/json"},body:JSON.stringify(body)}));
      const text=await response.text();
      if(body.operation==="append"&&state.loseAppendAck){state.loseAppendAck=false;await route.abort("failed");return;}
      await state.beforeResponse?.({body,response,text,page});
      await route.fulfill({status:response.status,contentType:"application/json",body:text});
    });
  }
  return {...f,state,attach,url:CENTRAL_TRANSPORT_FIXTURE,
    async change(sql,params=[]){return serial(()=>f.as(users.admin,sql,params));},
    async close(){await queue.catch(()=>{});await f.db.close();}};
}
