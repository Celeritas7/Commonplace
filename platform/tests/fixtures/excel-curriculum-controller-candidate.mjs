// R4-2H: generate candidate-only overlays of the exact approved source bytes.
// Called after the offline builder verifies every v6 file digest. No ordinary
// release or EA source file imports this code.
import {trackTableDraft,tableDraftCode} from "./excel-table-draft-candidate.mjs";
import {queryDraftCode} from "./excel-query-draft-candidate.mjs";
import {applySection1DraftReview} from "./excel-section1-draft-candidate.mjs";
const flag="  const reviewRequested=location.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(location.hostname)&&new URLSearchParams(location.search).get('r4-review')==='1';\n  let personalReview=null;\n";
const bridge="../../platform/learning-records/curriculum-personal-review.mjs";
function exact(s,a,b){
  if(s.split(a).length!==2)throw Error("Curriculum overlay context changed: "+a.slice(0,100));
  return s.replace(a,()=>b);
}
function insertAfter(s,a,b){return exact(s,a,a+b);}
function tail(s,code){
  if(!s.trimEnd().endsWith("})();"))throw Error("Unexpected released controller ending.");
  const at=s.lastIndexOf("})();");return s.slice(0,at)+code+"\n"+s.slice(at);
}
const ordinary={
  table:{engine:"E",evidence:"{state}",history:"records.push(",pass:"if (exercise.mode === 'independent' && grade.passed) passed.add(key(exercise));",quiz:"selected",options:"options",anchor:"    quizChecks++; $('quiz-feedback').textContent"},
  decision:{engine:"A",evidence:"{cells,formulas}",history:"attempts.push(JSON.parse(JSON.stringify(attempt)));",pass:"if (mode === 'independent' && grade.passed) passedExamples.add(exercise.dataset.id);",quiz:"answer",anchor:"    $('quiz-feedback').textContent = answer ?"},
  conditional:{engine:"A",evidence:"{cells,rule:active}",history:"attempts.push(JSON.parse(JSON.stringify(attempt)));",pass:"if(mode==='independent'&&grade.passed)passedExamples.add(exercise.dataset.id);",quiz:"answer",anchor:"    $('quiz-feedback').textContent=answer?"},
  lookup:{engine:"A",evidence:"{cells,formula}",history:"attempts.push(JSON.parse(JSON.stringify(attempt)));",pass:"if(mode==='independent'&&grade.passed)passed.add(exercise.dataset.id);",quiz:"answer",anchor:"    $('quiz-feedback').textContent=answer?"},
  summary:{engine:"A",evidence:"{cells,formula}",history:"attempts.push(JSON.parse(JSON.stringify(attempt)));",pass:"if(mode==='independent'&&grade.passed)passed.add(exercise.dataset.id);",quiz:"answer",anchor:"    $('quiz-feedback').textContent=answer?"},
  pivot:{engine:"A",evidence:"{layout:active,snapshot,current}",history:"attempts.push(JSON.parse(JSON.stringify(attempt)));",pass:"if(mode==='independent'&&grade.passed)passed.add(exercise.dataset.id);",quiz:"answer",anchor:"    $('quiz-feedback').textContent=answer?"},
  chart:{engine:"A",evidence:"{config:active,draftConfig:collect(fields),snapshot,current,insight}",history:"attempts.push(JSON.parse(JSON.stringify(a)));",pass:"if(mode==='independent'&&grade.passed)passed.add(exercise.dataset.id);",quiz:"answer",anchor:"l=exercise.lesson;$('quiz-feedback').textContent=answer?"},
  import:{engine:"A",evidence:"{sourceKind:'sample',source:$('source').value,settings:applied,preview:snapshot}",history:"attempts.push(JSON.parse(JSON.stringify(record)));",pass:"if (mode === 'independent' && grade.passed) passed.add(exercise.dataset.id);",quiz:"answer",anchor:"    const correct = answer && Number(answer.value) === lesson.answer;"},
  transform:{engine:"A",evidence:"{source:$('source').value,settings:applied,config:chosen,result}",history:"attempts.push(JSON.parse(JSON.stringify(record)));",pass:"if (mode === 'independent' && grade.passed) passed.add(lesson.id + ':' + exercise.scenario.id);",quiz:"answer",anchor:"    const correct = answer && Number(answer.value) === lesson.answer;"},
  combine:{engine:"A",evidence:"{sources:current,config:chosen,result}",history:"attempts.push(JSON.parse(JSON.stringify(record)));",pass:"if (mode === 'independent' && grade.passed) passed.add(lesson.id + ':' + exercise.scenario.id);",quiz:"answer",anchor:"    const correct = answer && Number(answer.value) === lesson.answer;"}
};
export const CURRICULUM_FAMILIES=Object.freeze(Object.keys(ordinary));
function readyOrRefuse(messageElement="$('feedback')"){
  return "if(!personalReview?.available()){"+messageElement+".textContent='Local review is not ready, or a pending save needs attention.';return;}";
}
function quizHook(spec){
  const list=spec.options||"choices";
  return "if(reviewRequested&&"+spec.quiz+"){"+readyOrRefuse("$('quiz-feedback')")+
    "personalReview.quiz([Number("+spec.quiz+".value)],[{question:$('question').textContent,choices:[...$('"+list+"').querySelectorAll('input')].map(i=>i.closest('label').textContent.trim())}]);}";
}

