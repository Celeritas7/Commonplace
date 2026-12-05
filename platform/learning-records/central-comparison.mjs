// R4-3: meaningful, offline worksheet comparison for an exact authorized source.
// Choosing a draft and retaining attempt evidence are separate operations. This
// reader never resolves a conflict or substitutes current content for old data.
import {validateAttempt} from "../learn/progress.mjs";
import {bindLegacySource,SOURCE_STATES} from "./legacy-source.mjs";
import {adaptLegacyAssignedAttempt,canonicalRecordJSON,scopeKey,validateScope} from "./record-contracts.mjs";
import {mapRecordedCriteria} from "./criterion-map.mjs";
import {prepareCentralComparisonToken} from "./central-comparison-token.mjs";
import {emptyToolState,practiceCriteria,reviewCalculation,sumResult} from "../../Office_work/Excel_study/calculation-history.mjs";

export const COMPARISON_PAGE_ROWS=25;
export const COMPARISON_PAGE_BYTES=256*1024;
const encoder=new TextEncoder();
const plain=v=>v!==null&&typeof v==="object"&&Object.getPrototypeOf(v)===Object.prototype;
const fail=m=>{throw Error(m);};
const same=(a,b)=>canonicalRecordJSON(a)===canonicalRecordJSON(b);
const ref=x=>({id:x.id,version:x.version});
const freeze=v=>{
  if(v&&typeof v==="object"){Object.values(v).forEach(freeze);Object.freeze(v);}return v;
};
const modes=Object.freeze({free:"Free calculation","guided-sum-v1":"Guided SUM practice",
  "independent-match-v1":"Independent revision practice","independent-format-v1":"Independent heading practice",
  "independent-copy-v1":"Independent clipboard practice"});
const sourceLabel=source=>({local:"This device",tab:"Another tab on this device",cloud:"Cloud saved version",backup:"Imported backup",journal:"Retained submitted worksheet"}[source]??"Unrecognized saved source");
const notComparable="Not comparable; original source retained for recovery.";

function targetFor(bound){
  const {material,assignment,bundle,activityId,originalProgressIdentity}=bound;
  return {material_id:material.id,material_version:material.version,assignment_ref:ref(assignment),
    lesson_ref:ref(bundle.lesson),concept_ref:ref(bundle.concept),scenario_ref:ref(bundle.scenario),
    dataset_ref:ref(bundle.dataset),activity_id:activityId,progress_identity:originalProgressIdentity};
}

function draftFor(value,material){
  if(!plain(value)||!plain(value.worksheet))return {draft:null,reason:"Saved worksheet is unavailable. "+notComparable};
  try{
    // Validate the draft separately so one unsupported old attempt cannot hide
    // its surrounding worksheet or supported siblings from comparison.
    const v=validateAttempt({...value,worksheet:{...value.worksheet,attempts:[]}},material),w=v.worksheet;
    return {draft:{values:w.values,formula:w.formula,practiceMode:w.practice_mode??"free",
      practiceModeLabel:modes[w.practice_mode??"free"],practiceModeRecorded:Object.hasOwn(w,"practice_mode"),
      toolState:w.tool_state??emptyToolState(),toolStateRecorded:Object.hasOwn(w,"tool_state"),
      applied:w.applied,studied:v.completed,responses:v.responses},reason:null};
  }catch{return {draft:null,reason:"Unsupported worksheet or response evidence. "+notComparable};}
}

function fieldsFor(left,right){
  const a=left.draft,b=right.draft,fields=[];
  const add=(id,label,get,render=v=>String(v))=>{
    const x=a?get(a):null,y=b?get(b):null;
    fields.push({id,label,left:x,right:y,leftText:a?render(x):left.reason,rightText:b?render(y):right.reason,
      changed:!same(x,y)});
  };
  for(let i=0;i<3;i++)add("cell-b"+(i+2),"Cell B"+(i+2)+" — raw text",v=>v.values[i],JSON.stringify);
  add("formula","Formula — raw text",v=>v.formula,JSON.stringify);
  add("practice-mode","Practice mode",v=>v.practiceMode,v=>modes[v]);
  add("heading-bold","Heading bold",v=>v.toolState.bold,v=>v?"Bold":"Plain");
  add("heading-fill","Heading yellow fill",v=>v.toolState.fill,v=>v?"Yellow fill":"No fill");
  add("heading-border","Heading borders",v=>v.toolState.border,v=>v?"Borders present":"No borders");
  add("copy-used","Ribbon Copy B2 and Paste B3",v=>v.toolState.copy_used,v=>v?"Observed":"Not observed");
  add("tools-recorded","Saved heading/copy evidence",v=>v.toolStateRecorded,v=>v?"Recorded":"Not recorded; opens with default tools");
  add("applied","Worksheet calculation applied",v=>v.applied,v=>v?"Applied":"Not applied");
  add("studied","Reading/studied state",v=>v.studied,v=>v?"Marked studied":"Not marked studied");
  add("responses","Question responses",v=>v.responses,v=>v.length?JSON.stringify(v):"No question responses in this assigned worksheet");
  return fields;
}

