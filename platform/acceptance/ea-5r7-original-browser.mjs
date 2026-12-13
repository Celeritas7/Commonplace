// Authenticated original-study bridge. Its generated module has no imports,
// answer keys, personal identity, old journal access or offline-pack writer.
// Structural helpers below are exact reviewed excerpts; their source digests
// are checked by the original-learning build acceptance.
export const ORIGINAL_HELPER_PINS = {"record-contracts.mjs":"97734426c70d71cfcaba8e5a9b2f1abc442718054469690cddae9dbd27d50124","advanced-evidence.mjs":"240d95fb7be4ce63f1ad4c4048c07e58b43d21dc0f8cf69b77fabb2b495925cd","table-draft.mjs":"a1f696dc03bca4546c7af366920fbdbf6f6c562c9b1442ae294dac441245af80","query-drafts.mjs":"8f165027d2f9ae5974f368008c25874368396e1e307eba6e923cee423d9ee6aa"};
const ORIGINAL_HELPERS = "const canonicalRecordJSON=(()=>{const EVENT_BYTES=32768,encoder=new TextEncoder(),fail=m=>{throw Error(m);};\nfunction canonicalRecordJSON(value) {\n  const stack = new Set();\n  let nodes = 0, stringUnits = 0;\n  function string(s) {\n    stringUnits += s.length;\n    if (stringUnits > EVENT_BYTES) fail(\"Record exceeds UTF-8 bound.\");\n    return JSON.stringify(s);\n  }\n  function visit(v, depth) {\n    if (++nodes > 5000 || depth > 20) fail(\"Record is too complex.\");\n    if (v === null || typeof v === \"boolean\") return JSON.stringify(v);\n    if (typeof v === \"string\") return string(v);\n    if (typeof v === \"number\") {\n      if (!Number.isFinite(v) || Object.is(v, -0)) fail(\"Unsupported JSON number.\");\n      return JSON.stringify(v);\n    }\n    if (typeof v !== \"object\" || stack.has(v)) fail(\"Unsupported or cyclic JSON value.\");\n    stack.add(v);\n    const own = Reflect.ownKeys(v);\n    function data(k) {\n      const descriptor = Object.getOwnPropertyDescriptor(v, k);\n      if (!descriptor || !descriptor.enumerable || !Object.hasOwn(descriptor, \"value\"))\n        fail(\"Only enumerable data fields are supported.\");\n      return descriptor.value;\n    }\n    let encoded;\n    if (Array.isArray(v)) {\n      if (Object.getPrototypeOf(v) !== Array.prototype || v.length > 5000 ||\n          own.length !== v.length + 1) fail(\"Unsupported array.\");\n      const items = [];\n      for (let i = 0; i < v.length; i++) items.push(visit(data(String(i)), depth + 1));\n      encoded = \"[\" + items.join(\",\") + \"]\";\n    } else {\n      if (Object.getPrototypeOf(v) !== Object.prototype || own.length > 5000 ||\n          own.some(k => typeof k !== \"string\" || [\"__proto__\", \"constructor\", \"prototype\"].includes(k)))\n        fail(\"Unsupported object.\");\n      encoded = \"{\" + own.sort().map(k => string(k) + \":\" + visit(data(k), depth + 1)).join(\",\") + \"}\";\n    }\n    stack.delete(v);\n    return encoded;\n  }\n  const encoded = visit(value, 0);\n  if (encoder.encode(encoded).byteLength > EVENT_BYTES) fail(\"Record exceeds UTF-8 bound.\");\n  return encoded;\n}\n\nreturn canonicalRecordJSON;})();\nconst validateAdvancedEvidence=(()=>{\nconst fail=m=>{throw Error(m);};\nconst same=(a,b)=>canonicalRecordJSON(a)===canonicalRecordJSON(b);\nfunction keys(v,expected){\n  if(!v||Object.getPrototypeOf(v)!==Object.prototype||Object.keys(v).length!==expected.length||!expected.every(k=>Object.hasOwn(v,k)))fail(\"Unexpected advanced evidence fields.\");\n}\nfunction text(v,max=4096){if(typeof v!==\"string\"||v.length>max)fail(\"Invalid or oversized advanced evidence text.\");}\nfunction num(v){if(typeof v!==\"number\"||!Number.isFinite(v))fail(\"Invalid advanced evidence number.\");}\nfunction nat(v){if(!Number.isSafeInteger(v)||v<0)fail(\"Invalid advanced count.\");}\nfunction bool(v){if(typeof v!==\"boolean\")fail(\"Invalid advanced evidence flag.\");}\nfunction arr(v,max=2000){if(!Array.isArray(v)||v.length>max)fail(\"Invalid advanced evidence list.\");return v;}\nfunction strings(v,max=2000){arr(v,max).forEach(x=>text(x));}\nfunction one(v,allowed){if(!allowed.includes(v))fail(\"Unsupported advanced evidence option.\");}\nfunction nullable(v,fn){if(v!==null)fn(v);}\nfunction textMap(v,addresses){keys(v,addresses);Object.values(v).forEach(x=>text(x));}\nconst rows=(n,cols)=>Array.from({length:n},(_,i)=>Array.from(cols,c=>c+(i+2))).flat();\nconst pc=rows(6,\"ABCD\"),lc=[...rows(3,\"ABC\"),\"E2\"],sc=[...pc,\"F2\",\"F3\"],dc=rows(3,\"BC\"),out=rows(3,\"D\"),cc=rows(3,\"B\");\nfunction date(v){if(typeof v!==\"string\"||v.length!==24||!Number.isFinite(Date.parse(v))||new Date(v).toISOString()!==v)fail(\"Invalid advanced submission time.\");}\nfunction table(v){\n  keys(v,[\"schema_version\",\"rows\",\"order\",\"formats\",\"table\",\"sort\",\"filters\",\"filterVisibleIds\",\"validation\"]);\n  if(v.schema_version!==1||arr(v.rows,6).length!==6)fail(\"Unsupported table state.\");\n  for(const r of v.rows){keys(r,[\"id\",\"item\",\"status\",\"quantity\",\"unitPrice\",\"discount\",\"shipDate\"]);[\"id\",\"item\",\"status\"].forEach(k=>text(r[k],512));[\"quantity\",\"unitPrice\",\"discount\",\"shipDate\"].forEach(k=>nullable(r[k],num));}\n  const ids=v.rows.map(r=>r.id);strings(v.order,6);\n  if(new Set(ids).size!==6||v.order.length!==6||new Set(v.order).size!==6||!v.order.every(id=>ids.includes(id)))fail(\"Invalid table row identities.\");\n  keys(v.formats,[\"quantity\",\"unitPrice\",\"discount\",\"shipDate\"]);Object.values(v.formats).forEach(x=>text(x,80));\n  nullable(v.table,t=>{keys(t,[\"name\",\"range\",\"headers\",\"banded\"]);text(t.name,512);text(t.range,80);bool(t.headers);bool(t.banded);});\n  nullable(v.sort,t=>{keys(t,[\"column\",\"direction\"]);text(t.column,80);one(t.direction,[\"asc\",\"desc\"]);});\n  keys(v.filters,[\"status\",\"minimumQuantity\"]);nullable(v.filters.status,x=>text(x,512));nullable(v.filters.minimumQuantity,num);\n  nullable(v.filterVisibleIds,x=>{strings(x,6);if(new Set(x).size!==x.length||!x.every(id=>ids.includes(id)))fail(\"Invalid filtered identities.\");});\n  keys(v.validation,[\"quantity\",\"status\"]);Object.values(v.validation).forEach(bool);\n}\nfunction fields(v,k){keys(v,k);Object.values(v).forEach(x=>text(x,512));}\nfunction layout(v){fields(v,[\"rows\",\"columns\",\"values\",\"filter\"]);}\nfunction chart(v){fields(v,[\"type\",\"category\",\"measure\",\"filter\"]);}\nfunction settings(v){keys(v,[\"delimiter\",\"headers\"]);one(v.delimiter,[\",\",\";\",\"\\t\"]);bool(v.headers);}\nfunction matrix(v,typed){\n  strings(v.columns,100);nat(v.rowCount);nat(v.columnCount);arr(v.rows);\n  if(v.columnCount!==v.columns.length||v.rowCount!==v.rows.length)fail(\"Result dimensions mismatch.\");\n  for(const r of v.rows){if(arr(r,100).length!==v.columnCount)fail(\"Invalid result row.\");for(const c of r){if(typeof c===\"string\")text(c,65536);else if(typed&&c===null){}else if(typed)num(c);else fail(\"Text preview cells must remain text.\");}}\n}\nfunction preview(v){keys(v,[\"source\",\"settings\",\"columns\",\"rows\",\"rowCount\",\"columnCount\",\"byteLength\"]);text(v.source,65536);settings(v.settings);matrix(v,false);nat(v.byteLength);if(new TextEncoder().encode(v.source).byteLength!==v.byteLength)fail(\"Preview byte count mismatch.\");}\nfunction types(v){for(const t of arr(v,100)){keys(t,[\"column\",\"type\"]);text(t.column);one(t.type,[\"text\",\"whole\",\"decimal\"]);}}\nfunction transform(v){keys(v,[\"trimColumns\",\"removeBlankRows\",\"types\",\"filter\",\"keepColumns\"]);strings(v.trimColumns,100);bool(v.removeBlankRows);types(v.types);nullable(v.filter,f=>fields(f,[\"column\",\"value\"]));strings(v.keepColumns,100);}\nfunction trace(v){matrix(v,true);types(v.columnTypes);arr(v.sourceRows).forEach(nat);if(v.sourceRows.length!==v.rowCount||v.columnTypes.length!==v.columnCount)fail(\"Source row trace mismatch.\");}\nfunction transformed(v){keys(v,[\"input\",\"config\",\"columns\",\"columnTypes\",\"rows\",\"rowCount\",\"columnCount\",\"sourceRows\"]);preview(v.input);transform(v.config);trace(v);}\nfunction combination(v){if(v?.operation===\"append\"){keys(v,[\"operation\",\"order\"]);one(v.order,[\"left-first\",\"right-first\"]);}else{keys(v,[\"operation\",\"join\",\"leftKey\",\"rightKey\",\"expandColumns\"]);one(v.operation,[\"merge\"]);one(v.join,[\"left\",\"inner\"]);text(v.leftKey);text(v.rightKey);strings(v.expandColumns,100);}}\nfunction pair(v,fn){keys(v,[\"left\",\"right\"]);fn(v.left);fn(v.right);}\nfunction combined(v){\n  keys(v,[\"inputs\",\"config\",\"columns\",\"rows\",\"rowCount\",\"columnCount\",\"provenance\",\"diagnostics\"]);pair(v.inputs,preview);combination(v.config);matrix(v,true);\n  for(const r of v.rows)for(const c of r)if(c!==null&&typeof c!==\"string\")fail(\"Combined values must remain text or null.\");\n  for(const p of arr(v.provenance)){keys(p,[\"leftRow\",\"rightRow\"]);nullable(p.leftRow,nat);nullable(p.rightRow,nat);}\n  if(v.provenance.length!==v.rowCount)fail(\"Combination trace mismatch.\");\n  if(v.config.operation===\"append\"){keys(v.diagnostics,[\"leftOnlyColumns\",\"rightOnlyColumns\"]);strings(v.diagnostics.leftOnlyColumns);strings(v.diagnostics.rightOnlyColumns);}\n  else{keys(v.diagnostics,[\"matchedLeftRows\",\"unmatchedLeftRows\",\"unmatchedRightRows\",\"multipleMatchLeftRows\",\"matchedPairs\",\"leftMatchCounts\"]);for(const k of Object.keys(v.diagnostics))if(k!==\"leftMatchCounts\")nat(v.diagnostics[k]);arr(v.diagnostics.leftMatchCounts).forEach(nat);}\n}\nfunction recipe(v){\n  keys(v,[\"runtime\",\"delimiter\",\"headers\",\"options\",\"steps\"]);if(!same(v.runtime,{id:\"personal-repeatable-queries\",version:1}))fail(\"Query recipe version mismatch.\");settings({delimiter:v.delimiter,headers:v.headers});if(!v.headers)fail(\"Query headers required.\");\n  const o=v.options;keys(o,[\"trim\",\"removeBlank\",\"units\",\"amount\",\"group\",\"projection\"]);bool(o.trim);bool(o.removeBlank);one(o.units,[\"text\",\"whole\"]);one(o.amount,[\"text\",\"decimal\"]);nullable(o.group,text);one(o.projection,[\"all\",\"report\"]);\n  const columns=[\"Code\",\"Description\",\"Group\",\"Units\",\"Amount\"],steps=[{id:\"trim\",columns:o.trim?[\"Description\",\"Group\"]:[]},{id:\"remove-blank-rows\",enabled:o.removeBlank},{id:\"convert-types\",types:columns.map(column=>({column,type:column===\"Units\"?o.units:column===\"Amount\"?o.amount:\"text\"}))},{id:\"filter\",filter:o.group===null?null:{column:\"Group\",value:o.group}},{id:\"keep-columns\",columns:o.projection===\"report\"?[\"Code\",\"Description\",\"Amount\"]:columns}];\n  if(!same(v.steps,steps))fail(\"Query steps do not match the recipe.\");\n}\nfunction queryResult(v){keys(v,[\"recipe\",\"input\",\"columns\",\"columnTypes\",\"rows\",\"rowCount\",\"columnCount\",\"sourceRows\"]);recipe(v.recipe);preview(v.input);trace(v);}\nfunction state(v){\n  keys(v,[\"saved\",\"original\",\"last\",\"error\",\"unsaved\",\"fresh\",\"successfulRefreshes\",\"rowDelta\"]);nullable(v.saved,recipe);nullable(v.original,queryResult);nullable(v.last,queryResult);nullable(v.error,text);bool(v.unsaved);bool(v.fresh);nat(v.successfulRefreshes);nullable(v.rowDelta,num);\n  if((v.saved===null)!==(v.original===null)||(v.saved===null)!==(v.last===null))fail(\"Incomplete saved query state.\");\n  if(v.last&&(!same(v.last.recipe,v.saved)||!same(v.original.recipe,v.saved)||v.rowDelta!==v.last.rowCount-v.original.rowCount))fail(\"Inconsistent query checkpoint.\");\n  if(v.fresh&&(!v.last||v.error!==null))fail(\"Inconsistent fresh query status.\");\n}\nfunction failures(v){const seen=new Set();for(const r of arr(v,2)){keys(r,[\"kind\",\"source\",\"error\"]);one(r.kind,[\"missing\",\"invalid\"]);text(r.source,65536);text(r.error);if(seen.has(r.kind)||!r.error)fail(\"Invalid query failure evidence.\");seen.add(r.kind);}}\nfunction validateAdvancedEvidence(f,v){\n  switch(f){\n  case \"table\":keys(v,[\"state\"]);table(v.state);break;\n  case \"decision\":keys(v,[\"cells\",\"formulas\"]);textMap(v.cells,dc);textMap(v.formulas,out);break;\n  case \"conditional\":keys(v,[\"cells\",\"rule\"]);textMap(v.cells,cc);nullable(v.rule,r=>fields(r,[\"range\",\"operator\",\"threshold\",\"style\"]));break;\n  case \"lookup\":case \"summary\":keys(v,[\"cells\",\"formula\"]);textMap(v.cells,f===\"lookup\"?lc:sc);text(v.formula);break;\n  case \"pivot\":keys(v,[\"layout\",\"snapshot\",\"current\"]);nullable(v.layout,layout);nullable(v.snapshot,s=>textMap(s,pc));textMap(v.current,pc);if((v.layout===null)!==(v.snapshot===null))fail(\"Pivot layout and snapshot must be captured together.\");break;\n  case \"chart\":keys(v,[\"config\",\"draftConfig\",\"snapshot\",\"current\",\"insight\"]);nullable(v.config,chart);chart(v.draftConfig);nullable(v.snapshot,s=>textMap(s,pc));textMap(v.current,pc);text(v.insight,512);if((v.config===null)!==(v.snapshot===null)||v.config&&!same(v.config,v.draftConfig))fail(\"Apply the chart settings before submitting.\");break;\n  case \"import\":keys(v,[\"sourceKind\",\"source\",\"settings\",\"preview\"]);if(v.sourceKind!==\"sample\")fail(\"Local-file preview is not a graded practice submission.\");text(v.source,65536);settings(v.settings);preview(v.preview);break;\n  case \"transform\":keys(v,[\"source\",\"settings\",\"config\",\"result\"]);text(v.source,65536);settings(v.settings);transform(v.config);transformed(v.result);break;\n  case \"combine\":keys(v,[\"sources\",\"config\",\"result\"]);pair(v.sources,s=>{keys(s,[\"text\",\"settings\"]);text(s.text,65536);settings(s.settings);});combination(v.config);combined(v.result);break;\n  case \"query\":keys(v,[\"text\",\"draft\",\"state\",\"comparison\",\"observedFailures\"]);text(v.text,65536);recipe(v.draft);state(v.state);text(v.comparison);failures(v.observedFailures);break;\n  case \"output\":keys(v,[\"text\",\"draft\",\"state\",\"answer\",\"exportRequested\"]);text(v.text,65536);recipe(v.draft);state(v.state);text(v.answer);bool(v.exportRequested);if(v.exportRequested&&(!v.state.fresh||v.state.unsaved))fail(\"Stale export request evidence.\");break;\n  default:fail(\"Unsupported advanced evidence family.\");\n  }\n}\nreturn validateAdvancedEvidence;})();\nconst {encodeTableDraft,reconstructTableDraft}=(()=>{\n// R4-2K: recovery of the native table worksheet, including stale sort/filter\n// snapshots and controls that have not yet been applied. Never an attempt.\n\nconst fail=message=>{throw Error(message);};\nconst same=(a,b)=>canonicalRecordJSON(a)===canonicalRecordJSON(b);\nconst columns=[\"id\",\"item\",\"status\",\"quantity\",\"unitPrice\",\"discount\",\"shipDate\"];\nconst numeric=[\"quantity\",\"unitPrice\",\"discount\",\"shipDate\"];\nconst formats=[\"general\",\"integer\",\"decimal\",\"jpy\",\"php\",\"percent\",\"date\"];\nconst TABLE_DRAFT_PANELS=Object.freeze([\"format\",\"table\",\"sort\",\"filter\",\"validation\",\"edit\"]);\nconst TABLE_DRAFT_FLAGS=Object.freeze([\"table-headers\",\"table-banded\",\"validation-quantity\",\"validation-status\"]);\nconst TABLE_DRAFT_FIELDS=Object.freeze([\"format-column\",\"number-format\",\"table-name\",\"table-range\",\"sort-column\",\"sort-direction\",\"filter-status\",\"filter-minimum\",\"edit-row\",\"edit-column\",\"edit-value\"]);\nconst TABLE_DRAFT_ACTION_LIMIT=256;\nfunction keys(v,expected){\n  if(!v||Object.getPrototypeOf(v)!==Object.prototype||Object.keys(v).length!==expected.length||!expected.every(k=>Object.hasOwn(v,k)))fail(\"Unexpected saved table fields.\");\n}\nfunction text(v,max){if(typeof v!==\"string\"||v.length>max)fail(\"Saved table text exceeds its editor limit.\");}\nfunction one(v,values){if(!values.includes(v))fail(\"Unknown saved table option.\");}\nfunction bool(v){if(typeof v!==\"boolean\")fail(\"Invalid saved table flag.\");}\nfunction number(v){if(v!==null&&(typeof v!==\"number\"||!Number.isFinite(v)||Math.abs(v)>1e12))fail(\"Invalid saved table number.\");}\nfunction numericPath(path){\n  return path.length===5&&path[0]===\"worksheet\"&&path[1]===\"state\"&&path[2]===\"rows\"&&/^(?:0|[1-9][0-9]*)$/.test(path[3])&&numeric.includes(path[4])||\n    path.length===4&&path[0]===\"worksheet\"&&path[1]===\"state\"&&path[2]===\"filters\"&&path[3]===\"minimumQuantity\"||\n    path.length===4&&path[0]===\"worksheet\"&&path[1]===\"actions\"&&/^(?:0|[1-9][0-9]*)$/.test(path[2])&&path[3]===\"minimumQuantity\";\n}\nfunction tableNumbers(input,encode){\n  // Only native numeric positions may use the string sentinel. Ordinary\n  // '-0' text in pending controls and edit actions remains exact text.\n  // Preserve descriptors/prototypes until canonical validation can reject\n  // unsupported objects; do not execute accessors or normalize other values.\n  const seen=new Set();let nodes=0;\n  function visit(value,path){\n    if(++nodes>5000||path.length>20)fail(\"Saved table is too complex.\");\n    if(numericPath(path)){\n      if(encode&&Object.is(value,-0))return \"-0\";\n      if(!encode&&value===\"-0\")return -0;\n    }\n    if(value===null||typeof value!==\"object\")return value;\n    if(seen.has(value))fail(\"Cyclic saved table data.\");seen.add(value);\n    const out=Array.isArray(value)?[]:Object.create(Object.getPrototypeOf(value));\n    for(const key of Reflect.ownKeys(value)){\n      const descriptor=Object.getOwnPropertyDescriptor(value,key);\n      if(Object.hasOwn(descriptor,\"value\"))descriptor.value=visit(descriptor.value,[...path,key]);\n      Object.defineProperty(out,key,descriptor);\n    }\n    seen.delete(value);return out;\n  }\n  return visit(input,[]);\n}\nfunction action(v,ids){\n  switch(v?.type){\n    case \"set-format\":keys(v,[\"type\",\"column\",\"format\"]);one(v.column,numeric);one(v.format,formats);break;\n    case \"create-table\":keys(v,[\"type\",\"name\",\"range\",\"headers\",\"banded\"]);text(v.name,32);one(v.range,[\"A1:G7\"]);one(v.headers,[true]);bool(v.banded);break;\n    case \"sort\":keys(v,[\"type\",\"column\",\"direction\"]);one(v.column,columns);one(v.direction,[\"asc\",\"desc\"]);break;\n    case \"filter\":keys(v,[\"type\",\"status\",\"minimumQuantity\"]);one(v.status,[null,\"Ready\",\"Reserved\",\"Shipped\"]);number(v.minimumQuantity);break;\n    case \"clear-filter\":keys(v,[\"type\"]);break;\n    case \"set-validation\":keys(v,[\"type\",\"column\",\"enabled\"]);one(v.column,[\"quantity\",\"status\"]);bool(v.enabled);break;\n    case \"edit-cell\":keys(v,[\"type\",\"rowId\",\"column\",\"value\"]);one(v.rowId,ids);one(v.column,[\"quantity\",\"status\"]);text(v.value,40);break;\n    default:fail(\"Unknown saved table operation.\");\n  }\n}\nfunction validateTableDraft(input){\n  // Canonical validation bounds the complete input and disallows executable or\n  // non-JSON objects. Old generic worksheet envelopes stay readable elsewhere.\n  const v=JSON.parse(canonicalRecordJSON(input));\n  keys(v,[\"worksheet\",\"quizChoice\"]);\n  if(v.quizChoice!==null&&![0,1,2].includes(v.quizChoice))fail(\"Invalid saved table quiz choice.\");\n  const w=v.worksheet;keys(w,[\"state\",\"actions\",\"controls\",\"panels\"]);\n  const native=tableNumbers(v,false).worksheet;\n  validateAdvancedEvidence(\"table\",{state:native.state});\n  const ids=w.state.rows.map(row=>row.id);\n  if(!Array.isArray(w.actions)||w.actions.length>TABLE_DRAFT_ACTION_LIMIT)fail(\"Table recovery supports at most 256 applied operations in one worksheet. Current work is retained.\");\n  for(const a of native.actions)action(a,ids);\n  const c=w.controls;keys(c,[...TABLE_DRAFT_FIELDS,...TABLE_DRAFT_FLAGS]);\n  one(c[\"format-column\"],numeric);one(c[\"number-format\"],formats);\n  text(c[\"table-name\"],32);text(c[\"table-range\"],12);\n  one(c[\"sort-column\"],columns);one(c[\"sort-direction\"],[\"asc\",\"desc\"]);\n  one(c[\"filter-status\"],[\"\",\"Ready\",\"Reserved\",\"Shipped\"]);text(c[\"filter-minimum\"],40);\n  one(c[\"edit-row\"],ids);one(c[\"edit-column\"],[\"quantity\",\"status\"]);text(c[\"edit-value\"],40);\n  TABLE_DRAFT_FLAGS.forEach(k=>bool(c[k]));\n  keys(w.panels,TABLE_DRAFT_PANELS);Object.values(w.panels).forEach(bool);\n  return v;\n}\nfunction encodeTableDraft(input){\n  // The stored contract remains canonical JSON; the general record contract\n  // still rejects native -0 everywhere. No historical evidence is rewritten.\n  return validateTableDraft(tableNumbers(input,true));\n}\nfunction reconstructTableDraft(engine,selection,input){\n  const v=validateTableDraft(input),w=v.worksheet,native=tableNumbers(v,false).worksheet;\n  const exercise=engine.exercise(selection.lesson,selection.scenario,1,selection.mode);\n  let state=engine.initial(exercise);\n  for(const a of native.actions)state=engine.apply(state,a);\n  const encoded=tableNumbers({worksheet:{state}},true).worksheet.state;\n  if(!same(encoded,w.state))fail(\"Saved table operations do not reproduce the worksheet.\");\n  engine.view(state);engine.inspect(state);\n  return {exercise,state,actions:native.actions,draft:v};\n}\nreturn {encodeTableDraft,reconstructTableDraft};})();\nconst {validateQueryDraft,nativeQueryRecipe}=(()=>{\n// R4-2K: inert query recovery contract. A snapshot is accepted for live use\n// only after replay through the pinned native session, never by assigning flags.\n\nconst QUERY_RECOVERY_OPERATIONS=128;\nconst fail=m=>{throw Error(m);};\nconst empty={saved:null,original:null,last:null,error:null,unsaved:true,fresh:false,successfulRefreshes:0,rowDelta:null};\nfunction keys(v,expected){\n  if(!v||Object.getPrototypeOf(v)!==Object.prototype||Object.keys(v).length!==expected.length||!expected.every(k=>Object.hasOwn(v,k)))\n    fail(\"Unexpected query recovery fields.\");\n}\nfunction validateQueryDraft(v){\n  canonicalRecordJSON(v);\n  keys(v,[\"text\",\"draft\",\"state\",\"comparison\",\"observedFailures\",\"quizChoices\",\"answer\"]);\n  keys(v.state,[\"snapshot\",\"operations\"]);\n  validateAdvancedEvidence(\"query\",{text:v.text,draft:v.draft,state:v.state.snapshot,comparison:v.comparison,observedFailures:v.observedFailures});\n  if(![\"\",\"-1\",\"0\",\"1\",\"2\"].includes(v.comparison)||![\"\",\"live\",\"new-export\",\"edit\"].includes(v.answer))\n    fail(\"Unsupported saved query answer.\");\n  if(!Array.isArray(v.quizChoices)||v.quizChoices.length!==3||v.quizChoices.some(x=>x!==null&&(!Number.isSafeInteger(x)||x<0||x>2)))\n    fail(\"Unsupported saved query quiz selection.\");\n  const operations=v.state.operations;\n  if(!Array.isArray(operations)||operations.length>QUERY_RECOVERY_OPERATIONS)fail(\"Query recovery operation limit exceeded.\");\n  for(const op of operations){\n    if(op.kind===\"save\"){\n      keys(op,[\"kind\",\"draft\",\"text\"]);\n      validateAdvancedEvidence(\"query\",{text:op.text,draft:op.draft,state:empty,comparison:\"\",observedFailures:[]});\n    }else if(op.kind===\"refresh\"){\n      keys(op,[\"kind\",\"text\"]);\n      if(typeof op.text!==\"string\"||op.text.length>65536)fail(\"Invalid query refresh source.\");\n    }else fail(\"Unsupported query recovery operation.\");\n  }\n  return v;\n}\n\n// Canonical JSON changes object insertion order. Native query v1 compares\n// its ordered steps using JSON.stringify, so rebuild through its own recipe API.\nfunction nativeQueryRecipe(engine,value){\n  const recipe=engine.recipe(value.delimiter,value.options);\n  if(canonicalRecordJSON(recipe)!==canonicalRecordJSON(value))fail(\"Saved query recipe cannot be reproduced.\");\n  return recipe;\n}\nreturn {validateQueryDraft,nativeQueryRecipe};})();\n";

