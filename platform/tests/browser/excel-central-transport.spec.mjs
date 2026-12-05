import {test,expect} from "@playwright/test";
import {createCentralBrowserServer} from "../fixtures/excel-central-transport-server.mjs";
import {users} from "../excel-central-transport-database-fixture.mjs";

const ready="Verified local transport candidate ready.";
const status=page=>page.locator("[data-central-sync-status]");
async function open(server,page,query=""){
  await server.attach(page);await page.goto(server.url+query);await expect(page.locator("#fixture-status")).toHaveText(ready);
}
async function submit(page){
  await page.getByLabel("Formula for B5",{exact:true}).fill("=SUM(B2:B4)");await page.evaluate(()=>transportFixture.flush());
  await page.getByRole("button",{name:"Apply formula",exact:true}).click();
  await expect(page.locator("[data-journal-save-status]")).toHaveText("Saved on this device; queued for history sync.");
}
async function sync(page,retry=false){
  await page.getByRole("button",{name:retry?"Retry paused attempts":"Sync saved history",exact:true}).click();
  await expect(status(page)).not.toHaveText("Syncing saved history…");
  await expect(page.getByRole("button",{name:"Sync saved history",exact:true})).toBeEnabled();
}
async function inventory(page){
  return page.evaluate(async()=>{
    const f=transportFixture,rows=[];let next=0,upper;
    for(;;){const page=await f.host.readPage({after:next,upper,limit:100,maxBytes:524288});rows.push(...page.rows);
      if(page.complete)break;next=page.next;upper=page.upper;}
    const statuses={};for(const status of ["pending","accepted","collision","denied"]){
      statuses[status]=[];let after=null;
      for(;;){const page=await f.journal.readCentralAppends({target:f.host.target,status,after,limit:64,maxBytes:524288});
        statuses[status].push(...page.rows);if(page.complete)break;after=page.next;}
    }
    return {rows:rows.map(r=>r.sealed),statuses,row:await f.row()};
  });
}

test("R4-4 actual assigned submission syncs forty legacy records plus new evidence across two devices without altering v1 pending or the live draft",async({page,browser})=>{
  test.setTimeout(60000);const server=await createCentralBrowserServer("r44-ui-devices"),other=await browser.newContext();
  try{
    await open(server,page,"?legacy=40");const pending=await page.evaluate(async()=>(await transportFixture.row()).pending);
    await submit(page);await sync(page);await expect(status(page)).toContainText("Uploaded 41 attempts");
    const first=await inventory(page);expect(first.rows).toHaveLength(41);expect(first.statuses.accepted).toHaveLength(41);
    expect(first.statuses.pending).toHaveLength(0);expect(first.row.pending).toEqual(pending);
    expect(first.row.value.worksheet.attempts).toHaveLength(40);
    const second=await other.newPage();await open(server,second);
    await second.getByLabel("B2, Used cameras",{exact:true}).fill("99");await second.evaluate(()=>transportFixture.flush());
    const draft=await second.evaluate(()=>transportFixture.row());await sync(second);
    await expect(status(second)).toContainText("downloaded 41 records");
    await expect(second.getByLabel("B2, Used cameras",{exact:true})).toHaveValue("99");
    const downloaded=await inventory(second);expect(downloaded.row).toEqual(draft);
    expect(downloaded.rows.map(e=>e.digest).sort()).toEqual(first.rows.map(e=>e.digest).sort());
    expect(downloaded.statuses.accepted).toHaveLength(41);
    expect(downloaded.statuses.accepted.every(r=>r.origin==="download")).toBe(true);
    await second.reload();await expect(second.locator("#fixture-status")).toHaveText(ready);await sync(second);
    expect((await inventory(second)).rows).toHaveLength(41);
    const reads=server.state.calls.filter(c=>c.operation==="read");
    expect(reads.at(-1).after).toBe("41");expect(reads.at(-1).upper).toBeNull();
  }finally{await other.close();await server.close();}
});