const draftFamilies=["decision","conditional","lookup","summary","pivot","chart","import","transform","combine","table"];
function pipelineDraftCode(family){
  const transform=family==="transform";
  const read=transform
    ? "{source:$('source').value,settings:settings(),config:{recipe:config(),filterValue:$('filter-value').value},captured:source,result,quizChoice:choice()}"
    : "{sources:currentSources(),config:{operation:$('operation').value,order:$('append-order').value,join:$('join').value,...choiceState()},captured:sources,result,quizChoice:choice()}";
  const restore=transform
    ? "const captured=capture(v.captured),next=v.result===null?null:A.transform(capture(v.result.input),v.result.config);if(!equal(next,v.result))throw Error('Saved transformed result cannot be reproduced.');\n"+
      "checkText($('source'),v.source);checkText($('filter-value'),v.config.filterValue);\n"+
      "loadExample(s.lesson,s.scenario,s.mode);$('source').value=v.source;$('delimiter').value=v.settings.delimiter;source=captured;result=next;renderControls(v.config.recipe);$('filter-value').value=v.config.filterValue;renderSource();renderResult();clearGrade();sourceChanged();"
    : "const captured={left:capture(v.captured.left),right:capture(v.captured.right)},next=v.result===null?null:A.combine(capture(v.result.inputs.left),capture(v.result.inputs.right),v.result.config);if(!equal(next,v.result))throw Error('Saved combined result cannot be reproduced.');\n"+
      "for(const side of sides)checkText($(side+'-source'),v.sources[side].text);\n"+
      "loadExample(s.lesson,s.scenario,s.mode);sources=captured;result=next;for(const side of sides){$(side+'-source').value=v.sources[side].text;$(side+'-delimiter').value=v.sources[side].settings.delimiter;renderSource(side);sourceChanged(side);}$('operation').value=v.config.operation;$('append-order').value=v.config.order;$('join').value=v.config.join;renderColumnChoices(v.config);renderResult();clearGrade();updateState();";
  return "  const choice=()=>{const checked=$('choices').querySelector('input:checked');return checked?Number(checked.value):null;};\n"+
    "  const draftView=()=>['study','practice','quiz','files'].find(v=>$('tab-'+v).getAttribute('aria-selected')==='true')||'study';\n"+
    "  function readDraft(){if($('lesson').value!==exercise.lesson.id||$('scenario').value!==exercise.scenario.id)throw Error('Choose the active lesson and scenario before saving this worksheet.');return "+read+";}\n"+
    "  function restoreDraft(s,v){\n"+
    "    const tree=x=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,tree(x[k])])):Array.isArray(x)?x.map(tree):x;\n"+
    "    const equal=(a,b)=>JSON.stringify(tree(a))===JSON.stringify(tree(b));\n"+
    "    const capture=x=>{if(x===null)return null;const next=A.capture(x.source,x.settings);if(!equal(next,x))throw Error('Saved source capture cannot be reproduced.');return next;};\n"+
    "    const checkText=(el,value)=>{const copy=el.cloneNode(true);copy.value=value;if(copy.value!==value)throw Error('Saved text cannot be represented by this editor.');};\n"+
    "    A.exercise(s.lesson,s.scenario,1,s.mode);\n    "+restore+"\n"+
    "    if(v.quizChoice!==null)$('choices').querySelectorAll('input')[v.quizChoice].checked=true;$('tab-'+s.view).click();\n  }\n";
}
function draftCode(family){
  if(family==="table")return tableDraftCode();
  if(['transform','combine'].includes(family))return pipelineDraftCode(family);
  if(!draftFamilies.includes(family))return "";
  const read={
    decision:"{cells:collect(inputs),formulas:collect(outputs),quizChoice:choice()}",
    conditional:"{cells:collect(addresses),ruleDraft:collect(fields),activeRule:active,quizChoice:choice()}",
    lookup:"{cells:collect(),formula:$('F2').value,quizChoice:choice()}",
    summary:"{cells:collect(),formula:$('G2').value,quizChoice:choice()}",
    pivot:"{current:collect(addresses),layoutDraft:collect(fields),layout:active,snapshot,quizChoice:choice()}",
    chart:"{current:collect(addresses),configDraft:collect(fields),config:active,snapshot,insight:$('insight').value,quizChoice:choice()}",
    import:"{sourceKind:'sample',source:$('source').value,settings:settings(),preview:snapshot,quizChoice:choice()}"
  }[family];
  const prefix=family==="import"?"  if(sourceKind==='local'||readingFile)throw Error('Local-file previews cannot be saved or replaced by this review. Reset to a fictional sample first.');\n":"";
  const fixed=["decision","conditional"].includes(family);
  const start=family==="import"?"loadExample(s.scenario,s.mode);":(fixed?"$('scenario').value=s.scenario;mode=s.mode;reset();":"$('scenario').value=s.scenario;$('lesson').value=s.lesson;mode=s.mode;reset();");
  const before={
    decision:"checkMap(v.cells,inputs);checkMap(v.formulas,outputs);",
    conditional:"checkMap(v.cells,addresses);checkMap(v.ruleDraft,fields);const next=v.activeRule===null?null:A.apply(v.activeRule);if(!equal(next,v.activeRule))throw Error('Saved applied rule changed.');A.view(next,v.cells);",
    lookup:"checkMap(v.cells,addresses);checkValue($('F2'),v.formula);",
    summary:"checkMap(v.cells,addresses);checkValue($('G2'),v.formula);",
    pivot:"checkMap(v.current,addresses);checkMap(v.layoutDraft,fields);const next=v.layout===null?null:A.layout(v.layout),snap=v.snapshot===null?null:A.capture(ordered(v.snapshot,addresses));if(!equal(next,v.layout)||!equal(snap,v.snapshot))throw Error('Saved PivotTable state changed.');if(next)A.view(next,snap);",
    chart:"checkMap(v.current,addresses);checkMap(v.configDraft,fields);const next=v.config===null?null:A.config(v.config),snap=v.snapshot===null?null:A.capture(ordered(v.snapshot,addresses));if(!equal(next,v.config)||!equal(snap,v.snapshot))throw Error('Saved chart state changed.');const report=next?A.view(next,snap):null;const allowed=report?['','tie','none',...report.rows.map((_,i)=>'row:'+i)]:[''];if(!allowed.includes(v.insight))throw Error('Saved conclusion does not match the chart.');",
    import:"if(sourceKind==='local'||readingFile)throw Error('Reset to a fictional sample before replacing local-file content.');checkValue($('source'),v.source);checkValue($('delimiter'),v.settings.delimiter);const next=v.preview===null?null:A.preview(v.preview.source,v.preview.settings);if(!equal(next,v.preview))throw Error('Saved preview cannot be reproduced.');"
  }[family];
  const apply={
    decision:"setMap(v.cells);setMap(v.formulas);",
    conditional:"setMap(v.cells);setMap(v.ruleDraft);active=next;changed();",
    lookup:"setMap(v.cells);$('F2').value=v.formula;clearResult();",
    summary:"setMap(v.cells);$('G2').value=v.formula;clearResult();",
    pivot:"setMap(v.current);setMap(v.layoutDraft);active=next;snapshot=snap;changed();",
    chart:"setMap(v.current);setMap(v.configDraft);active=next;snapshot=snap;view=report;clearGrade();renderReport();$('insight').value=v.insight;status();feedback();",
    import:"$('source').value=v.source;$('delimiter').value=v.settings.delimiter;$('headers').checked=v.settings.headers;sourceKind=v.source===exercise.source.replace(/\\r\\n?/g,'\\n')?'sample':'edited';$('source-origin').textContent='Restored fictional sample worksheet.';snapshot=next;clearGrade();renderPreview();updateState();"
  }[family];
  const view=family==="import"?"files":"workbooks";
  return "  const choice=()=>{const checked=$('choices').querySelector('input:checked');return checked?Number(checked.value):null;};\n"+
    "  const draftView=()=>['study','practice','quiz','"+view+"'].find(v=>$('tab-'+v).getAttribute('aria-selected')==='true')||'study';\n"+
    "  function readDraft(){\n"+prefix+"    return "+read+";\n  }\n"+
    "  function restoreDraft(s,v){\n"+
    "    const fail=m=>{throw Error(m);};const eqTree=x=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,eqTree(x[k])])):Array.isArray(x)?x.map(eqTree):x;\n"+
    "    const equal=(a,b)=>JSON.stringify(eqTree(a))===JSON.stringify(eqTree(b));\n"+
    "    const ordered=(value,keys)=>Object.fromEntries(keys.map(k=>[k,value[k]]));\n"+
    "    const checkValue=(el,value)=>{if(!el||typeof value!=='string'||el.maxLength>=0&&value.length>el.maxLength)fail('Saved text exceeds editor limit.');const copy=el.cloneNode(true);copy.value=value;if(copy.value!==value)fail('Saved value cannot be represented by this editor.');};\n"+
    "    const checkMap=(value,keys)=>{if(!equal(Object.keys(value).sort(),[...keys].sort()))fail('Saved editor fields changed.');for(const k of keys)checkValue($(k),value[k]);};\n"+
    "    const setMap=value=>{for(const [k,x] of Object.entries(value))$(k).value=x;};\n"+
    "    "+(fixed?"A.exercise(s.scenario,1,s.mode);":"A.exercise(s.lesson,s.scenario,1,s.mode);")+"\n"+
    "    "+before+"\n"+
    "    "+start+"\n"+
    "    "+apply+"\n"+
    "    if(v.quizChoice!==null)$('choices').querySelectorAll('input')[v.quizChoice].checked=true;\n"+
    "    $('tab-'+s.view).click();\n  }\n";
}

