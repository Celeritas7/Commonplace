/* F1 preview page; no localStorage, account identifiers, network or database writes. */
(function(){
  'use strict';
  const E=window.CommonplaceExcelFormulaFoundations,S=window.CommonplaceExcelScenarios,W=window.CommonplaceExcelTutorials;
  const $=id=>document.getElementById('f1-'+id),inputs=[0,1,2].map(i=>$('value-'+i)),records=[],passed=new Set();
  const fillOptions=(el,items)=>{for(const item of items){const option=document.createElement('option');option.value=item.id;option.textContent=item.title;el.append(option);}};
  fillOptions($('scenario'),S.list());fillOptions($('lesson'),E.list());
  const workbookExamples=S.list();
  fillOptions($('workbook-scenario'),workbookExamples);
  $('workbook-scenario').value='current';$('workbook-scenario').disabled=false;
  $('scenario').value='general-office';$('lesson').value='sum';
  let ex;
  // Explicit, loopback-only integration review. Normal released sessions keep
  // their existing behavior, and a hosted origin can never enable this writer.
  const reviewRequested=location.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(location.hostname)&&new URLSearchParams(location.search).get('r4-review')==='1';
  let personalReview=null;
  const values=()=>inputs.map(x=>x.value);
  function feedback(text){$('feedback').textContent=text;}
  // UX-4A: guidance describes the existing evaluation; it never grades,
  // submits, changes inputs or creates another calculation.
  function updateCoach(state='pending'){
    const guided=ex.mode==='guided',coach=$('guided-coach'),hint=$('coach-hint');
    coach.hidden=!guided;
    $('coach-function').textContent=guided?ex.lesson.fn:'';
    $('coach-example').textContent=guided?ex.formula:'';
    const status=$('coach-status');
    for(const step of ['enter','apply','explore'])$('coach-'+step).removeAttribute('aria-current');
    if(!guided){
      hint.open=false;
      status.textContent='';
      delete status.dataset.state;
      return;
    }
    let step,message;
    if(state==='matched'){
      step='explore';message='Calculation matches this skill. Review B5, then try changing an input.';
    }else if(state==='different'){
      step='enter';message='Calculation ran, but it uses a different function from this skill.';
    }else if(state==='invalid'){
      step='enter';message='Review the formula and inputs, then apply again. The calculation feedback explains the problem.';
    }else if($('formula').value.trim()){
      step='apply';message='Apply the formula to see the current result.';
    }else{
      step='enter';message='Enter a formula in the B5 formula bar.';
    }
    $('coach-'+step).setAttribute('aria-current','step');
    status.dataset.state=state;
    if(status.textContent!==message)status.textContent=message;
  }
  // UX-4B: presentation only. A preview never indicates rubric correctness.
  // Only the existing explicit submission path supplies an assessment result.
  function assessmentState(state='pending',result){
    const independent=ex.mode==='independent',status=$('assessment-state');
    $('assessment-panel').classList.toggle('f1-independent-assessment',independent);
    $('assessment-title').hidden=!independent;
    $('preview-label').hidden=!independent;
    status.hidden=!independent;
    if(!independent){
      status.textContent='';
      delete status.dataset.state;
      return;
    }
    status.dataset.state=state;
    status.textContent=state==='submitted'
      ? (result.passed?'Submitted — all requirements met.':'Submitted — review the criteria below.')
      : state==='history-full'
        ? 'No new assessment recorded — session history is full.'
        : 'No current assessment displayed. Apply formula previews the calculation; submit to record a score.';
  }
  // UX-R2B: visual summary of the existing live feedback/result, not a
  // second live region or assessment. Preserve the active keyboard control.
  function submissionAck(state='',text=''){
    const ack=$('submission-ack');
    ack.textContent=text;
    ack.hidden=!state;
    if(!state){delete ack.dataset.state;return;}
    ack.dataset.state=state;
    const rect=ack.getBoundingClientRect();
    if(rect.top<0||rect.bottom>window.innerHeight)
      ack.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
  }
  // UX-R3A: one visual mirror of existing calculation feedback, never a
  // separate live region or a score. Move only this noninteractive node.
  const applyButton=$('apply'),editors=[$('formula'),...inputs];
  let applyOrigin=null;
  function clearPreview(){
    const ack=$('preview-ack');
    ack.hidden=true;ack.textContent='';delete ack.dataset.state;
  }
  function revealPreview(anchor){
    const ack=$('preview-ack');
    if(ack.hidden||!ack.getClientRects().length||!anchor.getClientRects().length)return;
    const a=anchor.getBoundingClientRect(),b=ack.getBoundingClientRect();
    const viewport=window.visualViewport;
    const top=(viewport?.offsetTop??0)+4,bottom=(viewport?.offsetTop??0)+(viewport?.height??window.innerHeight)-4;
    const start=Math.min(a.top,b.top),end=Math.max(a.bottom,b.bottom);
    // Scroll only enough to include both the action and its acknowledgement.
    // On an exceptionally short visual viewport, keep the editor/action
    // visible and leave normal document scrolling available.
    if(end-start<=bottom-top){
      if(start<top)window.scrollBy({top:Math.floor(start-top),behavior:'instant'});
      else if(end>bottom)window.scrollBy({top:Math.ceil(end-bottom),behavior:'instant'});
    }else if(a.top<top||a.bottom>bottom){
      anchor.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
    }
  }
  function showPreview(state,anchor,reveal=true){
    const ack=$('preview-ack');
    if(anchor===$('formula'))anchor.closest('.f1-formula-bar').append(ack);
    else if(inputs.includes(anchor))anchor.after(ack);
    else{
      anchor=applyButton;
      applyButton.closest('.f1-ribbon-commands').after(ack);
    }
    const prefix=state==='calculated'?'Calculation preview — ':'Calculation not completed — ';
    ack.textContent=prefix+$('feedback').textContent;
    ack.dataset.state=state;ack.hidden=false;
    if(reveal)revealPreview(anchor);
  }
  function currentEditor(){return editors.includes(document.activeElement)?document.activeElement:applyButton;}
  // A native implicit Enter activates the submit button with detail 0.
  // A pointer/touch click explicitly chooses the ribbon even in browsers
  // that do not focus clicked buttons. Do not intercept native submission.
  applyButton.addEventListener('click',event=>{
    applyOrigin=event.detail===0?currentEditor():applyButton;
  });
  function clearAssessment(){$('result').replaceChildren();assessmentState();submissionAck();clearPreview();}
  // UX-R3C: layout derives only from the existing rendered result string.
  // Never format, round, replace the output node or change worksheet data.
  function renderWorksheetResult(text){
    const wide=text.length>7,cell=$('result-cell');
    cell.toggleAttribute('data-wide',wide);
    cell.colSpan=wide?2:1;
    $('result-label').hidden=wide;
    $('expanded-result-label').hidden=!wide;
    $('output').textContent=text;
  }
  function invalidate(){
    // UX-6B: editing an already-pending worksheet must not repeatedly rewrite
    // identical live output/status text. Explicit calculation and submission
    // still announce their results through the existing regions.
    const output=$('output'),pending='Apply the formula to calculate the current values.';
    if(output.textContent!=='—')renderWorksheetResult('—');
    clearAssessment();
    if($('feedback').textContent!==pending)feedback(pending);
    updateCoach();
  }
  function reset(){inputs.forEach((x,i)=>x.value=ex.values[i]);$('formula').value='';$('coach-hint').open=false;invalidate();}
  // UX-5B: derive presentation from the same in-memory records and passed
  // set. Do not create attempts or infer completion from calculations.
  function updateProgress(){
    personalReview?.selectionChanged();
    const key=ex.scenario.id+'@'+ex.scenario.version+':',lessons=E.list();
    const completed=lessons.filter(l=>passed.has(key+l.id)).length;
    $('progress').textContent=completed+' / '+lessons.length+' independent formula skills passed for '+ex.scenario.title+' · '+records.length+' submitted tasks this session.';
    $('skill-progress').max=lessons.length;$('skill-progress').value=completed;
    const skills=lessons.map(l=>{
      const li=document.createElement('li'),name=document.createElement('strong'),status=document.createElement('span');
      const done=passed.has(key+l.id);
      li.dataset.skill=l.id;li.dataset.state=done?'passed':'pending';
      name.textContent=l.fn;status.textContent=done?'Passed':'Not yet passed';li.append(name,status);
      return li;
    });
    $('progress-skills').replaceChildren(...skills);
    const guided=records.filter(r=>r.mode==='guided').length,independent=records.filter(r=>r.mode==='independent').length;
    $('guided-count').textContent=guided;$('independent-count').textContent=independent;$('total-count').textContent=records.length;
    const latest=records.slice(-10).reverse();
    $('history-summary').textContent='Showing '+latest.length+' of '+records.length+' submissions · newest first.';
    $('history-empty').hidden=records.length!==0;
    $('history').start=records.length;
    $('history').replaceChildren();
    for(const r of latest){
      const li=document.createElement('li'),context=document.createElement('span'),mode=document.createElement('span'),score=document.createElement('strong');
      context.className='f1-history-context';context.textContent=r.scenario+' · '+r.lesson;
      mode.className='f1-history-mode';mode.textContent=r.mode==='guided'?'Guided':'Independent';
      score.className='f1-history-score';score.textContent=r.score+'/'+r.maxScore;
      li.append(context,document.createTextNode(' · '),mode,document.createTextNode(' · '),score);
      $('history').append(li);
    }
  }
  // Current quiz feedback only; no quiz records or accumulated completion.
  function conceptProgress(state='pending'){
    const status=$('concept-progress');
    status.dataset.state=state;
    status.textContent=state==='correct'?'Correct':state==='review'?'Review needed':'Not checked';
  }
  function renderStudyExample(s,formula){
    $('example-formula').textContent=formula;
    $('example-context').textContent=s.title+' · '+s.context;
    $('example-heading').textContent=s.heading;
    $('example-quantity').textContent=s.quantity;
    const rows=s.values.map((value,i)=>{
      const tr=document.createElement('tr'),cell=document.createElement('th');
      cell.scope='row';cell.textContent='B'+(i+2);tr.append(cell);
      for(const text of [s.labels[i],String(value)]){
        const td=document.createElement('td');td.textContent=text;tr.append(td);
      }
      return tr;
    });
    $('example-rows').replaceChildren(...rows);
    const result=E.evaluate(formula,s.values.map(String));
    const exampleText=result.error??String(result.result);
    $('example-result').toggleAttribute('data-wide',exampleText.length>7);
    $('example-result').textContent=exampleText;
    $('example-unit').textContent=result.fn==='COUNT'?'numeric cells':s.unit;
  }
  function start(mode){
    const s=S.list().find(x=>x.id===$('scenario').value);
    ex=E.exercise($('lesson').value,s.id,s.version,mode);
    $('context').textContent=ex.scenario.context;
    renderWorkbookLibrary();
    $('title').textContent=ex.lesson.title;
    $('mode').textContent=mode==='guided'?'Guided practice':'Independent self-assessment';
    $('concept').open=mode==='guided';
    $('explain').textContent=ex.lesson.concept;
    // Presentation only: use the original guided scenario, never the active
    // independent inputs or the learner's edited worksheet.
    renderStudyExample(s,ex.formula);
    const independent=mode==='independent';
    $('task-brief').classList.toggle('f1-independent-brief',independent);
    $('independent-context').hidden=!independent;
    $('independent-business').textContent=independent?s.context:'';
    $('independent-instructions').hidden=!independent;
    $('task').textContent=ex.instruction;
    $('heading').textContent=s.heading;$('quantity').textContent=s.quantity;
    s.labels.forEach((label,i)=>{$('label-'+i).textContent=label;inputs[i].setAttribute('aria-label','B'+(i+2)+', '+label);});
    $('question').textContent=ex.lesson.question;
    $('options').replaceChildren();
    ex.lesson.choices.forEach((choice,i)=>{
      const label=document.createElement('label'),input=document.createElement('input'),span=document.createElement('span');
      input.type='radio';input.name='f1-question';input.value=String(i);input.required=true;span.textContent=choice;label.append(input,span);$('options').append(label);
    });
    $('quiz-feedback').textContent='';conceptProgress();reset();updateProgress();
  }
  function selectedMode(){return ex?.mode??'guided';}
  $('scenario').addEventListener('change',()=>start(selectedMode()));$('lesson').addEventListener('change',()=>start(selectedMode()));
  $('guided').addEventListener('click',()=>start('guided'));$('independent').addEventListener('click',()=>start('independent'));
  $('reset').addEventListener('click',reset);
  inputs.forEach(x=>x.addEventListener('input',invalidate));$('formula').addEventListener('input',invalidate);
  // UX-R2A: an unfinished native number edit may expose value="" while
  // displaying invalid text. Do not normalize that state into a valid blank.
  function rejectBadNumber(){
    const index=inputs.findIndex(input=>input.validity.badInput);
    if(index===-1)return false;
    renderWorksheetResult('—');
    clearAssessment();
    feedback('Complete the number in B'+(index+2)+' or clear the cell, then try again. No assessment recorded.');
    updateCoach('invalid');
    return true;
  }
  // Native validation may prevent the Apply submit event entirely.
  // Keep its other validation rules intact (including min/max).
  inputs.forEach(input=>input.addEventListener('invalid',()=>{
    applyOrigin=null;
    if(input.validity.badInput){
      rejectBadNumber();
      const bad=inputs.find(cell=>cell.validity.badInput);
      showPreview('refused',bad,false);
      // Native validation still selects/focuses the first invalid control.
      // Reveal the adjacent message after that default action, without
      // stealing focus from a different invalid field or a later action.
      requestAnimationFrame(()=>{
        const ack=$('preview-ack');
        if(document.activeElement===bad&&ack.dataset.state==='refused'&&ack.parentNode===bad.parentNode)
          revealPreview(bad);
      });
    }else if(!inputs.some(cell=>cell.validity.badInput))clearPreview();
  }));
  function apply(){
    try{
      const r=E.evaluate($('formula').value,values());
      renderWorksheetResult(r.error??String(r.result));
      const unit=r.fn==='COUNT'?'numeric cells':ex.scenario.unit;
      feedback(r.error?'AVERAGE requires at least one numeric cell.':r.fn+' returned '+r.result+' '+unit+'.');
      updateCoach(r.error?'invalid':r.fn===ex.lesson.fn?'matched':'different');
      return !r.error;
    }catch(e){renderWorksheetResult('—');feedback(e.message);updateCoach('invalid');return false;}
  }
  $('form').addEventListener('submit',e=>{
    e.preventDefault();
    const anchor=applyOrigin||currentEditor();applyOrigin=null;
    if(rejectBadNumber()){
      showPreview('refused',anchor);return;
    }
    clearAssessment();
    showPreview(apply()?'calculated':'invalid',anchor);
  });
  $('submit').addEventListener('click',()=>{
    applyOrigin=null;clearPreview();
    if(rejectBadNumber()){
      submissionAck('refused','Not recorded — correct the incomplete number.');
      return;
    }
    if(reviewRequested&&!personalReview?.available()){feedback('Local study review is not ready, or a save needs attention.');return;}
    if(!reviewRequested&&records.length>=100){
      clearAssessment();
      feedback('Session history is full. Earlier submissions are kept; reload only when you are finished reviewing.');
      assessmentState('history-full');
      submissionAck('refused','Not recorded — session history is full.');
      return;
    }
    apply();const r=E.grade(ex,$('formula').value,values());
    if(reviewRequested){
      personalReview.submitAssessment({lesson:ex.lesson.id,scenario:ex.scenario.id,mode:ex.mode,values:values(),formula:$('formula').value});
    }else{
      records.push({scenario:ex.scenario.title,lesson:ex.lesson.title,mode:ex.mode,score:r.score,maxScore:r.maxScore});
      if(ex.mode==='independent'&&r.passed)passed.add(ex.scenario.id+'@'+ex.scenario.version+':'+ex.lesson.id);
    }
    const title=document.createElement('strong'),list=document.createElement('ul');
    title.textContent='Task score: '+r.score+' / '+r.maxScore;list.className='result-list';
    for(const c of r.criteria){const li=document.createElement('li');li.className=c.passed?'correct':'review';li.textContent=(c.passed?'Correct: ':'Review: ')+c.label;list.append(li);}
    $('result').replaceChildren(title,list);assessmentState('submitted',r);updateProgress();
    submissionAck(r.passed?'passed':'review',(reviewRequested?'Evaluated (see local save status): ':'Recorded: ')+r.score+' / '+r.maxScore+(r.passed?' — all requirements met.':' — review the criteria.'));
  });
  $('quiz').addEventListener('change',()=>{$('quiz-feedback').textContent='';conceptProgress();});
  $('quiz').addEventListener('submit',e=>{
    e.preventDefault();const selected=$('options').querySelector('input:checked');
    if(!selected)return;
    if(reviewRequested&&!personalReview?.available()){$('quiz-feedback').textContent='Local study review is not ready, or a save needs attention.';return;}
    if(reviewRequested)personalReview.submitQuiz({lesson:ex.lesson.id,scenario:ex.scenario.id,mode:ex.mode,selectedChoice:Number(selected.value)});
    const correct=Number(selected.value)===ex.lesson.answer;
    $('quiz-feedback').textContent=(correct?'Correct. ':'Review. ')+ex.lesson.explanation;
    conceptProgress(correct?'correct':'review');
  });
  // UX-5A: browsing workbook examples is presentation state only.
  // The current-example option follows the applied lesson; explicit choices
  // remain local to this page session and never call start() or reset().
  function workbookExample(){
    const choice=$('workbook-scenario').value;
    const s=choice==='current'?ex.scenario:workbookExamples.find(x=>x.id===choice);
    if(!s)throw Error('Choose an available workbook example.');
    return s;
  }
  function renderWorkbookLibrary(){
    $('workbook-lesson-context').textContent=ex.scenario.title+' · '+ex.scenario.unit;
    $('download-status').textContent='';
    $('workbook-solutions').open=false;
    for(const id of ['workbook-context','workbook-situation','workbook-version','practice-filename','solution-filename'])$(id).textContent='';
    $('download').disabled=$('solution').disabled=true;
    try{
      const s=workbookExample();
      const practice=W.buildFormulaModel(s.id,s.version,'practice');
      const solution=W.buildFormulaModel(s.id,s.version,'solution');
      $('workbook-context').textContent=s.title+' · '+s.unit;
      $('workbook-situation').textContent=s.context;
      $('workbook-version').textContent='Scenario version '+s.version+' · F1 formula foundations 1 · '+practice.sheets.length+' sheets';
      $('practice-filename').textContent=practice.filename;
      $('solution-filename').textContent=solution.filename;
      $('download').disabled=$('solution').disabled=false;
    }catch(e){$('download-status').textContent='Workbook details could not be prepared. '+e.message;}
  }
  $('workbook-scenario').addEventListener('change',renderWorkbookLibrary);
  function download(kind){
    try{
      const s=workbookExample();
      const file=W.createFormulaWorkbook(s.id,s.version,kind);
      const url=URL.createObjectURL(new Blob([file.bytes],{type:file.mime})),a=document.createElement('a');
      a.href=url;a.download=file.filename;document.body.append(a);
      try{a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
      $('download-status').textContent='Prepared '+file.filename+'. Open it from your browser downloads.';
    }catch(e){$('download-status').textContent='Workbook could not be prepared. '+e.message;}
  }
  $('download').addEventListener('click',()=>download('practice'));$('solution').addEventListener('click',()=>download('solution'));
  start('guided');
  if(reviewRequested){
    const selection=()=>({lesson:ex.lesson.id,scenario:ex.scenario.id,mode:ex.mode,view:['study','practice','quiz','workbooks'].find(v=>$('tab-'+v).getAttribute('aria-selected')==='true')||'study'});
    const readDraft=()=>{
      if(inputs.some(input=>input.validity.badInput))throw Error('Complete or clear the unfinished numeric input before saving.');
      const checked=$('options').querySelector('input:checked');
      return {values:values(),formula:$('formula').value,quizChoice:checked?Number(checked.value):null};
    };
    function restore(s,state){
      // Validate everything before changing the real editor; a native number
      // control must be able to represent each exact original input.
      E.exercise(s.lesson,s.scenario,1,s.mode);
      if(state){
        state.values.forEach((value,i)=>{
          const probe=inputs[i].cloneNode();probe.value=value;
          if(probe.value!==value)throw Error('Saved number cannot be represented by this controller.');
        });
        if($('formula').maxLength>=0&&state.formula.length>$('formula').maxLength)throw Error('Saved formula exceeds the editor limit.');
      }
      $('scenario').value=s.scenario;$('lesson').value=s.lesson;start(s.mode);
      if(state){inputs.forEach((input,i)=>{input.value=state.values[i];});$('formula').value=state.formula;
        if(state.quizChoice!==null)$('options').querySelectorAll('input')[state.quizChoice].checked=true;
        invalidate();
      }
      $('tab-'+s.view).click();
    }
    import('../../platform/learning-records/released-personal-study.mjs').then(m=>m.attachReleasedPersonalStudy({family:'f1',engine:E,scenarios:S,selection,readDraft,restore}))
      .then(value=>{personalReview=value;}).catch(error=>feedback('Local review unavailable; no durable submission enabled. '+error.message));
  }
})();