test("R4-4 an actual form's lost upload acknowledgment retries identical frozen evidence after reload",async({page})=>{
  const server=await createCentralBrowserServer("r44-ui-lost-ack");
  try{
    await open(server,page);await submit(page);const before=await inventory(page);
    server.state.loseAppendAck=true;await sync(page);await expect(status(page)).toContainText("Sync not completed.");
    expect((await inventory(page)).statuses.pending).toHaveLength(1);
    const accepted=await server.read();expect(accepted.rows).toHaveLength(1);const receipt=accepted.rows[0].receipt;
    await page.reload();await expect(page.locator("#fixture-status")).toHaveText(ready);
    await page.getByLabel("B2, Used cameras",{exact:true}).fill("88");await page.evaluate(()=>transportFixture.flush());
    await sync(page);await expect(status(page)).toContainText("confirmed 1 previous uploads");
    const after=await inventory(page);expect(after.rows).toEqual(before.rows);expect(after.statuses.accepted).toHaveLength(1);
    const calls=server.state.calls.filter(c=>c.operation==="append");expect(calls).toHaveLength(2);expect(calls[1].events).toEqual(calls[0].events);
    const localReceipt=await page.evaluate(async p=>(await transportFixture.journal.readCentralAppend(p)).response.receipt,
      {event_id:receipt.event_id,digest:receipt.digest});expect(localReceipt).toEqual(receipt);
    await expect(page.getByLabel("B2, Used cameras",{exact:true})).toHaveValue("88");
  }finally{await server.close();}
});

test("R4-4 per-event collision preserves both local variants while unrelated attempts continue",async({page})=>{
  const server=await createCentralBrowserServer("r44-ui-collision");
  try{
    const first=await server.makeEvent(9001),collision=await server.makeEvent(9001,{calculation:{accepted:true,result:27,error:null}});
    await server.append([first]);await open(server,page);
    await page.evaluate(async event=>transportFixture.journal.retainCentralAppend({event}),collision);
    await submit(page);await sync(page);await expect(status(page)).toContainText("Conflicting attempts are retained on this device");
    const data=await inventory(page);expect(data.statuses.collision).toHaveLength(1);expect(data.statuses.accepted).toHaveLength(2);
    expect(data.statuses.pending).toHaveLength(0);expect(data.rows).toHaveLength(3);
    const cloud=await server.read();expect(cloud.rows).toHaveLength(2);
    expect(cloud.rows.find(r=>r.receipt.event_id===first.record.event_id).receipt.digest).toBe(first.digest);
    expect(data.rows.filter(r=>r.record.event_id===first.record.event_id).map(r=>r.digest).sort()).toEqual([first.digest,collision.digest].sort());
  }finally{await server.close();}
});

test("R4-4 account change after a server commit never acknowledges or locks a newly selected owner",async({page})=>{
  const server=await createCentralBrowserServer("r44-ui-owner-race");
  try{
    await open(server,page);await submit(page);const original=(await inventory(page)).rows[0];
    server.state.beforeResponse=async({body})=>{
      if(body.operation!=="append")return;server.state.beforeResponse=null;
      await page.evaluate(owner=>{transportFixture.sample.state.userId=owner;transportFixture.accountStore.switchAccount(owner);},users.b);
    };
    await page.getByRole("button",{name:"Sync saved history",exact:true}).click();
    await expect(page.locator("#fixture-status")).toContainText("Account view closed.");
    await expect(page.locator("#central-editor")).toBeEmpty();await expect(page.locator("#central-sync")).toBeEmpty();
    expect(await page.evaluate(()=>transportFixture.accountStore.ticket().owner)).toBe(users.b);
    const raw=await page.evaluate(async pointer=>{
      const {journalDatabaseName}=await import("/platform/learning-records/companion-store.mjs");
      return new Promise((resolve,reject)=>{const request=indexedDB.open(journalDatabaseName(transportFixture.scope));
        request.onerror=()=>reject(request.error);request.onsuccess=()=>{const db=request.result,tx=db.transaction("centralAppends","readonly"),
          get=tx.objectStore("centralAppends").get([JSON.stringify(transportFixture.scope,Object.keys(transportFixture.scope).sort()),"append",pointer.event_id,pointer.digest]);
          get.onsuccess=()=>resolve(get.result);tx.oncomplete=()=>db.close();};});
    },{event_id:original.record.event_id,digest:original.digest});
    expect(raw.status).toBe("pending");expect((await server.read()).rows).toHaveLength(1);
  }finally{await server.close();}
});