function originalLearningBrowser(){
  const fail=m=>{throw Error(m);},same=(a,b)=>canonicalRecordJSON(a)===canonicalRecordJSON(b);
  const clone=v=>JSON.parse(canonicalRecordJSON(v));
  const node=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
  const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
  const dbName='commonplace-excel-original-pending-v1',maximumPending=100;
  function openPending(){
    return new Promise((resolve,reject)=>{
      const r=indexedDB.open(dbName,1);let stopped=false;
      const timer=setTimeout(()=>{stopped=true;reject(Error('Device storage did not respond. Current inputs are retained.'));},10000);
      r.onupgradeneeded=()=>{if(stopped){r.transaction.abort();return;}r.result.createObjectStore('pending',{keyPath:'key'});};
      r.onerror=()=>{clearTimeout(timer);reject(r.error);};r.onblocked=()=>{clearTimeout(timer);stopped=true;reject(Error('Close an older study tab and retry.'));};
      r.onsuccess=()=>{clearTimeout(timer);if(stopped){r.result.close();return;}r.result.onversionchange=()=>r.result.close();resolve(r.result);};
    });
  }
  async function pendingTransaction(db,work){
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('pending','readwrite'),store=tx.objectStore('pending');let value,error;
      const timer=setTimeout(()=>{error=Error('Device save did not respond. No confirmed save was removed.');try{tx.abort();}catch{}reject(error);},10000);
      try{work(store,v=>{value=v;},e=>{error=e;tx.abort();});}catch(e){error=e;tx.abort();}
      tx.oncomplete=()=>{clearTimeout(timer);resolve(value);};tx.onabort=()=>{clearTimeout(timer);reject(error||tx.error||Error('Device save failed.'));};
    });
  }
  async function attach(options){
    if(document.getElementById('ea-original-learning'))return fail('Original study is already attached.');
    const path=/^\/excel\/section-([1-7])\/([^/]+\.html)$/.exec(location.pathname);
    const pageContext=document.querySelector('meta[name="cp-ea-context"]')?.content;
    const revision=document.querySelector('meta[name="cp-ea-original-revision"]')?.content;
    if(!path||!/^[a-f0-9]{64}$/.test(pageContext??'')||!/^[a-f0-9]{64}$/.test(revision??''))fail('Original study context unavailable.');
    const section=Number(path[1]),page=path[2];
    const catalog=JSON.parse(document.querySelector('meta[name="cp-ea-original-catalog"]')?.content??'null');
    if(!Array.isArray(catalog)||catalog.length<1||catalog.length>100||catalog.some(v=>v.section!==section||v.page!==page||v.pageRevision!==revision))fail('Original study catalog unavailable.');
    const {family,engine,selection}=options;
    const readDraft=options.readDraft??options.draftController?.read,restore=options.restore??options.draftController?.restore;
    if(typeof readDraft!=='function'||typeof restore!=='function')fail('Worksheet persistence unavailable for this controller.');
    const panel=node('details');panel.id='ea-original-learning';panel.className='ea-original-learning';
    panel.append(node('summary','Saved worksheet and original quiz results'));
    const status=node('p','Connecting saved study…');status.id='ea-original-status';status.setAttribute('role','status');
    const controls=node('div');controls.className='actions';
    const confirmLabel=node('label'),confirm=node('input');confirm.type='checkbox';confirm.id='ea-original-confirm-load';
    confirmLabel.append(confirm,document.createTextNode(' Replace my current worksheet when I choose Load or Resume.'));
    panel.append(status,confirmLabel,controls,node('p','Save the worksheet before leaving. Original quiz checks are saved separately from practice feedback.'));
    (document.querySelector('.ea-performance')??document.querySelector('main')??document.body).append(panel);
    let db,scope,context,working=false,closed=false,pending=null,ready=false,epoch=0,exportedPending=false,exportedCheckpoint=null;
    const revisions=new Map(),buttons={};
    const scopeKey=s=>[s.learnerId,s.packageId,s.packageVersion].join('/');
    const pageKey=()=>scopeKey(scope)+'/'+section+'/'+page+'/'+revision;
    const say=t=>{status.textContent=t;};
    const available=()=>ready&&!working&&!closed&&!pending;
    function lock(){
      for(const b of Object.values(buttons))b.disabled=!available();
      buttons.retry.disabled=!ready||working||closed||!pending;
      buttons.export.disabled=!ready||working||closed;
      buttons.archive.disabled=!ready||working||closed||!pending||!exportedPending;
      buttons.load.disabled||=!confirm.checked;buttons.resume.disabled||=!confirm.checked;
    }
    function button(key,label,handler){const b=node('button',label);b.type='button';b.id='ea-original-'+key;b.className='secondary';b.addEventListener('click',handler);buttons[key]=b;controls.append(b);}
    async function rpc(command){
      const response=await fetch('/learner/original-learning/data',{method:'POST',headers:{'Content-Type':'application/json','X-CP-Learner-Context':pageContext},body:JSON.stringify(command),credentials:'same-origin',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000)});
      if(!response.ok)throw Error(response.status===401||response.status===403?'Access changed. Sign in again; pending work stays on this device.':response.status===409?'The original lesson or saved state changed. Pending work was retained.':'The save was not confirmed. Retry the same pending operation.');
      const reply=await response.json();if(reply?.state!=='ok'||!Object.hasOwn(reply,'value'))fail('Unrecognized saved-study reply.');return reply.value;
    }
    function checkedContext(value){
      if(!value||!uuid(value.learnerId)||!uuid(value.packageId)||!Number.isSafeInteger(value.packageVersion)||value.packageVersion<1||!Number.isInteger(value.mask)||!(value.mask&(1<<(section-1)))||!Array.isArray(value.templates)||value.templates.length!==7)fail('Saved-study account context unavailable.');
      return {learnerId:value.learnerId,packageId:value.packageId,packageVersion:value.packageVersion};
    }
    async function reauthorize(){
      const generation=epoch,next=await rpc({op:'context'}),nextScope=checkedContext(next);
      if(!same(nextScope,scope)||!same(next.templates,context.templates))fail('Account or learning package changed. Reopen this lesson; saved and pending work is retained.');
      if(closed||generation!==epoch)fail('Access changed during the operation. Current and pending work was retained.');return next;
    }
    function stillActive(generation){if(closed||generation!==epoch||document.documentElement.hasAttribute('data-ea-locked')||!navigator.onLine)fail('Access changed during the operation. Current and pending work was retained.');}
    function metadata(s=selection()){
      const rows=catalog.filter(v=>v.family===family&&v.lesson===s.lesson&&v.scenario===s.scenario&&v.mode===s.mode&&v.views.includes(s.view));
      if(rows.length!==1||context&&s.scenario!==context.templates[section-1])fail('Current worksheet does not match the assigned lesson.');return rows[0];
    }
    function target(s=selection()){const m=metadata(s);return {section,pageRevision:revision,page,family:m.family,lesson:s.lesson,scenario:s.scenario,mode:s.mode};}
    function checkpoint(){
      const s=selection(),m=metadata(s),state=readDraft();
      return clone({schema_version:1,kind:'draft',selection:{lesson:s.lesson,scenario:s.scenario,mode:s.mode,view:s.view,page,family:m.family,target:m.targetDefinition},state});
    }
    const targetKey=t=>JSON.stringify(t);
    function matchingReceipt(record,command){
      if(!record||!Number.isSafeInteger(record.seq)||record.seq<1||record.operationId!==command.operationId||!same(record.scope,command.scope)||!same(record.target,command.target)||typeof record.recordedAt!=='string')fail('Unrecognized receipt. Pending work was retained.');
      if(command.op==='save'){
        if(record.kind!=='worksheet'||record.revision!==command.expectedRevision+1||!same(record.checkpoint,command.checkpoint))fail('Worksheet receipt changed. Pending work was retained.');
      }else if(record.kind!=='quiz'||!same(record.answers,command.answers)||record.total!==command.answers.length||!Number.isInteger(record.score)||record.score<0||record.score>record.total||!Array.isArray(record.correct)||record.correct.length!==record.total)fail('Quiz receipt changed. Pending work was retained.');
      return record;
    }
    async function readPending(){
      const rows=await pendingTransaction(db,(store,done)=>{const r=store.getAll();r.onsuccess=()=>done(r.result);});
      const matches=rows.filter(row=>row.pageKey===pageKey()&&!row.archived);
      if(matches.length>1)fail('Several pending operations need review. Existing device records were retained.');
      const row=matches[0]??null;
      if(row&&(!row.command||row.key!==row.command.operationId||!same(row.command.scope,scope)||row.command.target?.page!==page||row.command.target?.pageRevision!==revision))fail('Pending record requires recovery review.');
      pending=row;return row;
    }
    async function freeze(command){
      const row={key:command.operationId,pageKey:pageKey(),command:clone(command)};
      await pendingTransaction(db,(store,done,abort)=>{const r=store.getAll();r.onsuccess=()=>{
        if(r.result.length>=maximumPending){abort(Error('Pending storage is full. Export current inputs; no earlier record was removed.'));return;}
        if(r.result.some(x=>x.pageKey===row.pageKey&&!x.archived)){abort(Error('Another tab has a pending save for this lesson. Reopen and retry that operation first.'));return;}
        store.add(row);done(row);
      };});pending=row;exportedPending=false;
    }
    async function deliver(){
      if(!pending)fail('No pending operation.');
      const generation=epoch;await reauthorize();stillActive(generation);const frozen=clone(pending.command),reply=await rpc(frozen);
      stillActive(generation);await reauthorize();stillActive(generation);
      if(reply?.status==='conflict'){say('Another tab or device saved this worksheet first. Your pending version and current inputs are retained. Export the recovery copy before resolving the conflict.');return;}
      if(!['saved','duplicate'].includes(reply?.status))fail('Save not confirmed. Pending work was retained.');
      const record=matchingReceipt(reply.record,frozen),key=pending.key;
      await pendingTransaction(db,(store,done,abort)=>{const r=store.get(key);r.onsuccess=()=>{if(!r.result||!same(r.result.command,frozen)){abort(Error('Pending receipt changed in another tab. Nothing was removed.'));return;}store.delete(key);done(true);};});
      pending=null;exportedPending=false;
      if(frozen.op==='save'){
        revisions.set(targetKey(frozen.target),record.revision);let unchanged=false;try{unchanged=same(checkpoint(),frozen.checkpoint);}catch{}
        say(unchanged?'Worksheet saved to your account. You can resume it after signing in.':'Captured worksheet saved to your account. Newer editor changes still need saving.');
      }
      else say('Original quiz saved: '+record.score+' / '+record.total+'. Available in Learner Performance.');
    }
    async function run(work){
      if(working||closed||!ready)return;working=true;lock();
      try{await work();}catch(e){say(String(e?.message??e));}finally{working=false;lock();}
    }
    async function exportRecovery(){
      try{
        const generation=epoch;await reauthorize();stillActive(generation);
        const retained=await pendingTransaction(db,(store,done)=>{const r=store.getAll();r.onsuccess=()=>done(r.result.filter(x=>x.pageKey===pageKey()));});stillActive(generation);
        let currentCheckpoint=null,checkpointError=null;
        try{currentCheckpoint=checkpoint();}catch(e){checkpointError=String(e?.message??e);}
        const payload={format:'commonplace-original-recovery',version:1,scope,retained:retained.map(x=>({command:x.command,archived:!!x.archived})),checkpoint:currentCheckpoint,...(checkpointError?{checkpointError}:{})};
        const url=URL.createObjectURL(new Blob([JSON.stringify(payload)],{type:'application/json'})),a=node('a');a.href=url;a.download='excel-original-recovery-'+crypto.randomUUID()+'.json';document.body.append(a);try{a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
        exportedPending=!!pending&&!checkpointError;exportedCheckpoint=checkpointError?null:canonicalRecordJSON(currentCheckpoint);
        say(checkpointError?'Recovery copy offered for pending records only. Current worksheet inputs were omitted: '+checkpointError+' Keep recovery and continue remains unavailable; correct the inputs and export again.':'Recovery copy offered for download, including current worksheet inputs and retained pending records. Keep it; this does not confirm a server save.');lock();
      }catch(e){say('Recovery copy unavailable: '+e.message);}
    }
    async function load(resume){
      if(!confirm.checked)fail('Confirm replacement of current worksheet inputs.');
      const generation=epoch,before=canonicalRecordJSON(checkpoint()),selected=target();await reauthorize();stillActive(generation);
      const reply=await rpc(resume?{op:'resume',scope,section,pageRevision:revision,page}:{op:'load',scope,target:selected});
      stillActive(generation);await reauthorize();stillActive(generation);
      if(!confirm.checked||canonicalRecordJSON(checkpoint())!==before)fail('Worksheet changed during the read. Your current inputs were retained.');
      const record=reply?.record;
      if(!record){if(!resume)revisions.set(targetKey(selected),0);say('No saved worksheet found for this selection.');return;}
      if(record.kind!=='worksheet'||!same(record.scope,scope)||record.target.page!==page||record.target.section!==section||record.target.pageRevision!==revision||!Number.isInteger(record.revision)||record.revision<1||!record.checkpoint)fail('Saved worksheet cannot be verified. Current inputs retained.');
      const s=record.checkpoint.selection,m=metadata(s),expected={section,pageRevision:revision,page,family:m.family,lesson:s.lesson,scenario:s.scenario,mode:s.mode};
      if(!same(record.target,expected)||!resume&&!same(record.target,selected))fail('Saved worksheet belongs to another selection.');
      // The original controller validates and reproduces its native state
      // completely before applying the restored editor values.
      restore(s,clone(record.checkpoint.state));revisions.set(targetKey(expected),record.revision);confirm.checked=false;
      say('Saved worksheet loaded. No quiz attempt or practice credit was created.');
    }
    button('save','Save worksheet',()=>run(async()=>{
      if(pending)fail('Retry or export the pending operation first.');
      const saved=checkpoint(),t=target(saved.selection),key=targetKey(t);await reauthorize();
      if(!revisions.has(key)){
        const current=await rpc({op:'load',scope,target:t});
        if(current?.revision!==0||current?.record!==null){say('A saved worksheet already exists. Export current inputs if needed, then explicitly Load or Resume before replacing it.');return;}
        revisions.set(key,0);
      }
      await freeze({op:'save',scope,target:t,operationId:crypto.randomUUID(),expectedRevision:revisions.get(key),checkpoint:saved});say('Saving worksheet…');await deliver();
    }));
    button('load','Load selected worksheet',()=>run(()=>load(false)));
    button('resume','Resume last saved worksheet',()=>run(()=>load(true)));
    button('retry','Retry pending save',()=>run(deliver));
    button('export','Export recovery copy',()=>run(exportRecovery));
    button('archive','Keep recovery and continue',()=>run(async()=>{
      if(!pending||!exportedPending||!window.confirm('Have you kept the exported recovery copy? This keeps the pending operation in device recovery and lets you continue. It does not confirm a server save.'))return;
      const expectedCheckpoint=exportedCheckpoint;exportedPending=false;exportedCheckpoint=null;
      const generation=epoch;await reauthorize();stillActive(generation);
      if(!expectedCheckpoint||canonicalRecordJSON(checkpoint())!==expectedCheckpoint)fail('Worksheet changed after the recovery export. Export a new recovery copy before continuing.');
      const frozen=clone(pending);
      await pendingTransaction(db,(store,done,abort)=>{const r=store.get(frozen.key);r.onsuccess=()=>{if(!r.result||!same(r.result,frozen)){abort(Error('Pending operation changed in another tab. Nothing was replaced.'));return;}store.put({...frozen,archived:true});done(true);};});
      revisions.delete(targetKey(frozen.command.target));pending=null;exportedPending=false;say('Pending operation retained in device recovery. Load the current saved worksheet before saving another version.');
    }));
    confirm.addEventListener('change',lock);
    function quiz(answers){
      if(!available()){say('Finish the pending save before checking another quiz.');return false;}
      const frozen=clone(answers),t=target();if(!Array.isArray(frozen)||!frozen.length||frozen.some(x=>x===null?family!=='query':!Number.isInteger(x)||x<0||x>2)){say('Choose an answer before submitting.');return false;}
      void run(async()=>{await reauthorize();await freeze({op:'quiz',scope,target:t,operationId:crypto.randomUUID(),answers:frozen});say('Saving original quiz…');await deliver();});return true;
    }
    new MutationObserver(records=>{if(records.some(r=>r.attributeName==='data-ea-locked')&&document.documentElement.hasAttribute('data-ea-locked'))epoch++;}).observe(document.documentElement,{attributes:true,attributeFilter:['data-ea-locked']});
    window.addEventListener('offline',()=>{epoch++;});document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')epoch++;});
    window.addEventListener('pagehide',event=>{epoch++;if(!event.persisted){closed=true;db?.close();}});
    window.addEventListener('pageshow',event=>{if(event.persisted)void run(async()=>{await reauthorize();await readPending();say(pending?'A pending save is retained. Retry it explicitly.':'Saved study is ready.');});});
    lock();
    try{
      context=await rpc({op:'context'});scope=checkedContext(context);metadata();db=await openPending();await readPending();await reauthorize();ready=true;
      say(pending?'A pending save was recovered. Retry the same operation or export its recovery copy.':'Saved study is ready. Save your worksheet before leaving.');lock();
    }catch(e){closed=true;db?.close();say('Saved study unavailable: '+e.message);lock();throw e;}
    return Object.freeze({available,quiz,submitQuiz:v=>quiz([v.selectedChoice]),selectionChanged:()=>{},
      tableDraftCapture:encodeTableDraft,tableDraft:(s,v)=>reconstructTableDraft(engine,s,v),prepareSection1Restore:()=>()=>{},
      querySession:(scenario,mode,recovery=null)=>createOriginalQuerySession(engine,options.output,scenario,mode,recovery)});
  }
  return {attachReleasedPersonalStudy:attach,attachCurriculumPersonalReview:attach};
}