function recordedDetail(sealed,bound){
  const r=sealed.record,a=r.original,activity=a.activity??"free",current=reviewCalculation(a);
  let reason=null;
  if(!current.accepted)try{sumResult(a.values,a.formula);}catch(e){reason=e.message;}
  const recorded={calculation:{accepted:a.accepted,result:a.result,
    label:a.accepted?"Recorded calculation: accepted":"Recorded calculation: not accepted"},
    practiceGrade:"not_recorded",practiceLabel:"Original practice score: Not recorded",
    evaluatorVersion:Object.hasOwn(a,"evaluation_version")?a.evaluation_version:"legacy-unversioned",criteria:[]};
  let review={status:"comparable",runtimeRef:{id:"assigned-sum",version:1},rubricRef:null,
    calculation:{...current,label:current.accepted?"Current check: accepted":"Current check: not accepted",reason},
    grade:"not_applicable",gradeLabel:"Current practice score: Not applicable to free calculation",criteria:[],
    note:"Current review is separate from the original recorded outcome."};
  if(activity!=="free"){
    try{
      const grade=practiceCriteria(activity,bound.bundle.dataset.rows,a.values,a.formula,a.tool_state);
      const mapped=mapRecordedCriteria({id:"assigned-practice",version:1},activity,grade);
      review={...review,rubricRef:mapped.rubric,grade:mapped,
        gradeLabel:"Current practice review: "+mapped.score+"/"+mapped.max_score,
        criteria:mapped.criteria.map((c,i)=>({criterionId:c.criterion_id,label:grade.criteria[i].label,passed:c.passed}))};
    }catch{review={...review,status:"not-comparable",grade:"not_comparable",gradeLabel:"Current practice review: Not comparable",
      reason:"The retained evidence has no compatible exact criterion map.",criteria:[]};}
  }
  return {activity,activityLabel:modes[activity],submittedAt:a.submitted_at,
    timeLabel:"Client-reported submission time; not synchronization order",target:r.target,
    evidence:{values:a.values,formula:a.formula,toolState:a.tool_state??null},recorded,currentReview:review};
}

