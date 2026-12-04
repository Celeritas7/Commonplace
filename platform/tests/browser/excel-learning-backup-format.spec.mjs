import {test,expect} from "@playwright/test";

test("R4-1C1 Chromium recovery framing preserves exact UTF-8 and rejects missing/corrupt parts and scope changes",async({page})=>{
  await page.goto("/platform/package.json");
  const result=await page.evaluate(async()=>{
    const b=await import("/platform/learning-records/backup-format.mjs");
    const {personal,otherPersonal}=await import("/platform/tests/fixtures/excel-learning-typed.mjs");
    const coverage=Object.fromEntries(b.STREAMS.map(s=>[s,null]));
    coverage["source-text"]={after:0,through:1,upper:1,count:1};
    const raw="日".repeat(Math.floor(b.PART_BYTES/3)+5)+"・halaga ₱\r\n";
    const parts=new Map(),scopeGuard={signal:new AbortController().signal,assertActive:()=>true};
    const set=await b.buildBackupSet({scope:personal,exportSetId:"80000000-0000-4000-8000-000000000001",
      captureId:"80000000-0000-4000-8000-000000000002",createdAt:"2026-12-04T12:15:00.000Z",
      coverage,records:[{stream:"source-text",ordinal:1,key:"synthetic",text:raw}],
      writePart:(p,text)=>parts.set(p.index,text),...scopeGuard});
    const verify=options=>b.verifyBackupSet({manifestText:set.manifestText,expectedScope:personal,
      readPart:p=>parts.get(p.index),...scopeGuard,...options});
    let matches=false,stageCount=0;
    const complete=await verify({stageRecord:item=>{matches=item.text===raw;stageCount++;}});
    const missing=await verify({readPart:p=>p.index===1?undefined:parts.get(p.index)});
    const corrupt=await verify({readPart:p=>parts.get(p.index)+" "});
    const wrong=await verify({expectedScope:otherPersonal});
    const abort=new AbortController();
    const stale=await verify({signal:abort.signal,readPart:p=>{abort.abort();return parts.get(p.index);}});
    return {matches,stageCount,status:complete.status,completeHistory:complete.completeHistory,
      parts:parts.size,missing:missing.reason,corrupt:corrupt.reason,wrong:wrong.status,stale:stale.status};
  });
  expect(result.parts).toBe(3);
  expect(result.missing).toBe("missing-part");
  expect(result.matches).toBe(true);
  expect(result.stageCount).toBe(1);
  expect(result.status).toBe("integrity-verified");
  expect(result.completeHistory).toBe(false);
  expect(result.corrupt).toBe("part-integrity-mismatch");
  expect(result.wrong).toBe("incomplete");
  expect(result.stale).toBe("incomplete");
});
