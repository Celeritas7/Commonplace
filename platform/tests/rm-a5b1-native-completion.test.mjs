// One complete PostgreSQL fixture run. SQL-only evidence deliberately makes no
// claim about signed Auth transport or independently committed lock waiters.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runNativeCompletionSqlQualification} from '../acceptance/rm-a5b1-native-server.mjs';

test('A5B1 explicit native completion preserves full evidence and refuses unsafe first calls and retries', {
 timeout:300_000,skip:process.env.RM_A5B1_SERVER_REQUIRED!=='1'?'Dedicated disposable qualification requires RM_A5B1_SERVER_REQUIRED=1':false,
},async t=>{
 const report=await runNativeCompletionSqlQualification({onGroup:name=>t.diagnostic('PASS '+name)});
 const {result}=report;
 assert.equal(result.phase,'RM-A5B1');assert.equal(result.scope,'disposable');assert.equal(result.mode,'sql-only');
 for(const field of ['productionQualified','projectionQualified','hostedExecutionAllowed','executionAuthorized',
  'pairAdoptionAllowed','receiptSynthesisAllowed','admissionEnabled','clientWired'])assert.equal(result[field],false,field);
 assert.equal(result.server.phase,'RM-A4D2C3C');assert.equal(result.server.productionQualified,false);
 assert.equal(result.completion.status,'passed');assert.equal(result.completion.groups,13);
 assert.deepEqual(result.completion.suggestionModes,['none','exact']);assert.equal(result.completion.automaticSuggestionInference,false);
 assert.equal(result.completion.clientWired,false);assert.equal(result.completion.productionQualified,false);
 assert.ok(result.completion.acceptedCalls>=16);assert.ok(result.completion.refusedCalls>=50);
 assert.match(result.concurrency,/not.run|SQL.only/i);
 assert.ok(report.groups>=result.completion.groups);assert.ok(report.sqlCalls>0&&report.rpcCalls>0);
 t.diagnostic(JSON.stringify({groups:report.groups,sqlCalls:report.sqlCalls,rpcCalls:report.rpcCalls,
  engine:report.engine,nativeGroups:result.completion.groups,acceptedCalls:result.completion.acceptedCalls,
  refusedCalls:result.completion.refusedCalls,productionQualified:false,clientWired:false}));
});
