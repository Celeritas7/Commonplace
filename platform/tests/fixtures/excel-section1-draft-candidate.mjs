// R4-2K. Add draft methods only after the exact released source was verified.
// This fixture never changes released files or attaches to ordinary site pages.
const exact=(s,a,b)=>{if(s.split(a).length!==2)throw Error("Section 1 draft overlay context changed: "+a.slice(0,100));return s.replace(a,()=>b);};
const before=(s,a,b)=>exact(s,a,b+a);
export function section1OperationsDraftCandidate(s){
  return exact(s,"    return {execute,edit,reset};",String.raw`    function readDraft(){return clipboard?{source:address(clipboard.source),value:clipboard.value,format:[...clipboard.format],cut:clipboard.cut}:null;}
    function prepareDraft(v){
      const source=v===null?null:cells.find(c=>address(c)===v.source);
      if(v!==null&&(!source||protectedCell(source)))throw Error('Saved worksheet clipboard source changed.');
      const next=v===null?null:{source,value:v.value,format:[...v.format],cut:v.cut};
      return ()=>{clearCut();clipboard=next;if(clipboard?.cut)clipboard.source.classList.add('excel-cut-source');};
    }
    return {execute,edit,reset,readDraft,prepareDraft};`);
}
export function section1RibbonDraftCandidate(s){
  return exact(s,"    return {select,refresh,showTab:tab=>",String.raw`    const draftFormats=['excel-bold','excel-border','excel-fill','excel-wrap','excel-left','excel-center','excel-right'];
    function readDraft(){
      if(cells.some(c=>c.querySelector('input')?.validity.badInput))throw Error('Complete or clear unfinished numeric input before saving this worksheet.');
      return {cells:Object.fromEntries(cells.map(c=>[c.dataset.cell,{value:c.querySelector('input')?.value??(c.querySelector('output')?.textContent??c.textContent),formats:draftFormats.filter(f=>c.classList.contains(f))}])),
        formula:formula.value,selected:selected.dataset.cell,ribbon:catalog[activeTab].tab,editValue:cellValue.value,clipboard:operations.readDraft()};
    }
    function prepareDraft(v){
      const check=(el,value)=>{const copy=el.cloneNode(true);copy.value=value;if(copy.value!==value)throw Error('Saved Section 1 text cannot be represented by this editor.');};
      for(const c of cells){const input=c.querySelector('input');if(input)check(input,v.cells[c.dataset.cell].value);}
      check(formula,v.formula);check(cellValue,v.editValue);
      const nextTab=catalog.findIndex(x=>x.tab===v.ribbon);
      if(nextTab<0||!cells.some(c=>c.dataset.cell===v.selected))throw Error('Saved worksheet position changed.');
      if(v.cells.B5.value!=='—'){
        if(global.CommonplaceExcelFormulaSyntax.parse(v.formula)?.fn!=='SUM')throw Error('Saved SUM result has no valid formula.');
        const total=['B2','B3','B4'].reduce((n,id)=>n+(v.cells[id].value===''?0:Number(v.cells[id].value)),0);
        if(!Number.isFinite(total)||String(Number(total.toPrecision(15)))!==v.cells.B5.value)throw Error('Saved SUM result cannot be reproduced.');
      }
      const clipboard=operations.prepareDraft(v.clipboard);
      return ()=>{
        for(const c of cells){
          const item=v.cells[c.dataset.cell],input=c.querySelector('input'),out=c.querySelector('output');
          if(input)input.value=item.value;else if(out)out.textContent=item.value;else{c.textContent=item.value;c.setAttribute('aria-label',c.dataset.cell+', '+(item.value||'blank'));}
          draftFormats.forEach(f=>c.classList.toggle(f,item.formats.includes(f)));
        }
        formula.value=v.formula;clipboard();showTab(nextTab);select(v.selected);cellValue.value=v.editValue;
      };
    }
    return {readDraft,prepareDraft,select,refresh,showTab:tab=>`);
}
export function section1GuideDraftCandidate(s){
  return exact(s,"    return {get active(){return active;},get session(){return session;},setLessons(next)",String.raw`    function readDraft(){return {lesson:lesson.id,actions:session?lesson.steps.slice(0,session.index).map(s=>JSON.parse(JSON.stringify(s.expect))):null};}
    function prepareDraft(v,nextLessons){
      const nextLesson=nextLessons.find(l=>l.id===v.lesson);if(!nextLesson)throw Error('Saved guided lesson changed.');
      const nextSession=v.actions===null?null:createSession(nextLesson);
      for(const action of v.actions??[])if(!nextSession.accept(action))throw Error('Saved guide cannot be reconstructed.');
      if(nextSession&&nextSession.index!==v.actions.length)throw Error('Saved guide index changed.');
      return ()=>{clearHighlights();lessons=nextLessons;lesson=nextLesson;session=nextSession;active=!!session&&!session.done;populate();picker.value=lesson.id;feedback.textContent='Saved guided position restored. No completion was recorded by loading.';render();};
    }
    return {readDraft,prepareDraft,get active(){return active;},get session(){return session;},setLessons(next)`);
}
export function section1AssessmentDraftCandidate(s){
  return exact(s,"    return {get active(){return active;},get records(){return JSON.parse(JSON.stringify(records));},setLessons(next)",String.raw`    function readDraft(){return {lesson:lesson.id,attempt:active?JSON.parse(JSON.stringify(attempt)):null};}
    function prepareDraft(v,nextLessons){
      const nextLesson=nextLessons.find(l=>l.id===v.lesson&&l.version===1);if(!nextLesson)throw Error('Saved assessment changed.');
      const nextAttempt=v.attempt===null?null:JSON.parse(JSON.stringify(v.attempt));
      return ()=>{lessons=nextLessons;lesson=nextLesson;attempt=nextAttempt;active=!!attempt;last=null;populate();picker.value=lesson.id;status.textContent=active?'Unsubmitted assessment restored. Submit explicitly when ready.':'Worksheet restored. No assessment was submitted.';render();};
    }
    return {readDraft,prepareDraft,get active(){return active;},get records(){return JSON.parse(JSON.stringify(records));},setLessons(next)`);
}
export function section1PageDraftCandidate(s){
  s=before(s,"  if(reviewRequested)import('../../platform/learning-records/curriculum-personal-review.mjs')",String.raw`  const draftView=()=>['study','practice','quiz','workbooks'].find(v=>document.getElementById('s1-mode-'+v).getAttribute('aria-selected')==='true')||'study';
  function readDraft(){
    if(picker.value!==scenario.id)throw Error('Apply or reselect the active professional example before saving.');
    return {worksheet:simulator.readDraft(),guide:guided.readDraft(),assessment:assessment.readDraft(),
      quizChoices:questions.map(q=>{const i=q.querySelector('input:checked');return i?['a','b','c'].indexOf(i.value):null;})};
  }
  function restoreDraft(s,v){
    const next=examples.select(s.scenario);
    // Every check and native session reconstruction finishes before reset.
    const writeSheet=simulator.prepareDraft(v.worksheet),writeGuide=guided.prepareDraft(v.guide,examples.guided(next,window.CommonplaceExcelGuidedLessons)),
      writeAssessment=assessment.prepareDraft(v.assessment,examples.assessments(next,window.CommonplaceExcelAssessments)),
      writeBridge=personalReview.prepareSection1Restore(s.scenario,v.guide,v.assessment.lesson);
    scenario=next;picker.value=next.id;resetWorksheet();renderScenarioText();quiz.reset();clearFeedback();
    writeSheet();writeAssessment();writeGuide();writeBridge();
    questions.forEach((q,i)=>{if(v.quizChoices[i]!==null)q.querySelectorAll('input')[v.quizChoices[i]].checked=true;});
    tutorials?.refresh();feedback.textContent='Saved worksheet restored. No assessment was submitted.';
    scenarioStatus.textContent='Restored '+scenario.title+'. Existing saved history is unchanged.';
    document.getElementById('s1-mode-'+s.view).click();
  }
`);
  return exact(s,"    selection:()=>({lesson:'section1-basics',scenario:scenario.id,mode:'independent'})}",
    "    selection:()=>({lesson:'section1-basics',scenario:scenario.id,mode:'independent',view:draftView()}),draftController:{read:readDraft,restore:restoreDraft}}");
}
export function applySection1DraftReview(assets,app){
  for(const [file,fn] of [["excel-operations.js",section1OperationsDraftCandidate],["excel-practice-ribbon.js",section1RibbonDraftCandidate],
    ["excel-guided.js",section1GuideDraftCandidate],["excel-assessment.js",section1AssessmentDraftCandidate],["Section_1_Study.html",section1PageDraftCandidate]]){
    const path=app+file,source=assets.get(path);if(!source)throw Error("Missing Section 1 draft candidate source "+file);
    assets.set(path,Buffer.from(fn(source.toString('utf8'))));
  }
}
