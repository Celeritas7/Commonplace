// R4-2H: generate candidate-only overlays of the exact approved source bytes.
// Called after the offline builder verifies every v6 file digest. No ordinary
// release or EA source file imports this code.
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
export function ordinaryControllerCandidate(family,s){
  const spec=ordinary[family];if(!spec)throw Error("Unsupported ordinary controller");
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
  return tail(s,"  if(reviewRequested)import('"+bridge+"').then(m=>m.attachCurriculumPersonalReview({family:'"+family+"',engine:"+spec.engine+
    ",scenarios:window.CommonplaceExcelScenarios,selection:()=>({lesson:exercise.lesson.id,scenario:exercise.scenario.id,mode:exercise.mode})})).then(value=>{personalReview=value;}).catch(e=>{$('feedback').textContent='Local review unavailable: '+e.message;});");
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
  return tail(s,"  if(reviewRequested)import('"+bridge+"').then(m=>m.attachCurriculumPersonalReview({family:'query',engine:A,output:E,scenarios:S,selection:()=>({lesson:ex.lesson.id,scenario:ex.scenario.id,mode:ex.mode})})).then(value=>{personalReview=value;load();}).catch(e=>{$('feedback').textContent='Local review unavailable: '+e.message;});");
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
}
