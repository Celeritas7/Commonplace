/* F6D: session-only query workspace and separate concept quiz. */
(function(){
  'use strict';
  const A=window.CommonplaceExcelQueryFoundations,S=window.CommonplaceExcelScenarios,E=window.CommonplaceExcelQueryOutput;
  const $=id=>document.getElementById('f6d-'+id),make=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n;};
  const scenarios=S.list(),attempts=[],passed=new Set();
  const quiz=[
    {q:'The source changes after a query was created. What does Refresh use?',choices:['The saved applied steps','Only the last displayed results','Unapplied draft settings'],correct:0,explanation:'Refresh reruns the saved instructions against the current source.'},
    {q:'The Amount column is missing. What should this practice do?',choices:['Replace the last result with zeros','Keep the last successful result, mark it stale and report the error','Silently remove the Amount step'],correct:1,explanation:'A failed refresh must not masquerade as a successful result.'},
    {q:'Why does an invalid Amount in an excluded group still cause an error?',choices:['The filter changes the source','All source values are always Text','The saved type conversion runs before filtering'],correct:2,explanation:'The ordered conversion step checks retained source records before the filter.'}
  ];
  let session,ex,exportedSnapshot=null;
  const exportAttempts=[],exportPassed=new Set(),out=id=>document.getElementById("f6e-"+id);
  function opt(select,value,label){const o=make('option',label);o.value=value;select.append(o);}
  scenarios.forEach(s=>opt($('scenario'),s.id,s.title));
  function draft(){return A.recipe($('delimiter').value,{trim:$('trim').value==='yes',removeBlank:$('blank').value==='yes',
    units:$('units').value,amount:$('amount').value,group:$('group').value==='target'?ex.group:null,projection:$('projection').value});}
  function descriptions(q){
    if(!q)return ['No saved instructions yet.'];
    const o=q.options,delimiter=q.delimiter===','?'Comma':q.delimiter===';'?'Semicolon':'Tab';
    return ['Import · '+delimiter+' · first row as headers',
      'Trim · '+(o.trim?'Description and Group':'skipped'),
      'Remove blank rows · '+(o.removeBlank?'enabled':'skipped'),
      'Assign types · Code / Description / Group Text; Units '+o.units+'; Amount '+o.amount,
      'Filter · '+(o.group===null?'all groups':'Group = '+o.group),
      'Keep columns · '+(o.projection==='report'?'Code, Description, Amount':'all five columns')];
  }
  function steps(el,q){el.replaceChildren(...descriptions(q).map(text=>make('li',text)));}
  function table(el,result){
    el.replaceChildren();
    if(!result){el.append(make('caption','No successful result yet'));return;}
    el.append(make('caption',result.rowCount+' rows · '+result.columnCount+' columns'));
    const thead=make('thead',''),head=make('tr','');thead.append(head);el.append(thead);
    for(const column of ['Source row',...result.columns]){const th=make('th',column);th.scope='col';head.append(th);}
    const tbody=make('tbody','');el.append(tbody);
    result.rows.forEach((row,i)=>{const tr=make('tr','');tbody.append(tr);
      const th=make('th',String(result.sourceRows[i]));th.scope='row';tr.append(th);
      for(const value of row)tr.append(make('td',value===null?'blank (null)':value===''?'empty text':String(value)));
    });
  }
  function clearExportGrade(){out('feedback').textContent='';out('criteria').replaceChildren();}
  function clearGrade(){$('feedback').textContent='';$('criteria').replaceChildren();clearExportGrade();}
  function update(){
    const q=draft(),s=session.state($('source').value,q);
    steps($('draft-steps'),q);steps($('saved-steps'),s.saved);
    $('draft-status').textContent=!s.saved?'Create a query to save these instructions.':s.unsaved?'Draft differs from the saved query. Refresh still uses the saved steps.':'Draft and saved query match.';
    $('freshness').textContent=!s.last?'No result yet.':s.fresh?'Result is current for the saved query.':'Result is out of date. Last successful output retained.';
    $('freshness').classList.toggle('review',!!s.last&&!s.fresh);
    $('error').textContent=s.error||'';
    $('counts').textContent=s.last?'Original: '+s.original.rowCount+' rows · last successful: '+s.last.rowCount+' rows · difference: '+(s.rowDelta>0?'+':'')+s.rowDelta:'Create a query to see both result snapshots.';
    table($('original-result'),s.original);table($('last-result'),s.last);
    $('refresh').disabled=!s.saved;$('submit').disabled=!s.last||attempts.length>=100;
    updateExport(s);
  }
  function history(){
    $('progress').textContent='Independent contexts passed: '+passed.size+' / 5 · '+attempts.length+' / 100 session submissions'+(attempts.length>=100?' (history full; no earlier attempts removed)':'');
    $('history').replaceChildren(...attempts.slice().reverse().map(a=>make('li',a.context+' · '+a.mode+' · '+a.score+'/'+a.maxScore)));
  }
  function exportHistory(){
    out('progress').textContent='Independent export contexts passed: '+exportPassed.size+' / 5 · '+exportAttempts.length+' / 100 session submissions'+(exportAttempts.length>=100?' (history full; no earlier submissions removed)':'');
    out('history').replaceChildren(...exportAttempts.slice().reverse().map(a=>make('li',a.context+' · '+a.mode+' · '+a.score+'/'+a.maxScore)));
  }
  function updateExport(s){
    const ready=E.readiness(s);
    out('readiness').textContent=ready.reason;out('readiness').classList.toggle('review',!ready.ready);
    out('download').disabled=!ready.ready;
    out('preview').textContent=s.last?'Last successful output: '+s.last.rowCount+' rows · '+s.last.columnCount+' columns ('+s.last.columns.join(', ')+').':'';
    if(!ready.ready||exportedSnapshot!==s.last){exportedSnapshot=null;out('download-status').textContent='';}
    out('check').disabled=!s.last||exportAttempts.length>=100;
  }
  function resetQuiz(){for(const input of $('questions').querySelectorAll('input'))input.checked=false;$('quiz-feedback').textContent='';}
  function load(){
    session=A.createSession($('scenario').value,1,$('mode').value);ex=session.exercise;
    const guided=ex.mode==='guided';
    $('context').textContent=ex.scenario.title+' · '+(guided?'Guided':'Independent')+' · fictional register · dataset '+ex.dataset.id+'@1';
    $('task').textContent='Create a query from the original '+(ex.delimiter===','?'comma':'semicolon')+' sample. Trim Description and Group, remove wholly blank rows, keep codes as Text, convert Units to Whole number and Amount to Decimal number, filter Group to “'+ex.group+'”, and keep Code, Description, Amount. Refresh the revised sample, exercise both failed refreshes, restore and refresh, then compare.';
    $('hint').hidden=!guided;
    $('mode-note').textContent=guided?'Settings are prefilled for guided practice. Inspect them before creating the query.':'Choose the settings yourself. Use the same saved query throughout the source changes.';
    $('source').value=ex.original;$('delimiter').value=guided?ex.delimiter:',';
    $('trim').value=$('blank').value=guided?'yes':'no';
    $('units').value=guided?'whole':'text';$('amount').value=guided?'decimal':'text';
    $('group').replaceChildren();opt($('group'),'all','All groups');opt($('group'),'target',ex.group);
    $('group').value=guided?'target':'all';$('projection').value=guided?'report':'all';
    $('comparison').value='';$('file-status').textContent='';exportedSnapshot=null;out('answer').value='';out('download-status').textContent='';clearGrade();resetQuiz();update();history();exportHistory();
  }
  $('load').addEventListener('click',load);
  for(const key of ['original','updated','missing','invalid'])$(''+key+'-source').addEventListener('click',()=>{$('source').value=ex[key];clearGrade();update();});
  for(const id of ['source','delimiter','trim','blank','units','amount','group','projection']){
    $(id).addEventListener(id==='source'?'input':'change',()=>{clearGrade();update();});
  }
  $('comparison').addEventListener('change',clearGrade);
  $('create').addEventListener('click',()=>{clearGrade();session.save(draft(),$('source').value);update();});
  $('refresh').addEventListener('click',()=>{clearGrade();session.refresh($('source').value);update();});
  $('submit').addEventListener('click',()=>{
    if(attempts.length>=100)return;
    const grade=session.grade($('source').value,draft(),$('comparison').value);
    attempts.push({context:ex.scenario.title,mode:ex.mode,score:grade.score,maxScore:grade.maxScore});
    if(ex.mode==='independent'&&grade.passed)passed.add(ex.scenario.id);
    $('feedback').textContent=grade.score+'/'+grade.maxScore+(grade.passed?' · All practice criteria passed.':' · Review the checks below.');
    $('criteria').replaceChildren(...grade.criteria.map(item=>make('li',(item.passed?'PASS · ':'Review · ')+item.label)));
    history();update();
  });
  quiz.forEach((item,index)=>{
    const field=make('fieldset','');field.append(make('legend',(index+1)+'. '+item.q));
    item.choices.forEach((choice,i)=>{const label=make('label',''),radio=document.createElement('input');radio.type='radio';radio.name='f6d-question-'+index;radio.value=String(i);label.append(radio,make('span',choice));field.append(label);});
    $('questions').append(field);
  });
  $('quiz-check').addEventListener('click',()=>{
    let score=0;const messages=[];
    quiz.forEach((item,i)=>{const answer=$('questions').querySelector('input[name="f6d-question-'+i+'"]:checked');
      if(answer&&Number(answer.value)===item.correct)score++;messages.push((i+1)+'. '+item.explanation);});
    $('quiz-feedback').textContent=score+'/'+quiz.length+' · '+messages.join(' ');
  });
  for(const key of ['original','updated','missing','invalid'])$('file-'+key).addEventListener('click',()=>{
    const url=URL.createObjectURL(new Blob([ex[key]],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download='Commonplace-Excel-'+ex.scenario.id+'-v1-F6D-'+ex.mode+'-'+key+'.csv';
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
    $('file-status').textContent='Requested fictional '+key+' source CSV.';
  });
  out('answer').addEventListener('change',clearExportGrade);
  out('download').addEventListener('click',()=>{
    clearExportGrade();
    const q=draft(),text=$('source').value,s=session.state(text,q);
    try{
      const file=E.createWorkbook(s,text,q,ex.scenario.id,ex.scenario.version,ex.mode);
      const url=URL.createObjectURL(new Blob([file.bytes],{type:file.mime}));
      const a=document.createElement('a');a.href=url;a.download=file.filename;document.body.append(a);
      try{a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
      exportedSnapshot=s.last;out('download-status').textContent='Requested '+file.filename+' · '+file.rowCount+' rows. Check your browser downloads.';
    }catch(error){exportedSnapshot=null;out('download-status').textContent='Could not prepare export. '+error.message;}
  });
  out('check').addEventListener('click',()=>{
    if(exportAttempts.length>=100)return;
    const q=draft(),text=$('source').value,s=session.state(text,q);
    const grade=E.grade(s,text,q,ex.scenario.id,ex.scenario.version,ex.mode,exportedSnapshot,out('answer').value);
    exportAttempts.push({context:ex.scenario.title,mode:ex.mode,score:grade.score,maxScore:grade.maxScore});
    if(ex.mode==='independent'&&grade.passed)exportPassed.add(ex.scenario.id);
    out('feedback').textContent=grade.score+'/'+grade.maxScore+(grade.passed?' · All export criteria passed.':' · Review the checks below.');
    out('criteria').replaceChildren(...grade.criteria.map(item=>make('li',(item.passed?'PASS · ':'Review · ')+item.label)));
    out('check').disabled=exportAttempts.length>=100;exportHistory();
  });
  const tabs=['study','practice','quiz','files'].map(id=>$('tab-'+id));
  const panes=['study','practice-view','quiz-view','files'].map(id=>$(id));
  $('workspace-modes').setAttribute('role','tablist');
  tabs.forEach((tab,i)=>{tab.setAttribute('role','tab');tab.setAttribute('aria-controls',panes[i].id);
    panes[i].setAttribute('role','tabpanel');panes[i].setAttribute('aria-labelledby',tab.id);});
  function activate(index,focus){
    tabs.forEach((tab,i)=>{tab.setAttribute('aria-selected',String(i===index));tab.tabIndex=i===index?0:-1;panes[i].hidden=i!==index;});
    if(focus)tabs[index].focus();
  }
  function fromHash(){const target=document.getElementById(location.hash.slice(1));const index=panes.findIndex(p=>target&&(p===target||p.contains(target)));activate(index<0?0:index,false);}
  function select(index,focus){const hash='#'+panes[index].id;if(location.hash!==hash)historyPush(hash);activate(index,focus);}
  function historyPush(hash){try{window.history.pushState(null,'',hash);}catch{location.hash=hash;}}
  tabs.forEach((tab,i)=>{
    tab.addEventListener('click',e=>{if(e.ctrlKey||e.altKey||e.shiftKey||e.metaKey)return;e.preventDefault();select(i,e.detail===0);});
    tab.addEventListener('keydown',e=>{if(e.ctrlKey||e.altKey||e.shiftKey||e.metaKey)return;let next;
      if(e.key==='ArrowRight')next=(i+1)%4;else if(e.key==='ArrowLeft')next=(i+3)%4;else if(e.key==='Home')next=0;else if(e.key==='End')next=3;
      else if(e.key===' '||e.key==='Enter')next=i;else return;e.preventDefault();select(next,true);});
  });
  document.querySelectorAll('[data-f6d-view]').forEach(link=>link.addEventListener('click',e=>{if(e.ctrlKey||e.altKey||e.shiftKey||e.metaKey)return;e.preventDefault();select(Number(link.dataset.f6dView),true);}));
  window.addEventListener('hashchange',fromHash);window.addEventListener('popstate',fromHash);window.addEventListener('pageshow',fromHash);
  load();fromHash();
})();
