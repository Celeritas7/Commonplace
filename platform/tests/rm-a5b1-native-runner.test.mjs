import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {adaptNativeCompletionSignedRunner} from '../acceptance/rm-a5b1-native-server.mjs';

test('A5B1 signed adaptation preserves every original C3C path and cleanup byte',async()=>{
  const original=await readFile(new URL('../acceptance/full-stack.mjs',import.meta.url),'utf8');
  const adapted=await adaptNativeCompletionSignedRunner(original);
  const newline=adapted.indexOf('\n');
  assert.match(adapted.slice(0,newline),/^import \{rmA5b1NativeCompletionAcceptance\} from "file:/);
  const restored=adapted.slice(newline+1)
    .replace("const result=await rmA5b1NativeCompletionAcceptance({mode:'signed-local'","const result=await rmA4d2c3cAcceptance({mode:'signed-local'")
    .replace("console.log('A5B1 RESULT '+JSON.stringify(result));","console.log('C3C RESULT '+JSON.stringify(result));")
    .replace('original C3C + RM-A5B1 native completion qualification groups','RM-A4D2C3C integrated qualification groups');
  assert.equal(restored,original,'Original prerequisite checks, Auth setup, target guards or teardown were changed');
  for(const changed of [original+'\n',original.replace('rm-a4d2c3c-fixture','unreviewed-fixture'),original.replace('finally','if (false)')])
    await assert.rejects(()=>adaptNativeCompletionSignedRunner(changed),/changed signed runner/);
});

test('A5B1 CLI requires a disposable mode and accepts no hosted target or extra options',()=>{
  const file=fileURLToPath(new URL('../acceptance/rm-a5b1-native-server.mjs',import.meta.url));
  const help=spawnSync(process.execPath,[file,'--help'],{encoding:'utf8'});
  assert.equal(help.status,0);assert.match(help.stdout,/disposable data only/);
  for(const args of [[],['--signed'],['--signed','--hosted'],['--sql-only','--fixture','--apply'],['--signed','--fixture','https://synthetic-invalid.example']]){
    const result=spawnSync(process.execPath,[file,...args],{encoding:'utf8'});
    assert.notEqual(result.status,0);assert.match(result.stderr,/accepts only an explicit disposable fixture mode/);
    assert.equal(result.stdout,'');assert.ok(!result.stderr.includes('https://synthetic-invalid.example'));
  }
});
