// R4-2B: exact F2 v1 evidence contract. No DOM, storage or network.
// Recorded grades are validated structurally against the released rubric,
// never regenerated from an older attempt during reading or recovery.
import { canonicalRecordJSON } from "./record-contracts.mjs";
const fail=m=>{throw Error(m);};
const same=(a,b)=>canonicalRecordJSON(a)===canonicalRecordJSON(b);
const ref=id=>({id,version:1});
export const F2_CONTEXTS=Object.freeze(["general-office","jp-ph-trade","ph-customer-quote","mechanical-engineering","monthly-expenses"]);
const specs={
  "relative-line-totals":{
    input:["B3","C3","B4","C4","B5","C5"],output:["D3","D4","D5"],formula:"=B3*C3",
    quiz:["=B3*C3 in D3 is copied one row down to D4. Which formula results?",["=B4*C4","=B3*C3","=$B$3*$C$3"],0]},
  "absolute-rate":{
    input:["B3","B4","B5","F2"],output:["C3","C4","C5"],formula:"=B3*$F$2",
    quiz:["=B3*$F$2 in C3 is copied down to C4. Which formula results?",["=B4*F3","=B4*$F$2","=$B$3*$F$2"],1]},
  "mixed-quotation":{
    input:["B3","B4","C2","D2"],output:["C3","D3","C4","D4"],formula:"=$B3*C$2",
    quiz:["=$B3*C$2 in C3 is copied to D4: one column right and one row down. Which formula results?",["=$B3*C$2","=C4*D3","=$B4*D$2"],2]},
  "relative-unit-cost":{
    input:["B3","C3","B4","C4","B5","C5"],output:["D3","D4","D5"],formula:"=B3/C3",
    quiz:["B3 is a batch cost of 3600 JPY and C3 contains 12 usable units. Which formula gives its cost per unit?",["=B3/C3","=C3/B3","=B3*C3"],0]}
};
export const F2_LESSONS=Object.freeze(Object.keys(specs));
const RUNTIME=Object.freeze(ref("personal-references")),RUBRIC=Object.freeze(ref("reference-foundations"));
function keys(value,expected){
  if(!value||Object.getPrototypeOf(value)!==Object.prototype||
    Object.keys(value).length!==expected.length||!expected.every(k=>Object.hasOwn(value,k)))fail("Unexpected F2 evidence fields.");
}
function time(value){
  if(typeof value!=="string"||value.length!==24||!Number.isFinite(Date.parse(value))||new Date(value).toISOString()!==value)
    fail("Invalid F2 submission time.");
}
function modeCheck(mode){if(!["guided","independent"].includes(mode))fail("Unsupported F2 mode.");}
function spec(lesson){
  if(!Object.hasOwn(specs,lesson))fail("Unsupported exact F2 lesson.");
  return specs[lesson];
}
// Read-only quiz pin for journal projection; no grading of historical worksheets.
export function referenceQuizPin(lesson){
  const [question,choices,answer]=spec(lesson).quiz;
  return {ref:ref("f2-"+lesson+"-concept-quiz"),questions:[{id:"q1",question,choices:[...choices],answer}]};
}
export function referenceTarget(lesson,scenario,mode){
  spec(lesson);modeCheck(mode);
  if(!F2_CONTEXTS.includes(scenario))fail("Unsupported F2 context.");
  return {lesson_ref:ref(lesson),scenario_ref:ref(scenario),dataset_ref:ref("f2-"+scenario+"-"+lesson+"-"+mode)};
}
export function referenceDefinition(ex,lesson,scenario,mode){
  const s=spec(lesson),t=referenceTarget(lesson,scenario,mode),w=ex?.lesson?.worksheet;
  if(!w||!same({id:ex.lesson.id,version:ex.lesson.version},t.lesson_ref)||
    !same({id:ex.scenario.id,version:ex.scenario.version},t.scenario_ref)||
    !same(ex.dataset,t.dataset_ref)||ex.mode!==mode||!same(ex.lesson.runtime,RUNTIME)||
    !same(ex.lesson.rubric,RUBRIC)||!same(w.inputCells,s.input)||
    !same([w.sourceCell,...w.targetCells],s.output)||w.formula!==s.formula||
    !same([ex.lesson.question,ex.lesson.choices,ex.lesson.answer],s.quiz))
    fail("Released F2 definition changed; review a new exact version.");
  validateReferenceInputs(lesson,ex.values,Object.fromEntries(s.output.map(a=>[a,""])));
  return {target:t,runtime_ref:{...RUNTIME},rubric_ref:{...RUBRIC},
    question_set_ref:ref("f2-"+lesson+"-concept-quiz")};
}
export function validateReferenceInputs(lesson,values,formulas){
  const s=spec(lesson);
  keys(values,s.input);keys(formulas,s.output);
  for(const value of [...Object.values(values),...Object.values(formulas)])
    if(typeof value!=="string"||value.length>512)fail("Invalid or oversized F2 worksheet evidence.");
}
function criteriaFor(lesson,mode){
  modeCheck(mode);
  const result=spec(lesson).output.flatMap(a=>[
    ["reference-pattern:"+a,a+" uses the required references and dollar-sign locks"],
    ["valid-calculation:"+a,a+" calculates successfully for its entered formula"]
  ]);
  if(mode==="independent")result.push(["original-inputs","Original exercise inputs preserved"]);
  return result;
}
function scoreCheck(score,max,passed,criteria){
  const expected=criteria.filter(c=>c.passed).length;
  if(score!==expected||max!==criteria.length||passed!==(expected===criteria.length))fail("Inconsistent F2 grade.");
}
export function mapReferenceGrade(lesson,mode,grade){
  const expected=criteriaFor(lesson,mode);
  if(!grade||!Array.isArray(grade.criteria)||grade.criteria.length!==expected.length)fail("F2 rubric shape mismatch.");
  const criteria=grade.criteria.map((c,i)=>{
    keys(c,["id","label","passed"]);
    if(c.id!==expected[i][0]||c.label!==expected[i][1]||typeof c.passed!=="boolean")fail("F2 criterion version mismatch.");
    return {criterion_id:c.id,passed:c.passed};
  });
  scoreCheck(grade.score,grade.maxScore,grade.passed,criteria);
  return {map_version:1,score:grade.score,max_score:grade.maxScore,passed:grade.passed,criteria};
}
export function validateReferenceAttempt(target,p){
  keys(target,["lesson_ref","scenario_ref","dataset_ref"]);
  keys(p,["activity","runtime_ref","rubric_ref","started_at","submitted_at","evidence","recorded_outcome"]);
  const lesson=target.lesson_ref?.id,scenario=target.scenario_ref?.id,mode=p.activity;
  if(!same(target,referenceTarget(lesson,scenario,mode))||!same(p.runtime_ref,RUNTIME)||!same(p.rubric_ref,RUBRIC))
    fail("F2 target, dataset or rubric mismatch.");
  if(p.started_at!==null)time(p.started_at);time(p.submitted_at);
  keys(p.evidence,["values","formulas"]);validateReferenceInputs(lesson,p.evidence.values,p.evidence.formulas);
  const out=p.recorded_outcome;
  keys(out,["grading","calculations","grade"]);
  if(out.grading!=="client-self-assessment")fail("Unsupported F2 grade provenance.");
  const s=spec(lesson),g=out.grade,expected=criteriaFor(lesson,mode);
  keys(out.calculations,s.output);
  keys(g,["map_version","score","max_score","passed","criteria"]);
  if(g.map_version!==1||!Array.isArray(g.criteria)||g.criteria.length!==expected.length)fail("Unsupported F2 criterion map.");
  g.criteria.forEach((c,i)=>{
    keys(c,["criterion_id","passed"]);
    if(c.criterion_id!==expected[i][0]||typeof c.passed!=="boolean")fail("F2 criterion identity mismatch.");
  });
  scoreCheck(g.score,g.max_score,g.passed,g.criteria);
  s.output.forEach((a,i)=>{
    const c=out.calculations[a];keys(c,["result","error"]);
    if(c.error===null){
      if(typeof c.result!=="number"||!Number.isFinite(c.result))fail("Invalid F2 calculation result.");
    }else if(c.result!==null||typeof c.error!=="string"||!c.error.trim()||c.error.length>256)fail("Invalid F2 calculation error.");
    if(g.criteria[i*2+1].passed!==(c.error===null))fail("F2 calculation and recorded criterion disagree.");
  });
  return true;
}
