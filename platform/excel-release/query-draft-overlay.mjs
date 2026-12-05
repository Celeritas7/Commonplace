// R4-2K: source-overlay code for the shared F6D/F6E workspace only.
export function queryDraftCode(){return `
  const draftView=()=>['study','practice','quiz','files'].find(v=>$('tab-'+v).getAttribute('aria-selected')==='true')||'study';
  function readDraft(){
    if(!queryAdapter)throw Error('Query review is not ready.');
    if($('scenario').value!==ex.scenario.id||$('mode').value!==ex.mode)throw Error('Choose the active context and mode before saving this worksheet.');
    const text=$('source').value,q=draft();
    const quizChoices=[...$('questions').querySelectorAll('fieldset')].map(f=>{const input=f.querySelector('input:checked');return input?Number(input.value):null;});
    return {text,draft:q,...queryAdapter.checkpoint({text,draft:q}),comparison:$('comparison').value,quizChoices,answer:out('answer').value};
  }
  function restoreDraft(s,v){
    const tree=x=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,tree(x[k])])):Array.isArray(x)?x.map(tree):x;
    const equal=(a,b)=>JSON.stringify(tree(a))===JSON.stringify(tree(b));
    const checkValue=(el,value)=>{const copy=el.cloneNode(true);copy.value=value;if(copy.value!==value)throw Error('Saved query input cannot be represented by this editor.');};
    // All native replay and DOM representability checks happen before load().
    const next=personalReview.querySession(s.scenario,s.mode,v),example=next.exercise();
    const recipe=A.recipe(v.draft.delimiter,v.draft.options),o=recipe.options;
    if(!equal(recipe,v.draft)||o.group!==null&&o.group!==example.group)throw Error('Saved query controls do not match this context.');
    const controls={delimiter:recipe.delimiter,trim:o.trim?'yes':'no',blank:o.removeBlank?'yes':'no',units:o.units,amount:o.amount,group:o.group===null?'all':'target',projection:o.projection};
    checkValue($('source'),v.text);checkValue($('comparison'),v.comparison);checkValue(out('answer'),v.answer);
    for(const [key,value] of Object.entries(controls))checkValue($(key),value);
    $('scenario').value=s.scenario;$('mode').value=s.mode;load();
    queryAdapter=next;session={exercise:next.exercise(),save:next.save,refresh:next.refresh,state:next.state,grade:next.grade};ex=session.exercise;
    $('source').value=v.text;for(const [key,value] of Object.entries(controls))$(key).value=value;
    $('comparison').value=v.comparison;out('answer').value=v.answer;
    const fields=[...$('questions').querySelectorAll('fieldset')];v.quizChoices.forEach((choice,i)=>{if(choice!==null)fields[i].querySelectorAll('input')[choice].checked=true;});
    exportedSnapshot=null;out('download-status').textContent='';clearGrade();update();$('tab-'+s.view).click();
  }
`;}
