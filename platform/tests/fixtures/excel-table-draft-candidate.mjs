// Patches only the digest-verified, disposable candidate controller.
import {TABLE_DRAFT_FIELDS,TABLE_DRAFT_FLAGS,TABLE_DRAFT_PANELS} from "../../learning-records/table-draft.mjs";
function exact(s,a,b){if(s.split(a).length!==2)throw Error("Table draft overlay context changed: "+a);return s.replace(a,()=>b);}
export function trackTableDraft(s){
  s=exact(s,"  let exercise, state, quizChecks = 0;","  let exercise, state, quizChecks = 0;\n  let draftActions=[];");
  s=exact(s,"    try { state = E.apply(state, action); changed(message); }",
    "    try { const next=E.apply(state,action);draftActions.push(structuredClone(action));state=next;changed(message); }");
  s=exact(s,"    state = E.initial(exercise); initializeControls();", "    state = E.initial(exercise);draftActions=[]; initializeControls();");
  s=exact(s,"      state = next; changed('Entry rules applied.",
    "      draftActions.push({type:'set-validation',column:'quantity',enabled:$('validation-quantity').checked},{type:'set-validation',column:'status',enabled:$('validation-status').checked});\n      state = next; changed('Entry rules applied.");
  return s;
}
export function tableDraftCode(){
  return `
  const draftFields=${JSON.stringify(TABLE_DRAFT_FIELDS)},draftFlags=${JSON.stringify(TABLE_DRAFT_FLAGS)},draftPanels=${JSON.stringify(TABLE_DRAFT_PANELS)};
  const draftView=()=>['study','practice','quiz','workbooks'].find(v=>$('tab-'+v).getAttribute('aria-selected')==='true')||'study';
  function readDraft(){
    if($('lesson').value!==exercise.lesson.id||$('scenario').value!==exercise.scenario.id)throw Error('Choose the active table lesson and scenario before saving.');
    const chosen=$('options').querySelector('input:checked');
    return personalReview.tableDraftCapture({worksheet:{state,actions:draftActions,controls:Object.fromEntries([...draftFields.map(k=>[k,$(k).value]),...draftFlags.map(k=>[k,$(k).checked])]),panels:Object.fromEntries(draftPanels.map(k=>[k,$(k+'-panel').open]))},quizChoice:chosen?Number(chosen.value):null});
  }
  function restoreDraft(s,v){
    const rebuilt=personalReview.tableDraft(s,v),w=rebuilt.draft.worksheet;
    // All replay and editor representability checks precede live replacement.
    for(const k of draftFields){
      const el=$(k),copy=el.cloneNode(true),value=w.controls[k];
      if(k==='edit-row')copy.replaceChildren(...rebuilt.state.rows.map(row=>{const o=document.createElement('option');o.value=row.id;return o;}));
      copy.value=value;
      if(copy.value!==value||copy.maxLength>=0&&value.length>copy.maxLength)throw Error('Saved table control cannot be represented: '+k);
    }
    $('lesson').value=s.lesson;$('scenario').value=s.scenario;start(s.mode);
    state=rebuilt.state;draftActions=structuredClone(rebuilt.actions);initializeControls();
    for(const k of draftFields)$(k).value=w.controls[k];
    for(const k of draftFlags)$(k).checked=w.controls[k];
    for(const k of draftPanels)$(k+'-panel').open=w.panels[k];
    $('edit-value').inputMode=$('edit-column').value==='quantity'?'decimal':'text';
    changed('Saved worksheet restored. Submit explicitly when ready.');
    if(v.quizChoice!==null)$('options').querySelectorAll('input')[v.quizChoice].checked=true;
    $('tab-'+s.view).click();
  }
`;
}