test("R4-4 atomic download quota failure keeps the cursor and resumes every server record after reload",async({page})=>{
  const server=await createCentralBrowserServer("r44-ui-read-retry");
  try{
    for(let i=1;i<=3;i++)await server.append([await server.makeEvent(10000+i)]);
    await open(server,page);
    await page.evaluate(()=>{
      const add=IDBObjectStore.prototype.add;
      IDBObjectStore.prototype.add=function(...args){if(this.name==="variants"){
        IDBObjectStore.prototype.add=add;throw new DOMException("Synthetic quota failure","QuotaExceededError");}return add.apply(this,args);};
    });
    await sync(page);await expect(status(page)).toContainText("Sync not completed.");expect((await inventory(page)).rows).toHaveLength(0);
    const authorization=(await server.read()).authorization;
    expect(await page.evaluate(auth=>transportFixture.journal.readCentralCheckpoint({target:transportFixture.host.target,authorization:auth}),authorization)).toBeNull();
    await page.reload();await expect(page.locator("#fixture-status")).toHaveText(ready);await sync(page);
    expect((await inventory(page)).rows).toHaveLength(3);await expect(status(page)).toContainText("downloaded 3 records");
    expect((await page.evaluate(auth=>transportFixture.journal.readCentralCheckpoint({target:transportFixture.host.target,authorization:auth}),authorization)).after).toBe("3");
  }finally{await server.close();}
});

test("R4-4 sync preflight revocation clears the view and blocks known-denied saved access without changing pending evidence",async({page})=>{
  const server=await createCentralBrowserServer("r44-ui-revoke");
  try{
    await open(server,page);await submit(page);await page.evaluate(()=>transportFixture.prepareOffline());
    await server.change("select cp_set_section_grant($1,'office.excel','deny')",[users.a]);
    await page.getByRole("button",{name:"Sync saved history",exact:true}).click();
    await expect(page.locator("#fixture-status")).toContainText("Account view closed.");
    await expect.poll(()=>page.evaluate(()=>{try{return transportFixture.accountStore.ticket().owner;}catch{return null;}})).toBeNull();
    expect(server.state.calls).toHaveLength(0);
    expect(await page.evaluate(async()=>{
      try{await transportFixture.packs.resume(transportFixture.scope.owner_id);return "available";}catch{return "blocked";}
    })).toBe("blocked");
    await server.change("select cp_set_section_grant($1,'office.excel','allow')",[users.a]);
    await page.reload();await expect(page.locator("#fixture-status")).toHaveText(ready);await sync(page);
    expect((await inventory(page)).statuses.accepted).toHaveLength(1);
  }finally{await server.close();}
});

test("R4-4 a verified offline saved assignment keeps local history while refusing an online drain",async({page,context})=>{
  const server=await createCentralBrowserServer("r44-ui-offline");
  try{
    await open(server,page);await submit(page);await page.evaluate(()=>transportFixture.prepareOffline());
    await context.setOffline(true);await page.evaluate(()=>transportFixture.reopenOffline());
    await expect(page.locator("#fixture-status")).toHaveText("Verified saved assignment reopened offline.");
    await sync(page);await expect(status(page)).toContainText("Reconnect and verify this account online");
    expect(server.state.calls).toHaveLength(0);expect((await inventory(page)).statuses.pending).toHaveLength(1);
  }finally{await context.setOffline(false);await server.close();}
});

