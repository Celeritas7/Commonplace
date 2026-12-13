import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {Script} from 'node:vm';
import {buildOriginalLearningOverrides} from '../acceptance/ea-5r7-original-build.mjs';
import {ORIGINAL_HELPER_PINS,ORIGINAL_LEARNING_BROWSER} from '../acceptance/ea-5r7-original-browser.mjs';
import {encodeTableDraft,reconstructTableDraft} from '../learning-records/table-draft.mjs';
import {releasedAdvanced} from './fixtures/excel-advanced-evidence.mjs';

const app='/Office_work/Excel_study/',sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const pin=JSON.parse(await readFile(new URL('../excel-online/curriculum-source.json',import.meta.url),'utf8'));
const assets=new Map(await Promise.all(pin.assets.map(async file=>[app+file.path,await readFile(new URL('../../Office_work/Excel_study/'+file.path,import.meta.url))])));

test('restricted original overlays reuse exact input pins and preserve native practice handlers and original storage-removal context',async()=>{
 const output=await buildOriginalLearningOverrides({assets,app});
 assert.equal(output.size,assets.size);
 for(const [path,bytes] of assets)assert.equal(sha(bytes),pin.assets.find(file=>app+file.path===path).sha256,'input bytes were not modified');
 const changed=[...output].filter(([path,bytes])=>!assets.get(path).equals(bytes));assert.equal(changed.length,18);
 for(const [path,bytes] of changed){
  const text=bytes.toString('utf8');
  if(path.endsWith('.js'))new Script(text,{filename:path});
  else for(const match of text.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi))if(!/\bsrc\s*=/.test(match[1]))new Script(match[2],{filename:path});
  assert.doesNotMatch(text,/import\(['"]\.\.\/\.\.\/platform\/learning-records\//);
  assert.doesNotMatch(text,/personalReview\.(?:submitAssessment|assessment|queryAttempt|sectionAssessment|guideStarted|guideAccepted)\(/);
 }
 const formula=output.get(app+'excel-formula-page.js').toString(),native=assets.get(app+'excel-formula-page.js').toString();
 const from="  $('submit').addEventListener('click',()=>{",until="  $('quiz').addEventListener('change'";
 assert.equal(formula.slice(formula.indexOf(from),formula.indexOf(until)),native.slice(native.indexOf(from),native.indexOf(until)));
 const query=output.get(app+'excel-query-page.js').toString(),nativeQuery=assets.get(app+'excel-query-page.js').toString();
 const downloadFrom="  out('download').addEventListener('click',()=>{",downloadUntil="  out('check').addEventListener('click'";
 assert.equal(query.slice(query.indexOf(downloadFrom),query.indexOf(downloadUntil)),nativeQuery.slice(nativeQuery.indexOf(downloadFrom),nativeQuery.indexOf(downloadUntil)));
 const section=output.get(app+'Section_1_Study.html').toString();
 assert.ok(section.includes("  const key='commonplace_excel_preview_v1';\n"));
 assert.ok(section.includes("  try {\n    const saved=JSON.parse(localStorage.getItem(key)||'{}');\n    for(const k of Object.keys(state)) if(Array.isArray(saved[k])) state[k]=saved[k];\n  } catch(e) {}\n  function save(){try{localStorage.setItem(key,JSON.stringify(state));}catch(e){}}"));
 assert.match(formula,/const reviewRequested=!!document\.querySelector\('meta\[name="cp-ea-original-revision"\]'\)/);
 const changedSource=new Map(assets);changedSource.set(app+'excel-query-page.js',Buffer.concat([assets.get(app+'excel-query-page.js'),Buffer.from('\n')]));
 await assert.rejects(buildOriginalLearningOverrides({assets:changedSource,app}),/source pin drift/);
});

test('browser bundle retains exact structural helper provenance without delivering answer keys or journal imports',async()=>{
 for(const [name,digest] of Object.entries(ORIGINAL_HELPER_PINS))assert.equal(sha(await readFile(new URL('../learning-records/'+name,import.meta.url))),digest,name);
 assert.equal(/(?:^|\n)\s*import\b|\bimport\s*\(/.test(ORIGINAL_LEARNING_BROWSER),false,'standalone browser graph has no imports');
 assert.doesNotMatch(ORIGINAL_LEARNING_BROWSER,/ADVANCED_PINS|f1QuizPin|question_set_ref|companion-store|personal-study-installation/);
 const browser=await import('data:text/javascript;base64,'+Buffer.from(ORIGINAL_LEARNING_BROWSER+'\nexport {encodeTableDraft,reconstructTableDraft,validateQueryDraft,nativeQueryRecipe};').toString('base64'));
 assert.equal(typeof browser.attachReleasedPersonalStudy,'function');assert.equal(typeof browser.attachCurriculumPersonalReview,'function');
 const w=releasedAdvanced(),engine=w.CommonplaceExcelTableFoundations,selection={lesson:'filter-records',scenario:'general-office',mode:'guided'},exercise=engine.exercise(selection.lesson,selection.scenario,1,selection.mode),state=engine.initial(exercise);
 const controls={'format-column':'quantity','number-format':'general','table-name':'PracticeItems','table-range':'A1:G7','sort-column':'quantity','sort-direction':'asc','filter-status':'','filter-minimum':'unfinished','edit-row':state.rows[0].id,'edit-column':'quantity','edit-value':'unfinished','table-headers':true,'table-banded':true,'validation-quantity':false,'validation-status':false};
 const draft={worksheet:{state,actions:[],controls,panels:{format:false,table:false,sort:false,filter:false,validation:false,edit:false}},quizChoice:null};
 assert.deepEqual(browser.encodeTableDraft(draft),encodeTableDraft(draft));
 assert.deepEqual(browser.reconstructTableDraft(engine,selection,draft),reconstructTableDraft(engine,selection,draft));
 const tampered=structuredClone(draft);tampered.worksheet.state.rows[0].quantity=999999;
 assert.throws(()=>browser.reconstructTableDraft(engine,selection,tampered),/do not reproduce/);
});