// The native query session is reused directly. Only its operation transcript
// is observed for recoverable state; practice grading and downloads stay native.
function createOriginalQuerySession(Q,O,scenario,mode,recovery=null){
  const same=(a,b)=>canonicalRecordJSON(a)===canonicalRecordJSON(b),capture=v=>JSON.parse(canonicalRecordJSON(v));
  const session=Q.createSession(scenario,1,mode),x=session.exercise,observed=new Map();let operations=[],unavailable=false,exported=null;
  function remember(operation,reset=false){
    if(reset){operations=[];unavailable=false;}if(unavailable)return;
    try{if(operations.length>=128)throw Error('Query recovery operation limit exceeded.');operations=capture([...operations,operation]);}
    catch{operations=[];unavailable=true;}
  }
  function state(text,draft){const value=session.state(text,draft);if(!O.readiness(value).ready||value.last!==exported)exported=null;return value;}
  function save(draft,text){const value=session.save(draft,text);exported=null;if(value.ok)observed.clear();remember({kind:'save',draft,text},value.ok);return value;}
  function refresh(text){
    const before=session.state(text,x.expected),value=session.refresh(text),after=session.state(text,x.expected);exported=null;
    if(!value.ok&&before.saved&&same(before.saved,x.expected)&&before.last?.input.source===x.updated&&after.last===before.last){const kind=text===x.missing?'missing':text===x.invalid?'invalid':null;if(kind)observed.set(kind,{kind,source:text,error:value.error});}
    remember({kind:'refresh',text});return value;
  }
  function checkpoint({text,draft}){if(unavailable)throw Error('Query recovery history exceeds its limit. Current work is retained. Create a new query before saving.');return capture({state:{snapshot:state(text,draft),operations},observedFailures:[...observed.values()]});}
  function requestExport({text,draft,offer}){exported=null;const current=session.state(text,draft),file=O.createWorkbook(current,text,draft,scenario,1,mode);offer(file);exported=current.last;return file;}
  if(recovery!==null){
    const v=capture(recovery);validateQueryDraft(v);
    for(const operation of v.state.operations){if(operation.kind==='save')save(nativeQueryRecipe(Q,operation.draft),operation.text);else refresh(operation.text);}
    const actual=checkpoint({text:v.text,draft:nativeQueryRecipe(Q,v.draft)});
    if(!same(actual.state,v.state)||!same(actual.observedFailures,v.observedFailures))throw Error('Saved query session cannot be reproduced. Current worksheet retained.');
    exported=null;
  }
  return Object.freeze({exercise:()=>capture(x),save,refresh,state,grade:session.grade,checkpoint,requestExport});
}

// Reuse only native reconstruction helpers for the opaque offline frame.
export const ORIGINAL_OFFLINE_NATIVE_HELPERS=ORIGINAL_HELPERS+'\n'+createOriginalQuerySession.toString()+'\n';
export const ORIGINAL_LEARNING_BROWSER=ORIGINAL_HELPERS+'\n'+createOriginalQuerySession.toString()+'\nconst originalLearning=('+originalLearningBrowser.toString()+')();\nexport const attachReleasedPersonalStudy=originalLearning.attachReleasedPersonalStudy;\nexport const attachCurriculumPersonalReview=originalLearning.attachCurriculumPersonalReview;\n';