test("R4-4 closing the same owner's view during a sync preflight preserves the valid account and saved pack",async({page})=>{
  const server=await createCentralBrowserServer("r44-ui-close-race");
  try{
    await open(server,page);await submit(page);await page.evaluate(()=>transportFixture.prepareOffline());
    server.state.beforeMaterialResponse=async()=>{
      server.state.beforeMaterialResponse=null;await page.evaluate(()=>transportFixture.host.close());
    };
    await page.getByRole("button",{name:"Sync saved history",exact:true}).click();
    await expect(page.locator("#fixture-status")).toContainText("Account view closed.");
    expect(await page.evaluate(()=>transportFixture.accountStore.ticket().owner)).toBe(users.a);
    expect(await page.evaluate(async()=>{try{await transportFixture.packs.resume(transportFixture.scope.owner_id);return true;}catch{return false;}})).toBe(true);
    expect(server.state.calls).toHaveLength(0);
  }finally{await server.close();}
});

test("R4-4 bounded read resumes its captured upper and includes a late older submission on the next snapshot",async({page})=>{
  const server=await createCentralBrowserServer("r44-ui-upper");
  try{
    for(let i=1;i<=3;i++)await server.append([await server.makeEvent(11000+i)]);
    await open(server,page);
    const first=await page.evaluate(()=>transportFixture.host.sync({readPages:1,limit:1}));
    expect(first.cursor).toBe("1");expect(first.downloadComplete).toBe(false);
    await server.append([await server.makeEvent(11004,{submittedAt:"2025-01-01T00:00:00.000Z"})]);
    for(let cursor=2;cursor<=3;cursor++){
      const result=await page.evaluate(()=>transportFixture.host.sync({readPages:1,limit:1}));
      expect(result.cursor).toBe(String(cursor));expect(result.downloadComplete).toBe(cursor===3);
    }
    expect((await inventory(page)).rows).toHaveLength(3);
    const last=await page.evaluate(()=>transportFixture.host.sync({readPages:1,limit:1}));expect(last.cursor).toBe("4");
    expect(last.downloadComplete).toBe(true);expect((await inventory(page)).rows).toHaveLength(4);
    expect(server.state.calls.filter(c=>c.operation==="read").map(c=>[c.after,c.upper])).toEqual([["0",null],["1","3"],["2","3"],["3",null]]);
  }finally{await server.close();}
});

test("R4-4 explicit retry after verified sign-in retains denial evidence and the original append identity",async({page})=>{
  const server=await createCentralBrowserServer("r44-ui-denied");
  try{
    await open(server,page);await submit(page);const frozen=(await inventory(page)).rows[0];
    server.state.authAvailable=false;
    await page.getByRole("button",{name:"Sync saved history",exact:true}).click();
    await expect(page.locator("#fixture-status")).toContainText("Account view closed.");
    server.state.authAvailable=true;await page.reload();await expect(page.locator("#fixture-status")).toHaveText(ready);
    expect((await inventory(page)).statuses.denied).toHaveLength(1);
    await sync(page);await expect(status(page)).toContainText("Some attempts are paused");
    expect((await server.read()).rows).toHaveLength(0);
    await sync(page,true);await expect(status(page)).toContainText("Uploaded 1 attempts");
    const row=await page.evaluate(async pointer=>transportFixture.journal.readCentralAppend(pointer),
      {event_id:frozen.record.event_id,digest:frozen.digest});
    expect(row.status).toBe("accepted");expect(row.denials.map(d=>d.reason)).toEqual(["authorization_denied"]);
    expect((await server.read()).rows[0].receipt.digest).toBe(frozen.digest);
  }finally{await server.close();}
});
