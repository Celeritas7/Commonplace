import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateSection1Draft,reconstructSection1Guide,section1DraftSteps} from '../learning-records/section1-drafts.mjs';
import {personalStudySelection} from '../learning-records/personal-progress.mjs';
import {personal} from './fixtures/excel-learning-typed.mjs';
import {releasedAdvanced} from './fixtures/excel-advanced-evidence.mjs';
import {sectionOneCandidate,sectionGuideCandidate,sectionAssessmentCandidate} from './fixtures/excel-curriculum-controller-candidate.mjs';
import {section1OperationsDraftCandidate,section1RibbonDraftCandidate,section1GuideDraftCandidate,section1AssessmentDraftCandidate,section1PageDraftCandidate} from './fixtures/excel-section1-draft-candidate.mjs';
const W=releasedAdvanced();
const source=name=>readFileSync(new URL('../../Office_work/Excel_study/'+name,import.meta.url),'utf8');
for(const file of ['excel-guided-lessons.js','excel-guided.js','excel-assessment-lessons.js','excel-assessment.js'])new Function('window',source(file))(W);
const selection=scenario=>personalStudySelection('section1-basics',scenario,'independent','practice');
function state(scenario){
  const model=W.CommonplaceExcelScenarios.worksheet(W.CommonplaceExcelScenarios.select(scenario));
  const values={A1:model.heading,B1:model.quantity,A2:model.rows[0][0],B2:String(model.rows[0][1]),A3:model.rows[1][0],B3:String(model.rows[1][1]),A4:model.rows[2][0],B4:String(model.rows[2][1]),A5:'Total',B5:'—'};
  return {worksheet:{cells:Object.fromEntries(Object.entries(values).map(([id,value])=>[id,{value,formats:[]}])),formula:'=SUM(B2:',selected:'A1',ribbon:'View',editValue:'pending heading ',clipboard:{source:'A2',value:'previous copied text',format:['excel-bold'],cut:false}},
    guide:{lesson:'sum-basics',actions:null},assessment:{lesson:'stock-revision',attempt:null},quizChoices:[1,null]};
}
const host=scenario=>({scope:personal,scenario,scenarios:W.CommonplaceExcelScenarios,guidedLessons:W.CommonplaceExcelGuidedLessons,guidedEngine:W.CommonplaceExcelGuided});
test('R4-2K Section 1 draft retains full raw worksheet, pending clipboard, selections and original unsubmitted attempt identity',()=>{
  const s=state('jp-ph-trade');
  s.worksheet.cells.A1={value:' edited heading  ',formats:['excel-bold','excel-fill','excel-wrap','excel-right']};
  s.worksheet.cells.B3.value='';s.worksheet.clipboard.cut=true;
  s.assessment.attempt={attemptId:'d25f3db0-bca8-4f72-aac6-347b360f80a8',startedAt:'2026-12-05T00:00:00.000Z'};
  const before=structuredClone(s);
  assert.deepEqual(validateSection1Draft(selection('jp-ph-trade'),s),before);
  assert.deepEqual(s,before);
  for(const alter of [
    v=>{v.worksheet.cells.B3.value='not a number';},v=>{v.worksheet.cells.A1.formats.push('arbitrary-class');},
    v=>{v.worksheet.cells.A1.formats=['excel-left','excel-right'];},v=>{v.worksheet.clipboard.source='B5';},
    v=>{v.assessment.attempt.score=4;},v=>{v.assessment.attempt.attemptId='a new identity';},
    v=>{v.guide.actions=[];},v=>{v.quizChoices=[0,4];},v=>{v.worksheet.extra=true;}
  ]){const invalid=structuredClone(s);alter(invalid);assert.throws(()=>validateSection1Draft(selection('jp-ph-trade'),invalid));}
});
test('R4-2K every released Section 1 guide prefix reconstructs natively without completion on load',()=>{
  for(const {id:scenario} of W.CommonplaceExcelScenarios.list())for(const lesson of ['sum-basics','format-header']){
    const steps=section1DraftSteps(lesson,scenario);
    for(let count=0;count<=steps.length;count++){
      const s=state(scenario);s.guide={lesson,actions:steps.slice(0,count)};
      assert.deepEqual(validateSection1Draft(selection(scenario),s),s);
      const resumed=reconstructSection1Guide({...host(scenario),draft:s.guide});
      if(count===steps.length){assert.equal(resumed,null);continue;}
      assert.equal(resumed.index,count);assert.equal(resumed.done,false);
      assert.throws(()=>resumed.completion(),/not complete/);
      assert.equal(resumed.accept(steps[count]),true);
    }
    assert.equal(reconstructSection1Guide({...host(scenario),draft:{lesson,actions:null}}),null);
  }
});
test('R4-2K wrong guide prefixes and a changed native acceptance engine fail before returning a prepared session',()=>{
  const scenario='general-office',draft={lesson:'sum-basics',actions:section1DraftSteps('sum-basics',scenario).slice(0,2)};
  const wrong=structuredClone(draft);wrong.actions.reverse();
  assert.throws(()=>reconstructSection1Guide({...host(scenario),draft:wrong}),/actions changed/);
  const engine={createSession(){return {index:0,done:false,accept(){return false;}};}};
  assert.throws(()=>reconstructSection1Guide({...host(scenario),draft,guidedEngine:engine}),/released engine/);
  const changed=structuredClone(W.CommonplaceExcelGuidedLessons);changed[0].steps[0].expect.cell='B4';
  assert.throws(()=>reconstructSection1Guide({...host(scenario),draft,guidedLessons:changed}),/steps changed/);
});
test('R4-2K all Section 1 generated source remains parseable and requires exact reviewed overlay contexts',()=>{
  const candidates=[
    ['excel-operations.js',section1OperationsDraftCandidate],['excel-practice-ribbon.js',section1RibbonDraftCandidate],
    ['excel-guided.js',s=>section1GuideDraftCandidate(sectionGuideCandidate(s))],
    ['excel-assessment.js',s=>section1AssessmentDraftCandidate(sectionAssessmentCandidate(s))]
  ];
  for(const [file,overlay] of candidates){const result=overlay(source(file));assert.match(result,/prepareDraft/);new Function(result);assert.throws(()=>overlay('changed'),/context changed/);}
  const html=section1PageDraftCandidate(sectionOneCandidate(source('Section_1_Study.html')));
  for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(m[1]);
  assert.match(html,/draftController:\{read:readDraft,restore:restoreDraft\}/);
});