// The host supplies verified scope/binding and reconciles this complete source
// before calling its transaction-protected resolve method. Optional journal
// reads add owner-wide collision awareness without reassigning source ownership.
export async function prepareCentralComparison({scope:input,binding:sourceBinding,row:inputRow,journal,assertActive=()=>true}){
  const scope=validateScope(input),binding=structuredClone(sourceBinding);
  if(scope.kind!=="central"||typeof assertActive!=="function"||
      journal&&scopeKey(journal.scope)!==scopeKey(scope))fail("Exact central comparison scope required.");
  const check=()=>{if(assertActive(scope)!==true)fail("Central comparison scope is inactive.");};
  check();const token=await prepareCentralComparisonToken(inputRow);check();
  const row=JSON.parse(token.canonical),bound=await bindLegacySource(scope,binding);check();
  const data=row.data,target=targetFor(bound);
  if(row.key!==bound.sourceKey||data.owner!==scope.owner_id||data.material!==bound.material.id||
      !same(data.identity,{section:"office.excel",kind:"progress",id:bound.originalProgressIdentity}))
    fail("Central comparison source identity mismatch.");
  if(!Array.isArray(data.conflicts)||data.conflicts.length>=SOURCE_STATES)
    fail("Unsupported conflict inventory; original source requires recovery review.");
  const material={payload:{content:{format:"bundle",bundle:bound.bundle}}},internals=new Map(),seen=new Set();
  function alternative(id,source,value,path){
    if(typeof id!=="string"||!id.length||id.length>128||seen.has(id))
      fail("Saved conflict identities are ambiguous; original source requires recovery review.");
    seen.add(id);
    const {draft,reason}=draftFor(value,material);
    let available=false;
    try{validateAttempt(value,material);available=true;}catch{}
    const attempts=value?.worksheet?.attempts;
    const item={id,source,label:sourceLabel(source),draft,target,clientTime:null,
      clientTimeLabel:"Worksheet save time was not recorded; attempt times are client-reported.",
      attemptCount:attempts===undefined?0:Array.isArray(attempts)?attempts.length:null,
      available,reason:reason??(available?null:"Some legacy attempts are unsupported; retain and review the original source before resuming.")};
    internals.set(id,{item,value,path});return item;
  }
  const alternatives=[alternative("local","local",data.value,"/value")];
  data.conflicts.forEach((c,i)=>{
    if(!plain(c)||!Object.hasOwn(c,"value"))fail("Unsupported conflict envelope; original source requires recovery review.");
    alternatives.push(alternative(c.id,typeof c.source==="string"?c.source:"unknown",c.value,"/conflicts/"+i+"/value"));
  });
  freeze(alternatives);
  const attemptsCache=new Map();
  function lookup(id){const v=internals.get(id);if(!v)fail("Unknown worksheet comparison alternative.");return v;}
  async function attemptsFor(id){
    check();if(attemptsCache.has(id))return attemptsCache.get(id);
    const {item,value,path}=lookup(id),attempts=value?.worksheet?.attempts??[],valid=[],unsupported=[];
    if(!item.draft||!Array.isArray(attempts)||attempts.length>40){
      unsupported.push({path,reason:!item.draft?item.reason:"Unsupported legacy attempt list. "+notComparable});
    }else{
      for(let i=0;i<attempts.length;i++){
        check();let sealed;
        try{sealed=await adaptLegacyAssignedAttempt({...bound,attempt:attempts[i]});}
        catch{unsupported.push({path:path+"/worksheet/attempts/"+i,reason:"Unsupported or invalid attempt. "+notComparable});}
        check();if(sealed)valid.push({sealed,path:path+"/worksheet/attempts/"+i});
      }
    }
    const result={valid,unsupported};attemptsCache.set(id,result);return result;
  }
  async function pair(leftId,rightId){
    check();const left=lookup(leftId).item,right=lookup(rightId).item;
    const [a,b]=await Promise.all([attemptsFor(leftId),attemptsFor(rightId)]);check();
    const variants=new Map(),ids=new Map();
    function add(side,items){
      for(const {sealed,path}of items){
        const eventId=sealed.record.event_id.toLowerCase(),key=eventId+":"+sealed.digest;
        const v=variants.get(key)??{eventId,digest:sealed.digest,sealed,leftPaths:[],rightPaths:[]};
        v[side+"Paths"].push(path);variants.set(key,v);
        const set=ids.get(eventId)??new Set();set.add(sealed.digest);ids.set(eventId,set);
      }
    }
    add("left",a.valid);add("right",b.valid);
    let collisions=new Set([...ids].filter(([,v])=>v.size>1).map(([id])=>id)),upper=null;
    if(journal){
      // Mutable collision metadata must describe one append checkpoint. A new
      // same-ID variant during the read forces a refresh, never optimistic credit.
      let stable=false;
      for(let retry=0;retry<3&&!stable;retry++){
        check();const head=await journal.readPage({limit:1});check();upper=head.upper;
        const next=new Set(collisions);
        for(const id of ids.keys()){
          const identity=await journal.readIdentity(id);check();
          if(identity?.collision)next.add(id);
        }
        const tail=await journal.readPage({after:upper,limit:1});check();
        if(tail.upper===upper){collisions=next;stable=true;}
      }
      if(!stable)fail("Retained attempts changed. Refresh the comparison before reviewing outcomes.");
    }
    const membership={shared:0,leftOnly:0,rightOnly:0,collisionIdentities:collisions.size,collisionVariants:0,
      unsupportedLeft:a.unsupported.length,unsupportedRight:b.unsupported.length};
    const rows=[...variants.values()].sort((x,y)=>x.eventId.localeCompare(y.eventId)||x.digest.localeCompare(y.digest)).map(v=>{
      const onLeft=v.leftPaths.length>0,onRight=v.rightPaths.length>0,
        location=onLeft&&onRight?"shared":onLeft?"left-only":"right-only",collision=collisions.has(v.eventId);
      membership[location==="shared"?"shared":location==="left-only"?"leftOnly":"rightOnly"]++;
      if(collision)membership.collisionVariants++;
      const label=location==="shared"?"Identical attempt on both sides":location==="left-only"?"Only on "+left.label:"Only on "+right.label;
      return {eventId:v.eventId,digest:v.digest,status:"supported",membership:collision?"collision":location,location,
        membershipLabel:(collision?"Identity collision — ":"")+label,onLeft,onRight,collision,
        eligibleForRecordedPass:false,leftPaths:v.leftPaths,rightPaths:v.rightPaths,
        retentionLabel:collision?"All variants retained; explicit review is required before pass/mastery credit.":"Retained once by identity and exact evidence; original practice score was not recorded.",
        ...recordedDetail(v.sealed,bound)};
    });
    for(const [side,items]of [["left",a.unsupported],["right",b.unsupported]])for(const item of items)rows.push({
      eventId:null,digest:null,status:"unsupported",membership:"unsupported",location:side+"-only",
      membershipLabel:"Unsupported evidence on "+(side==="left"?left.label:right.label),onLeft:side==="left",onRight:side==="right",
      collision:false,eligibleForRecordedPass:false,reason:item.reason,sourcePath:item.path,
      recorded:{practiceLabel:"Original practice score: Not comparable"},
      currentReview:{status:"not-comparable",gradeLabel:"Current review: Not comparable",reason:item.reason},
      retentionLabel:"Original source retained for recovery; this evidence is not counted as a failed or graded attempt."});
    return {left,right,membership,rows,journalUpper:upper,
      collisionCoverage:journal?"Retained journal at the displayed append checkpoint":"Only the two displayed source alternatives"};
  }
  async function compare(leftId,rightId){
    const p=await pair(leftId,rightId),fields=fieldsFor(p.left,p.right);check();
    return freeze({left:p.left,right:p.right,fields,changedFields:fields.filter(f=>f.changed).length,
      membership:p.membership,journalUpper:p.journalUpper,collisionCoverage:p.collisionCoverage,
      actionLabel:"Choose worksheet to continue",retentionLabel:"Every retained attempt and source alternative remains available after either choice."});
  }
  async function attemptPage(leftId,rightId,{after=0,limit=20,maxBytes=COMPARISON_PAGE_BYTES}={}){
    if(!Number.isSafeInteger(after)||after<0||!Number.isSafeInteger(limit)||limit<1||limit>COMPARISON_PAGE_ROWS||
        !Number.isSafeInteger(maxBytes)||maxBytes<32768||maxBytes>COMPARISON_PAGE_BYTES)
      fail("Invalid comparison detail page bounds.");
    const p=await pair(leftId,rightId);check();
    if(after>p.rows.length)fail("Invalid comparison detail continuation.");
    const rows=[];let next=after,bytes=256;
    while(next<p.rows.length&&rows.length<limit){
      const row=p.rows[next],size=encoder.encode(JSON.stringify(row)).byteLength+1;
      if(bytes+size>maxBytes){if(!rows.length)fail("Comparison detail exceeds page bound; original source retained.");break;}
      rows.push(row);next++;bytes+=size;
    }
    return freeze({rows,next,complete:next===p.rows.length,total:p.rows.length,bytes,
      journalUpper:p.journalUpper,collisionCoverage:p.collisionCoverage});
  }
  return Object.freeze({token,alternatives,compare,attemptPage,summary:freeze({
    actionLabel:"Choose worksheet to continue",alternatives:alternatives.length,conflicts:alternatives.length-1,
    archivedHistoryEntries:Array.isArray(data.history)?data.history.length:null,pendingOperationPresent:data.pending!=null,
    retentionLabel:"Keep all attempts and source alternatives. This choice changes only the worksheet to resume.",
    timeLabel:"Client-reported times do not establish synchronization order.",
    statusLabel:"Saved on this device; cloud history not enabled."})});
}