export function ordinaryControllerCandidate(family,s){
  const spec=ordinary[family];if(!spec)throw Error("Unsupported ordinary controller");
  if(family==="table")s=trackTableDraft(s);
  s=insertAfter(s,"  'use strict';\n",flag);
  const first=s.indexOf(spec.history),last=s.indexOf(spec.pass,first);
  if(first<0||last<first||s.indexOf(spec.history,first+spec.history.length)>=0||s.indexOf(spec.pass,last+spec.pass.length)>=0)
    throw Error("Unexpected released submission branch: "+family);
  const old=s.slice(first,last+spec.pass.length);
  s=exact(s,old,"if(reviewRequested){"+readyOrRefuse()+"personalReview.assessment("+spec.evidence+",grade);}else{"+old+"}");
  if(family==="table"){
    s=exact(s,spec.anchor,"    "+quizHook(spec)+"\n    if(!reviewRequested)quizChecks++; $('quiz-feedback').textContent");
  }else if(family==="chart"){
    s=exact(s,spec.anchor,"l=exercise.lesson;"+quizHook(spec)+"$('quiz-feedback').textContent=answer?");
  }else s=exact(s,spec.anchor,"    "+quizHook(spec)+"\n"+spec.anchor);
  const drafts=draftFamilies.includes(family);
  return tail(s,draftCode(family)+"  if(reviewRequested)import('"+bridge+"').then(m=>m.attachCurriculumPersonalReview({family:'"+family+"',engine:"+spec.engine+
    ",scenarios:window.CommonplaceExcelScenarios,selection:()=>({lesson:exercise.lesson.id,scenario:exercise.scenario.id,mode:exercise.mode"+(drafts?",view:draftView()":"")+"})"+(drafts?",draftController:{read:readDraft,restore:restoreDraft}":"")+"})).then(value=>{personalReview=value;}).catch(e=>{$('feedback').textContent='Local review unavailable: '+e.message;});");
}

