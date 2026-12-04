// Exact local F3-F6 event reader; retains original recorded outcomes.
// No evaluator is invoked on historical/recovered submissions.
import { canonicalRecordJSON } from "./record-contracts.mjs";
import { ADVANCED_PINS } from "./advanced-curriculum-pins.mjs";
const fail=m=>{throw Error(m);};
const same=(a,b)=>canonicalRecordJSON(a)===canonicalRecordJSON(b);
function keys(v,expected){
  if(!v||Object.getPrototypeOf(v)!==Object.prototype||Object.keys(v).length!==expected.length||!expected.every(k=>Object.hasOwn(v,k)))fail("Unexpected advanced evidence fields.");
}
function text(v,max=4096){if(typeof v!=="string"||v.length>max)fail("Invalid or oversized advanced evidence text.");}
function num(v){if(typeof v!=="number"||!Number.isFinite(v))fail("Invalid advanced evidence number.");}
function nat(v){if(!Number.isSafeInteger(v)||v<0)fail("Invalid advanced count.");}
function bool(v){if(typeof v!=="boolean")fail("Invalid advanced evidence flag.");}
function arr(v,max=2000){if(!Array.isArray(v)||v.length>max)fail("Invalid advanced evidence list.");return v;}
function strings(v,max=2000){arr(v,max).forEach(x=>text(x));}
function one(v,allowed){if(!allowed.includes(v))fail("Unsupported advanced evidence option.");}
function nullable(v,fn){if(v!==null)fn(v);}
function textMap(v,addresses){keys(v,addresses);Object.values(v).forEach(x=>text(x));}
const rows=(n,cols)=>Array.from({length:n},(_,i)=>Array.from(cols,c=>c+(i+2))).flat();
const pc=rows(6,"ABCD"),lc=[...rows(3,"ABC"),"E2"],sc=[...pc,"F2","F3"],dc=rows(3,"BC"),out=rows(3,"D"),cc=rows(3,"B");
function date(v){if(typeof v!=="string"||v.length!==24||!Number.isFinite(Date.parse(v))||new Date(v).toISOString()!==v)fail("Invalid advanced submission time.");}
function table(v){
  keys(v,["schema_version","rows","order","formats","table","sort","filters","filterVisibleIds","validation"]);
  if(v.schema_version!==1||arr(v.rows,6).length!==6)fail("Unsupported table state.");
  for(const r of v.rows){keys(r,["id","item","status","quantity","unitPrice","discount","shipDate"]);["id","item","status"].forEach(k=>text(r[k],512));["quantity","unitPrice","discount","shipDate"].forEach(k=>nullable(r[k],num));}
  const ids=v.rows.map(r=>r.id);strings(v.order,6);
  if(new Set(ids).size!==6||v.order.length!==6||new Set(v.order).size!==6||!v.order.every(id=>ids.includes(id)))fail("Invalid table row identities.");
  keys(v.formats,["quantity","unitPrice","discount","shipDate"]);Object.values(v.formats).forEach(x=>text(x,80));
  nullable(v.table,t=>{keys(t,["name","range","headers","banded"]);text(t.name,512);text(t.range,80);bool(t.headers);bool(t.banded);});
  nullable(v.sort,t=>{keys(t,["column","direction"]);text(t.column,80);one(t.direction,["asc","desc"]);});
  keys(v.filters,["status","minimumQuantity"]);nullable(v.filters.status,x=>text(x,512));nullable(v.filters.minimumQuantity,num);
  nullable(v.filterVisibleIds,x=>{strings(x,6);if(new Set(x).size!==x.length||!x.every(id=>ids.includes(id)))fail("Invalid filtered identities.");});
  keys(v.validation,["quantity","status"]);Object.values(v.validation).forEach(bool);
}
function fields(v,k){keys(v,k);Object.values(v).forEach(x=>text(x,512));}
function layout(v){fields(v,["rows","columns","values","filter"]);}
function chart(v){fields(v,["type","category","measure","filter"]);}
function settings(v){keys(v,["delimiter","headers"]);one(v.delimiter,[",",";","\t"]);bool(v.headers);}
function matrix(v,typed){
  strings(v.columns,100);nat(v.rowCount);nat(v.columnCount);arr(v.rows);
  if(v.columnCount!==v.columns.length||v.rowCount!==v.rows.length)fail("Result dimensions mismatch.");
  for(const r of v.rows){if(arr(r,100).length!==v.columnCount)fail("Invalid result row.");for(const c of r){if(typeof c==="string")text(c,65536);else if(typed&&c===null){}else if(typed)num(c);else fail("Text preview cells must remain text.");}}
}
function preview(v){keys(v,["source","settings","columns","rows","rowCount","columnCount","byteLength"]);text(v.source,65536);settings(v.settings);matrix(v,false);nat(v.byteLength);if(new TextEncoder().encode(v.source).byteLength!==v.byteLength)fail("Preview byte count mismatch.");}
function types(v){for(const t of arr(v,100)){keys(t,["column","type"]);text(t.column);one(t.type,["text","whole","decimal"]);}}
function transform(v){keys(v,["trimColumns","removeBlankRows","types","filter","keepColumns"]);strings(v.trimColumns,100);bool(v.removeBlankRows);types(v.types);nullable(v.filter,f=>fields(f,["column","value"]));strings(v.keepColumns,100);}
function trace(v){matrix(v,true);types(v.columnTypes);arr(v.sourceRows).forEach(nat);if(v.sourceRows.length!==v.rowCount||v.columnTypes.length!==v.columnCount)fail("Source row trace mismatch.");}
function transformed(v){keys(v,["input","config","columns","columnTypes","rows","rowCount","columnCount","sourceRows"]);preview(v.input);transform(v.config);trace(v);}
function combination(v){if(v?.operation==="append"){keys(v,["operation","order"]);one(v.order,["left-first","right-first"]);}else{keys(v,["operation","join","leftKey","rightKey","expandColumns"]);one(v.operation,["merge"]);one(v.join,["left","inner"]);text(v.leftKey);text(v.rightKey);strings(v.expandColumns,100);}}
function pair(v,fn){keys(v,["left","right"]);fn(v.left);fn(v.right);}
function combined(v){
  keys(v,["inputs","config","columns","rows","rowCount","columnCount","provenance","diagnostics"]);pair(v.inputs,preview);combination(v.config);matrix(v,true);
  for(const r of v.rows)for(const c of r)if(c!==null&&typeof c!=="string")fail("Combined values must remain text or null.");
  for(const p of arr(v.provenance)){keys(p,["leftRow","rightRow"]);nullable(p.leftRow,nat);nullable(p.rightRow,nat);}
  if(v.provenance.length!==v.rowCount)fail("Combination trace mismatch.");
  if(v.config.operation==="append"){keys(v.diagnostics,["leftOnlyColumns","rightOnlyColumns"]);strings(v.diagnostics.leftOnlyColumns);strings(v.diagnostics.rightOnlyColumns);}
  else{keys(v.diagnostics,["matchedLeftRows","unmatchedLeftRows","unmatchedRightRows","multipleMatchLeftRows","matchedPairs","leftMatchCounts"]);for(const k of Object.keys(v.diagnostics))if(k!=="leftMatchCounts")nat(v.diagnostics[k]);arr(v.diagnostics.leftMatchCounts).forEach(nat);}
}
function recipe(v){
  keys(v,["runtime","delimiter","headers","options","steps"]);if(!same(v.runtime,{id:"personal-repeatable-queries",version:1}))fail("Query recipe version mismatch.");settings({delimiter:v.delimiter,headers:v.headers});if(!v.headers)fail("Query headers required.");
  const o=v.options;keys(o,["trim","removeBlank","units","amount","group","projection"]);bool(o.trim);bool(o.removeBlank);one(o.units,["text","whole"]);one(o.amount,["text","decimal"]);nullable(o.group,text);one(o.projection,["all","report"]);
  const columns=["Code","Description","Group","Units","Amount"],steps=[{id:"trim",columns:o.trim?["Description","Group"]:[]},{id:"remove-blank-rows",enabled:o.removeBlank},{id:"convert-types",types:columns.map(column=>({column,type:column==="Units"?o.units:column==="Amount"?o.amount:"text"}))},{id:"filter",filter:o.group===null?null:{column:"Group",value:o.group}},{id:"keep-columns",columns:o.projection==="report"?["Code","Description","Amount"]:columns}];
  if(!same(v.steps,steps))fail("Query steps do not match the recipe.");
}
function queryResult(v){keys(v,["recipe","input","columns","columnTypes","rows","rowCount","columnCount","sourceRows"]);recipe(v.recipe);preview(v.input);trace(v);}
function state(v){
  keys(v,["saved","original","last","error","unsaved","fresh","successfulRefreshes","rowDelta"]);nullable(v.saved,recipe);nullable(v.original,queryResult);nullable(v.last,queryResult);nullable(v.error,text);bool(v.unsaved);bool(v.fresh);nat(v.successfulRefreshes);nullable(v.rowDelta,num);
  if((v.saved===null)!==(v.original===null)||(v.saved===null)!==(v.last===null))fail("Incomplete saved query state.");
  if(v.last&&(!same(v.last.recipe,v.saved)||!same(v.original.recipe,v.saved)||v.rowDelta!==v.last.rowCount-v.original.rowCount))fail("Inconsistent query checkpoint.");
  if(v.fresh&&(!v.last||v.error!==null))fail("Inconsistent fresh query status.");
}
function failures(v){const seen=new Set();for(const r of arr(v,2)){keys(r,["kind","source","error"]);one(r.kind,["missing","invalid"]);text(r.source,65536);text(r.error);if(seen.has(r.kind)||!r.error)fail("Invalid query failure evidence.");seen.add(r.kind);}}
export function advancedPin(id){if(!Object.hasOwn(ADVANCED_PINS,id))fail("Unsupported advanced lesson.");return ADVANCED_PINS[id];}
export function advancedTarget(id,context,mode){
  const p=advancedPin(id),k=context+"|"+mode;if(!["guided","independent"].includes(mode)||!Object.hasOwn(p.datasets,k))fail("Unsupported advanced context or mode.");
  return {lesson_ref:p.lesson,scenario_ref:{id:context,version:1},dataset_ref:p.datasets[k].ref};
}
export function advancedQuestionSet(id){const p=advancedPin(id);if(!p.quiz)fail("No separate quiz for this task.");return {id:"advanced-"+id+"-quiz",version:p.lesson.version};}
export function validateAdvancedEvidence(f,v){
  switch(f){
  case "table":keys(v,["state"]);table(v.state);break;
  case "decision":keys(v,["cells","formulas"]);textMap(v.cells,dc);textMap(v.formulas,out);break;
  case "conditional":keys(v,["cells","rule"]);textMap(v.cells,cc);nullable(v.rule,r=>fields(r,["range","operator","threshold","style"]));break;
  case "lookup":case "summary":keys(v,["cells","formula"]);textMap(v.cells,f==="lookup"?lc:sc);text(v.formula);break;
  case "pivot":keys(v,["layout","snapshot","current"]);nullable(v.layout,layout);nullable(v.snapshot,s=>textMap(s,pc));textMap(v.current,pc);if((v.layout===null)!==(v.snapshot===null))fail("Pivot layout and snapshot must be captured together.");break;
  case "chart":keys(v,["config","draftConfig","snapshot","current","insight"]);nullable(v.config,chart);chart(v.draftConfig);nullable(v.snapshot,s=>textMap(s,pc));textMap(v.current,pc);text(v.insight,512);if((v.config===null)!==(v.snapshot===null)||v.config&&!same(v.config,v.draftConfig))fail("Apply the chart settings before submitting.");break;
  case "import":keys(v,["sourceKind","source","settings","preview"]);if(v.sourceKind!=="sample")fail("Local-file preview is not a graded practice submission.");text(v.source,65536);settings(v.settings);preview(v.preview);break;
  case "transform":keys(v,["source","settings","config","result"]);text(v.source,65536);settings(v.settings);transform(v.config);transformed(v.result);break;
  case "combine":keys(v,["sources","config","result"]);pair(v.sources,s=>{keys(s,["text","settings"]);text(s.text,65536);settings(s.settings);});combination(v.config);combined(v.result);break;
  case "query":keys(v,["text","draft","state","comparison","observedFailures"]);text(v.text,65536);recipe(v.draft);state(v.state);text(v.comparison);failures(v.observedFailures);break;
  case "output":keys(v,["text","draft","state","answer","exportRequested"]);text(v.text,65536);recipe(v.draft);state(v.state);text(v.answer);bool(v.exportRequested);if(v.exportRequested&&(!v.state.fresh||v.state.unsaved))fail("Stale export request evidence.");break;
  default:fail("Unsupported advanced evidence family.");
  }
}
function evaluated(f,v){
  if(f==="decision"){keys(v,out);for(const a of out){const r=v[a];if(r?.error===null){keys(r,["condition","result","error"]);bool(r.condition);text(r.result,24);}else{keys(r,["result","error"]);if(r.result!==null)fail("Invalid decision error outcome.");text(r.error);}}}
  else if(f==="lookup"){keys(v,["result","error","matchedCell"]);nullable(v.result,num);nullable(v.error,text);nullable(v.matchedCell,text);}
  else if(f==="summary"){keys(v,["result","error","matched"]);nullable(v.result,num);nullable(v.error,text);for(const m of arr(v.matched)){keys(m,["criteria","amount"]);strings(m.criteria);nullable(m.amount,text);}}
  else fail("Unsupported recorded calculation.");
}
function view(f,v){
  if(f==="conditional"){keys(v,["highlighted","invalid","style"]);strings(v.highlighted,3);strings(v.invalid,3);nullable(v.style,text);return;}
  if(v===null)return;
  if(f==="pivot"){keys(v,["columns","rows","columnTotals","grandTotal","includedRows"]);strings(v.columns,100);for(const r of arr(v.rows)){keys(r,["label","cells","total"]);text(r.label);arr(r.cells,100).forEach(c=>nullable(c,num));num(r.total);}arr(v.columnTotals,100).forEach(c=>nullable(c,num));num(v.grandTotal);arr(v.includedRows,6).forEach(nat);}
  else if(f==="chart"){keys(v,["rows","total","includedRows","axis","insight"]);for(const r of arr(v.rows)){keys(r,["label","value"]);text(r.label);num(r.value);}num(v.total);arr(v.includedRows,6).forEach(nat);keys(v.axis,["min","max","zero","positions"]);num(v.axis.min);num(v.axis.max);num(v.axis.zero);arr(v.axis.positions).forEach(num);text(v.insight);}
  else fail("Unsupported recorded view.");
}
export function validateAdvancedGrade(p,mode,g){
  const criteria=p.criteria[mode],extras=p.outcomes[mode];keys(g,["score","maxScore","passed","criteria",...extras]);
  nat(g.score);nat(g.maxScore);bool(g.passed);if(arr(g.criteria,64).length!==criteria.length)fail("Advanced criterion count mismatch.");
  g.criteria.forEach((c,i)=>{keys(c,["id","label","passed"]);if(c.id!==criteria[i].id||c.label!==criteria[i].label)fail("Advanced criterion version mismatch.");bool(c.passed);});
  if(g.score!==g.criteria.filter(c=>c.passed).length||g.maxScore!==criteria.length||g.passed!==(g.score===g.maxScore))fail("Inconsistent recorded advanced grade.");
  if(extras.includes("evaluated"))evaluated(p.family,g.evaluated);
  if(extras.includes("view"))view(p.family,g.view);
}
export function validateAdvancedAttempt(t,p){
  keys(t,["lesson_ref","scenario_ref","dataset_ref"]);keys(p,["activity","runtime_ref","rubric_ref","started_at","submitted_at","evidence","recorded_outcome"]);
  const pin=advancedPin(t.lesson_ref?.id),m=p.activity,c=t.scenario_ref?.id;
  if(!same(t,advancedTarget(pin.lesson.id,c,m))||!same(p.runtime_ref,pin.runtime)||!same(p.rubric_ref,pin.rubric))fail("Advanced target, dataset or rubric version mismatch.");
  if(p.started_at!==null)date(p.started_at);date(p.submitted_at);validateAdvancedEvidence(pin.family,p.evidence);
  keys(p.recorded_outcome,["grading","grade"]);if(p.recorded_outcome.grading!=="client-self-assessment")fail("Unsupported grade provenance.");
  validateAdvancedGrade(pin,m,p.recorded_outcome.grade);
  const g=p.recorded_outcome.grade,pass=id=>g.criteria.find(x=>x.id===id)?.passed===true;
  if(pin.family==="query")for(const k of ["missing","invalid"])if(pass(k)!==p.evidence.observedFailures.some(r=>r.kind===k))fail("Query failure criteria lack observed refresh evidence.");
  if(pin.family==="output"&&pass("snapshot-export")&&!p.evidence.exportRequested)fail("Output criterion lacks a current export request.");
}
export function isAdvancedQuiz(t,p){return Object.hasOwn(ADVANCED_PINS,t?.lesson_ref?.id)||typeof p?.question_set_ref?.id==="string"&&p.question_set_ref.id.startsWith("advanced-");}
export function validateAdvancedQuiz(t,p){
  const id=t?.lesson_ref?.id,pin=advancedPin(id);
  if(!pin.quiz||!["guided","independent"].some(m=>same(t,advancedTarget(id,t.scenario_ref?.id,m)))||!same(p.question_set_ref,advancedQuestionSet(id)))fail("Advanced quiz target or question-set version mismatch.");
  if(!Array.isArray(p.responses)||p.responses.length!==pin.quiz.length||p.recorded_outcome==="not_recorded")fail("Advanced quiz evidence missing.");
  p.responses.forEach((r,i)=>{if(r.question_id!=="q"+(i+1)||r.choice_count!==pin.quiz[i].choices.length||r.selected_choice===null&&pin.family!=="query"||p.recorded_outcome.results[i]?.passed!==(r.selected_choice===pin.quiz[i].answer))fail("Advanced quiz response or outcome mismatch.");});
}
