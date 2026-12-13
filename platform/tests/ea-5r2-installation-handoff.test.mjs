import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {prepareInstallationHandoff,prepareHttpsInstallationHandoff} from '../acceptance/ea-5r2-installation-handoff.mjs';
import {PROJECT_REF} from '../acceptance/ea-5r2-runtime-transport.mjs';
const sha=value=>createHash('sha256').update(value).digest('hex');
const sourceCommit=execFileSync('git',['rev-parse','HEAD'],{cwd:fileURLToPath(new URL('../../',import.meta.url)),encoding:'utf8'}).trim();
const ca='-----BEGIN CERTIFICATE-----\nfixture-only-not-a-real-certificate\n-----END CERTIFICATE-----\n';
const fixture={
 mode:'review-only',sourceCommit,
 google:{mode:'review-only',projectRef:PROJECT_REF,origin:'https://dedicated-cp-review.vercel.app',
 clientId:'1234567890-exampleclient123.apps.googleusercontent.com',
 redirectUri:'https://dedicated-cp-review.vercel.app/auth/callback',
 administrator:{email:'fixture-owner@gmail.com',sub:'123456789012345678901'}},
 connection:{review:{projectRef:PROJECT_REF,host:'aws-0-fixture-1.pooler.supabase.com',port:6543,database:'postgres',caSha256:sha(ca)},ca}
};
test('EA-5R4 handoff binds clean checkout, private schema, package and configuration shape; nothing activates',async()=>{
 const {manifest,manifestSha256,schema,payload}=await prepareInstallationHandoff(fixture);
 assert.equal(manifest.status,'HOLD_INSTALLATION_HANDOFF_ONLY');
 assert.equal(manifest.sourceCommit,sourceCommit);
 assert.equal(manifest.privateSchemaSha256,sha(schema.sql));
 assert.equal(manifest.privatePayloadSha256,payload.metadata.expectedSha256);
 assert.equal(manifestSha256,sha(JSON.stringify(manifest)));
 assert.equal(manifest.trackedCheckoutMatched,true);
 assert.equal(manifest.configurationShapeVerified,true);
 for(const key of ['managedRoleAuthorityVerified','sharedSecurityClosureVerified','hostedRollbackVerified',
 'hostedPoolerTlsVerified','actualGoogleSettingsVerified','actualHostingVerified','hostedInstallationAuthorized','deploymentAllowed','activationAllowed'])
  assert.equal(manifest[key],false,key);
 assert.equal(manifest.publicAssetCount,0);
 assert.equal(manifest.inventory.length,41);
 assert.ok(payload.file('excel-review.func/ea-5r7-offline-supplemental-contract.mjs'));
 for(const item of manifest.inventory)assert.equal(sha(payload.file(item.path)),item.sha256);
 assert.equal(payload.file('excel-review.func/.vc-config.json'),null);
 assert.equal(payload.file('static/excel/index.html'),null);
 assert.match(payload.file('excel-review.func/index.mjs').toString(),/status:503/);
 assert.doesNotMatch(JSON.stringify(manifest),/fixture-owner|exampleclient123|dedicated-cp-review|aws-0-fixture|BEGIN CERTIFICATE|123456789012345678901/);
 assert.match(manifest.configurationBinding,/^[a-f0-9]{64}$/);
});
test('EA-5R4 rejects unreviewed origin, mismatched target, credential fields, bad CA pin and checkout drift',async()=>{
 for(const patch of [
  {mode:'production'},{sourceCommit:'0'.repeat(40)},
  {google:{...fixture.google,redirectUri:'https://wrong.example.org/auth/callback'}},
  {google:{...fixture.google,clientSecret:'sentinel'}},
  {connection:{...fixture.connection,passwords:{}}},
  {connection:{...fixture.connection,review:{...fixture.connection.review,projectRef:'other'}}},
  {connection:{...fixture.connection,ca:ca+'changed'}}
 ])await assert.rejects(()=>prepareInstallationHandoff({...fixture,...patch}));
});

test('EA-5R4 HTTPS handoff binds exact source, bridge and separate private package without keys or deployment',async()=>{
 const https={...fixture,connection:{projectRef:PROJECT_REF,apiOrigin:'https://'+PROJECT_REF+'.supabase.co'}};
 const {manifest,manifestSha256,schema,payload}=await prepareHttpsInstallationHandoff(https);
 assert.equal(manifest.status,'HOLD_HTTPS_INSTALLATION_HANDOFF_ONLY');
 assert.equal(manifest.privateSchemaSha256,sha(schema.sql));
 assert.equal(manifest.bridgeSha256,schema.bridgeSha256);
 assert.equal(manifestSha256,sha(JSON.stringify(manifest)));
 assert.equal(manifest.inventory.length,42);
 assert.ok(payload.file('excel-review.func/ea-5r7-offline-supplemental-contract.mjs'));
 for(const item of manifest.inventory)assert.equal(sha(payload.file(item.path)),item.sha256);
 assert.ok(payload.file('excel-review.func/ea-5r2-https-transport.mjs'));
 assert.match(payload.file('excel-review.func/index.mjs').toString(),/status:503/);
 for(const key of ['managedSchemaChangesRequired','capabilityKeysSeeded','hostedRpcVerified','sharedSecurityClosureVerified','hostedRollbackVerified','actualGoogleSettingsVerified','actualHostingVerified','hostedInstallationAuthorized','deploymentAllowed','activationAllowed'])assert.equal(manifest[key],false,key);
 assert.equal(manifest.publicAssetCount,0);
 for(const change of [{mode:'production'},{connection:{...https.connection,apiOrigin:'https://other.invalid'}},{connection:{...https.connection,keys:{}}},{connection:{...https.connection,publishableKey:'sentinel'}}])await assert.rejects(()=>prepareHttpsInstallationHandoff({...https,...change}));
});
