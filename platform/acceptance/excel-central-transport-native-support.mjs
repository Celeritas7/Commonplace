// R4-4 native PostgreSQL rehearsal support. Own a new local cluster, or use
// only the fresh PostgreSQL service declared in the repository's CI job.
// No URL, host, credentials or existing application database can be supplied.
import assert from "node:assert/strict";
import {execFile,spawn} from "node:child_process";
import {promisify} from "node:util";
import {mkdtemp,rm,realpath} from "node:fs/promises";
import {createServer} from "node:net";
import {tmpdir} from "node:os";
import {join,isAbsolute} from "node:path";
import {randomUUID} from "node:crypto";
import pg from "pg";

const execute=promisify(execFile);
export const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const CI_PORT=54329;
const CI_PASSWORD="r4-fixture-only";
async function freeLoopbackPort(){
  const server=createServer();
  await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve);});
  const port=server.address().port;
  await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
  return port;
}

export async function openNativeTransportDatabase(argv=process.argv.slice(2)){
  const service=argv.includes("--postgres-service");
  assert.deepEqual([...argv].sort(),service?["--local-fixture","--postgres-service"]:["--local-fixture"],
    "Use --local-fixture; only the repository CI job may add --postgres-service.");
  assert.ok(!process.env.DATABASE_URL&&!process.env.SUPABASE_DB_URL,
    "Native R4-4 qualification refuses configured database URLs.");
  let directory,processHandle,base,administrator,createdDatabase=false,closed=false;
  const clients=new Set(),database="r4_transport_"+randomUUID().replaceAll("-","");
  let log="";
  const connect=async(name="observer",databaseName=database)=>{
    const client=new pg.Client({...base,database:databaseName,
      application_name:"r4-transport-"+name,connectionTimeoutMillis:3000});
    await client.connect();clients.add(client);
    client.on("error",()=>{}); // Every operation still reports its own failure.
    await client.query("set statement_timeout='15s';set lock_timeout='10s';");
    return client;
  };
  const disconnect=async client=>{
    if(!client)return;
    clients.delete(client);await client.end();
  };
  const close=async()=>{
    if(closed)return;closed=true;
    const failures=[];
    for(const client of [...clients]){
      if(client===administrator)continue;
      try{await disconnect(client);}catch(error){failures.push(error);}
    }
    if(administrator){
      if(createdDatabase){
        try{
          // This name was generated and created by this invocation, never input.
          await administrator.query('drop database "'+database+'" with (force)');
          await administrator.query("drop role if exists anon,authenticated,service_role");
        }catch(error){failures.push(error);}
      }
      try{await disconnect(administrator);}catch(error){failures.push(error);}
    }
    if(processHandle&&processHandle.exitCode===null&&processHandle.signalCode===null){
      processHandle.kill("SIGTERM");
      const until=Date.now()+10000;
      while(processHandle.exitCode===null&&processHandle.signalCode===null&&Date.now()<until)await pause(25);
      if(processHandle.exitCode===null&&processHandle.signalCode===null){
        processHandle.kill("SIGKILL");
        failures.push(Error("Owned PostgreSQL process did not stop within its cleanup bound."));
      }
    }
    if(directory){try{await rm(directory,{recursive:true,force:true});}catch(error){failures.push(error);}}
    if(failures.length)throw new AggregateError(failures,"Native R4-4 cleanup failed.");
  };
  try{
    if(service){
      assert.equal(process.env.GITHUB_ACTIONS,"true","PostgreSQL service mode is reserved for the disposable CI job.");
      assert.ok(!process.env.CP_R4_POSTGRES_BIN,"Select exactly one disposable PostgreSQL source.");
      base={host:"127.0.0.1",port:CI_PORT,user:"postgres",password:CI_PASSWORD,ssl:false};
    }else{
      const requested=process.env.CP_R4_POSTGRES_BIN;
      assert.ok(requested&&isAbsolute(requested),"Set CP_R4_POSTGRES_BIN to a local PostgreSQL 17 bin directory.");
      const bin=await realpath(requested);
      const version=await execute(join(bin,"postgres"),["--version"],{timeout:10000});
      assert.match(version.stdout,/PostgreSQL\) 17\./,"Native rehearsal requires PostgreSQL 17.");
      directory=await mkdtemp(join(tmpdir(),"commonplace-r4-native-"));
      const data=join(directory,"data"),port=await freeLoopbackPort();
      await execute(join(bin,"initdb"),["-D",data,"--username=postgres","--encoding=UTF8","--locale=C",
        "--auth-local=reject","--auth-host=trust"],{timeout:30000,maxBuffer:1024*1024});
      processHandle=spawn(join(bin,"postgres"),["-D",data,"-h","127.0.0.1","-k","","-p",String(port),
        "-c","max_connections=16","-c","fsync=off"],{stdio:["ignore","pipe","pipe"]});
      let launchError;
      processHandle.on("error",error=>{launchError=error;});
      for(const stream of [processHandle.stdout,processHandle.stderr])stream.on("data",chunk=>{log=(log+chunk).slice(-16000);});
      base={host:"127.0.0.1",port,user:"postgres",password:"",ssl:false};
      const until=Date.now()+15000;
      for(;;){
        if(launchError)throw launchError;
        if(processHandle.exitCode!==null)throw Error("Owned PostgreSQL exited: "+log);
        try{administrator=await connect("administrator","postgres");break;}
        catch(error){if(Date.now()>=until)throw Error("Owned PostgreSQL did not become ready: "+error.message+"\n"+log);await pause(50);}
      }
      assert.equal((await administrator.query("show data_directory")).rows[0].data_directory,data,
        "The loopback listener is not the cluster created by this invocation.");
    }
    if(!administrator)administrator=await connect("administrator","postgres");
    assert.equal((await administrator.query("select current_setting('server_version_num')::integer/10000 version")).rows[0].version,17);
    const databases=(await administrator.query("select datname from pg_database where not datistemplate order by datname")).rows.map(row=>row.datname);
    assert.deepEqual(databases,["postgres"],"The disposable service must contain no existing application databases.");
    const roles=(await administrator.query("select rolname from pg_roles where rolname in ('anon','authenticated','service_role')")).rows;
    assert.deepEqual(roles,[],"The disposable service must contain no pre-existing application roles.");
    await administrator.query('create database "'+database+'"');createdDatabase=true;
    const primary=await connect("primary");
    const db={query:(sql,params=[])=>primary.query(sql,params),exec:sql=>primary.query(sql)};
    return {db,primary,connect,disconnect,close,database,
      mode:service?"disposable-ci-postgresql-17":"owned-native-postgresql-17"};
  }catch(error){
    try{await close();}catch(cleanup){throw new AggregateError([error,cleanup],error.message);}
    throw error;
  }
}

export async function waitForBlocked(observer,waiter,blocker,label){
  const until=Date.now()+5000;
  while(Date.now()<until){
    const rows=(await observer.query("select pid,wait_event_type,wait_event,pg_blocking_pids(pid) blockers from pg_stat_activity where pid=$1",[waiter.processID])).rows;
    if(rows.length===1&&rows[0].wait_event_type==="Lock"&&rows[0].blockers.includes(blocker.processID))return rows[0];
    await pause(25);
  }
  assert.fail(label+" never reached the exact expected PostgreSQL blocker PID.");
}

export function observeOperation(promise){
  const operation={settled:false};
  operation.done=promise.then(value=>({ok:true,value}),error=>({ok:false,error})).then(result=>{
    operation.settled=true;operation.result=result;return result;
  });
  return operation;
}