export function sectionOneCandidate(s){
  s=insertAfter(s,"  const key='commonplace_excel_preview_v1';\n",flag);
  s=exact(s,"  function save(){try{localStorage.setItem(key,JSON.stringify(state));}catch(e){}}",
    "  function save(){if(reviewRequested)return;try{localStorage.setItem(key,JSON.stringify(state));}catch(e){}}");
  s=exact(s,"lessons:examples.guided(scenario,window.CommonplaceExcelGuidedLessons),resetWorksheet});",
    "lessons:examples.guided(scenario,window.CommonplaceExcelGuidedLessons),resetWorksheet,\n"+
    "    canStart:()=>!reviewRequested||!!personalReview?.available(),onStarted:id=>{if(reviewRequested)personalReview.guideStarted(id,scenario.id);},onAccepted:(action,done)=>{if(reviewRequested)personalReview.guideAccepted(action,done);}});");
  s=exact(s,"    lessons:examples.assessments(scenario,window.CommonplaceExcelAssessments),resetWorksheet,\n",
    "    lessons:examples.assessments(scenario,window.CommonplaceExcelAssessments),resetWorksheet,\n"+
    "    canSubmit:()=>!reviewRequested||!!personalReview?.available(),onSubmitted:(record,worksheet)=>{if(reviewRequested)personalReview.sectionAssessment(record,worksheet);},\n");
  s=exact(s,"    e.preventDefault();clearFeedback();let points=0;",
    "    e.preventDefault();\n"+
    "    if(reviewRequested){if(!personalReview?.available()){score.textContent='Local review not ready; retry explicitly.';score.classList.add('show');return;}\n"+
    "      const selected=questions.map(q=>['a','b','c'].indexOf(q.querySelector('input:checked')?.value));\n"+
    "      if(selected.some(i=>i<0))return;\n"+
    "      personalReview.quiz(selected,questions.map(q=>({question:q.querySelector('legend').textContent,choices:[...q.querySelectorAll('label.opt')].map(l=>l.textContent.trim())})));}\n"+
    "    clearFeedback();let points=0;");
  s=exact(s,"    scenarioStatus.textContent='Now using '+scenario.title+'. Earlier submitted attempts remain in the session history.';\n  });\n})();",
    "    scenarioStatus.textContent='Now using '+scenario.title+'. Earlier submitted attempts remain in the session history.';\n  });\n"+
    "  if(reviewRequested)import('"+bridge+"').then(m=>m.attachCurriculumPersonalReview({family:'section1',engine:window.CommonplaceExcelAssessment,scenarios:examples,\n"+
    "    assessmentLessons:window.CommonplaceExcelAssessments,guidedLessons:window.CommonplaceExcelGuidedLessons,guidedEngine:window.CommonplaceExcelGuided,\n"+
    "    selection:()=>({lesson:'section1-basics',scenario:scenario.id,mode:'independent'})})).then(value=>{personalReview=value;}).catch(e=>{scenarioStatus.textContent='Local review unavailable: '+e.message;});\n})();");
  return s;
}
export function sectionAssessmentCandidate(s){
  s=exact(s,"function mount({root,panel,simulator,lessons,resetWorksheet,prepare,onSubmitted})",
    "function mount({root,panel,simulator,lessons,resetWorksheet,prepare,onSubmitted,canSubmit})");
  s=exact(s,"      if(!active||!attempt)return;\n      const record=makeRecord(lesson,snapshot(root),{...attempt,submittedAt:new Date().toISOString()});",
    "      if(!active||!attempt)return;\n      if(canSubmit&&!canSubmit()){status.textContent='Local review not ready; finish the pending operation.';return;}\n"+
    "      const worksheet=snapshot(root),record=makeRecord(lesson,worksheet,{...attempt,submittedAt:new Date().toISOString()});");
  return exact(s,"onSubmitted?.(JSON.parse(JSON.stringify(record)));","onSubmitted?.(JSON.parse(JSON.stringify(record)),worksheet);");
}
export function sectionGuideCandidate(s){
  s=exact(s,"function mount({root,panel,simulator,lessons,resetWorksheet})","function mount({root,panel,simulator,lessons,resetWorksheet,canStart,onStarted,onAccepted})");
  s=insertAfter(s,"    function begin(){\n","      if(canStart&&!canStart()){feedback.textContent='Local review not ready; finish the pending operation.';return;}\n");
  s=insertAfter(s,"      session=createSession(lesson);active=true;","onStarted?.(lesson.id);");
  return insertAfter(s,"      if(session.accept(action)){\n","        onAccepted?.(action,session.done);\n");
}

