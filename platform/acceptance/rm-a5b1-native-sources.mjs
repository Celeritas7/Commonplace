// Preserve the complete original platform while adding this disposable phase.
import assert from 'node:assert/strict';
import {constants} from 'node:fs';
import {open,realpath} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

export const NATIVE_COMPLETION_SOURCE_PINS=Object.freeze({
  commonplace:'de29a99f7c02ff89e0f1de5d6a750099e15dc110',
  predecessor:'335f347f43e8e9760ef5bd9bd6528b612a9bbb14',
  roadmap:'74a12e59f47e3784efdda41bd8fd441d029dd9af',
});
export const nativeCompletionRoot=fileURLToPath(new URL('../../',import.meta.url));
export const nativeSha256=value=>createHash('sha256').update(value).digest('hex');
const exec=promisify(execFile);
const phasePath=path=>/^platform\/(?:acceptance\/(?:rm-a5b1-[a-z0-9.-]+|RM-A5B1-[A-Za-z0-9.-]+)|tests\/rm-a5b1-[a-z0-9.-]+)$/.test(path);
const safePath=path=>typeof path==='string'&&!path.startsWith('/')&&!path.includes('\\')&&path.split('/').every(s=>s&&s!=='.'&&s!=='..');

export async function nativeRegularBytes(path){
  assert.equal(await realpath(path),resolve(path),'A5B1 refuses symbolic-link sources');
  const handle=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
  try{
    const before=await handle.stat({bigint:true});
    assert.ok(before.isFile()&&before.size<=16n*1024n*1024n,'A5B1 requires bounded ordinary source files');
    const bytes=await handle.readFile(),after=await handle.stat({bigint:true});
    assert.equal(before.size,after.size);assert.equal(before.mtimeNs,after.mtimeNs);assert.equal(before.ctimeNs,after.ctimeNs);
    assert.equal(BigInt(bytes.length),before.size);return bytes;
  }finally{await handle.close()}
}

export async function verifyNativeCompletionSources(){
  assert.ok(!['GIT_DIR','GIT_WORK_TREE','GIT_COMMON_DIR'].some(k=>process.env[k]),'A5B1 refuses alternate Git environments');
  const root=resolve(nativeCompletionRoot);
  assert.equal(await realpath(root),root,'A5B1 requires an ordinary repository root');
  const contractBytes=await nativeRegularBytes(join(root,'platform/acceptance/rm-a5b1-native-sources.json'));
  const contract=JSON.parse(contractBytes);
  assert.equal(contract.schemaVersion,1);assert.equal(contract.phase,'RM-A5B1');
  assert.equal(contract.purpose,'unchanged-original-platform-sources');
  assert.equal(contract.baseCommit,NATIVE_COMPLETION_SOURCE_PINS.commonplace);
  assert.equal(contract.predecessorCommit,NATIVE_COMPLETION_SOURCE_PINS.predecessor);
  assert.equal(contract.roadmapHandoffCommit,NATIVE_COMPLETION_SOURCE_PINS.roadmap);
  const expected=Object.keys(contract.files).sort();assert.equal(expected.length,690);
  assert.ok(expected.every(p=>safePath(p)&&p.startsWith('platform/')&&!phasePath(p)&&/^[a-f0-9]{64}$/.test(contract.files[p])));
  const listed=(await exec('git',['ls-files','--cached','--others','--exclude-standard','-z','--','platform'],{cwd:root,maxBuffer:4*1024*1024})).stdout;
  const paths=[...new Set(listed.split('\0').filter(Boolean))].sort();
  assert.deepEqual(paths.filter(p=>!phasePath(p)),expected,'A5B1 original platform file inventory changed');
  for(const path of expected)assert.equal(nativeSha256(await nativeRegularBytes(join(root,path))),contract.files[path],'A5B1 original source changed: '+path);
  const compiler={};
  for(const path of paths.filter(phasePath))compiler[path]=nativeSha256(await nativeRegularBytes(join(root,path)));
  const workflow='.github/workflows/rm-a5b1-native-completion.yml';
  compiler[workflow]=nativeSha256(await nativeRegularBytes(join(root,workflow)));
  return {sourcePins:NATIVE_COMPLETION_SOURCE_PINS,originalFileCount:expected.length,
    sourceContractSha256:nativeSha256(contractBytes),originalSourcesVerified:true,compiler};
}
