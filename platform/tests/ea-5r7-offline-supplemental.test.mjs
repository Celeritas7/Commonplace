import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validSupplementalCommand,supplementalAllowed,supplementalReceiptMatches} from '../acceptance/ea-5r7-offline-supplemental-contract.mjs';
const id=n=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0');
const scope={learnerId:id(1),packageId:id(2),packageVersion:1},lesson='Section_2_Study.html',pageRevision='a'.repeat(64);
const record={id:id(3),version:1,revision:2,status:'published',section:2,lesson,packageId:scope.packageId,packageVersion:1,kind:'quiz',title:'Quiz',blocks:[{kind:'question',prompt:'Select',choices:['A','B']}]};
const event={op:'record',eventId:id(4),kind:'quiz',section:2,lesson,pageRevision,contentId:record.id,contentVersion:1,answers:[1]};
const command={scope,event};
test('authored events require exact released content scope and never accept client grades',()=>{
 assert.equal(validSupplementalCommand(command),true);
 assert.equal(supplementalAllowed(command,[record]),true);
 for(const changed of [{...record,status:'draft'},{...record,status:'archived'},{...record,version:2},{...record,section:1},{...record,packageId:id(5)},{...record,packageVersion:2},{...record,kind:'solution'}])assert.equal(supplementalAllowed(command,[changed]),false);
 for(const changed of [{...event,score:1},{...event,answers:[]},{...event,answers:[2]},{...event,answers:[0,1]}])assert.equal(supplementalAllowed({scope,event:changed},[record]),false);
 assert.equal(validSupplementalCommand({...command,grade:1}),false);
 const material={...record,kind:'explanation',blocks:[{kind:'paragraph',text:'Learn'}]},mark={scope,event:{...event,kind:'material',answers:[]}};
 assert.equal(supplementalAllowed(mark,[material]),true);
 assert.equal(supplementalAllowed(mark,[{...material,kind:'solution'}]),false);
 assert.equal(supplementalAllowed({scope,event:{...event,kind:'reading',contentId:'',contentVersion:0,answers:[]}},[]),true);
});
test('only an exact server receipt can confirm an authored event',()=>{
 const {op,...fields}=event,receipt={...fields,seq:1,packageId:scope.packageId,packageVersion:1,title:record.title,correct:[false],score:0,total:1,recordedAt:'2026-12-11T00:00:00Z'};
 assert.equal(supplementalReceiptMatches(receipt,command),true);
 for(const changed of [{...receipt,eventId:id(5)},{...receipt,packageVersion:2},{...receipt,answers:[0]},{...receipt,contentVersion:2},{...receipt,score:1},{...receipt,correct:[true]}])assert.equal(supplementalReceiptMatches(changed,command),false);
});