export function queryControllerCandidate(s){
  s=insertAfter(s,"  'use strict';\n",flag+"  let queryAdapter=null;\n");
  s=exact(s,"    session=A.createSession($('scenario').value,1,$('mode').value);ex=session.exercise;",
    "    if(reviewRequested&&personalReview){queryAdapter=personalReview.querySession($('scenario').value,$('mode').value);session={exercise:queryAdapter.exercise(),save:queryAdapter.save,refresh:queryAdapter.refresh,state:queryAdapter.state,grade:queryAdapter.grade};}\n"+
    "    else{queryAdapter=null;session=A.createSession($('scenario').value,1,$('mode').value);}ex=session.exercise;");
  s=exact(s,"    attempts.push({context:ex.scenario.title,mode:ex.mode,score:grade.score,maxScore:grade.maxScore});\n    if(ex.mode==='independent'&&grade.passed)passed.add(ex.scenario.id);",
    "    if(reviewRequested){"+readyOrRefuse()+"if(!queryAdapter)return;const adapter=queryAdapter,input={text:$('source').value,draft:draft(),comparison:$('comparison').value};personalReview.queryAttempt(()=>adapter.assessment(input),grade);}\n"+
    "    else{attempts.push({context:ex.scenario.title,mode:ex.mode,score:grade.score,maxScore:grade.maxScore});if(ex.mode==='independent'&&grade.passed)passed.add(ex.scenario.id);}");
  s=insertAfter(s,"  $('quiz-check').addEventListener('click',()=>{\n",
    "    if(reviewRequested){"+readyOrRefuse("$('quiz-feedback')")+"if(!queryAdapter)return;const adapter=queryAdapter;\n"+
    "      const fields=[...$('questions').querySelectorAll('fieldset')],input={selectedChoices:fields.map(f=>{const r=f.querySelector('input:checked');return r?Number(r.value):null;}),displayedQuestions:fields.map((f,i)=>({question:f.querySelector('legend').textContent.slice(String(i+1).length+2),choices:[...f.querySelectorAll('label')].map(l=>l.textContent.trim())}))};personalReview.queryQuiz(()=>adapter.quiz(input));}\n");
  const old="      const file=E.createWorkbook(s,text,q,ex.scenario.id,ex.scenario.version,ex.mode);\n      const url=URL.createObjectURL(new Blob([file.bytes],{type:file.mime}));\n      const a=document.createElement('a');a.href=url;a.download=file.filename;document.body.append(a);\n      try{a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}";
  s=exact(s,old,"      const offer=file=>{const url=URL.createObjectURL(new Blob([file.bytes],{type:file.mime}));\n"+
    "        const a=document.createElement('a');a.href=url;a.download=file.filename;document.body.append(a);try{a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}};\n"+
    "      let file;if(reviewRequested){if(!personalReview?.available()||!queryAdapter)throw Error('Local review not ready.');file=queryAdapter.requestExport({text,draft:q,offer});}\n"+
    "      else{file=E.createWorkbook(s,text,q,ex.scenario.id,ex.scenario.version,ex.mode);offer(file);}");
  s=exact(s,"    exportAttempts.push({context:ex.scenario.title,mode:ex.mode,score:grade.score,maxScore:grade.maxScore});\n    if(ex.mode==='independent'&&grade.passed)exportPassed.add(ex.scenario.id);",
    "    if(reviewRequested){"+readyOrRefuse("out('feedback')")+"if(!queryAdapter)return;const adapter=queryAdapter,input={text,draft:q,answer:out('answer').value};personalReview.queryAttempt(()=>adapter.outputAssessment(input),grade);}\n"+
    "    else{exportAttempts.push({context:ex.scenario.title,mode:ex.mode,score:grade.score,maxScore:grade.maxScore});if(ex.mode==='independent'&&grade.passed)exportPassed.add(ex.scenario.id);}");
  return tail(s,queryDraftCode()+"  if(reviewRequested)import('"+bridge+"').then(m=>m.attachCurriculumPersonalReview({family:'query',engine:A,output:E,scenarios:S,selection:()=>({lesson:ex.lesson.id,scenario:ex.scenario.id,mode:ex.mode,view:draftView()}),draftController:{read:readDraft,restore:restoreDraft}})).then(value=>{personalReview=value;load();}).catch(e=>{$('feedback').textContent='Local review unavailable: '+e.message;});");
}

export function applyCurriculumReview(assets,app){
  const update=(name,fn)=>{
    const key=app+name,source=assets.get(key);if(!source)throw Error("Missing approved source "+name);
    assets.set(key,Buffer.from(fn(source.toString("utf8"))));
  };
  for(const family of CURRICULUM_FAMILIES)update("excel-"+family+"-page.js",s=>ordinaryControllerCandidate(family,s));
  update("Section_1_Study.html",sectionOneCandidate);
  update("excel-assessment.js",sectionAssessmentCandidate);
  update("excel-guided.js",sectionGuideCandidate);
  update("excel-query-page.js",queryControllerCandidate);
  applySection1DraftReview(assets,app);
}
