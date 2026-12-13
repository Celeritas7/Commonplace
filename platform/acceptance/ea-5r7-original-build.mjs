// Generate the restricted original-study hooks from the reviewed personal
// controller overlays. The original lesson files and native practice handlers
// remain unchanged. Only worksheet capture/restore and explicit quiz hooks are
// selected; the personal identity, journal and presentation are never enabled.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {releasedControllerCandidate} from '../excel-release/released-controller-overlays.mjs';
import {applyCurriculumReview,CURRICULUM_FAMILIES} from '../excel-release/curriculum-overlays.mjs';
import {section1OperationsDraftCandidate,section1RibbonDraftCandidate,section1GuideDraftCandidate,section1AssessmentDraftCandidate} from '../excel-release/section1-draft-overlay.mjs';

const sha=x=>createHash('sha256').update(x).digest('hex');
const pin=JSON.parse(await readFile(new URL('../excel-online/curriculum-source.json',import.meta.url),'utf8'));
const flag="const reviewRequested=location.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(location.hostname)&&new URLSearchParams(location.search).get('r4-review')==='1';";
const enabled="const reviewRequested=!!document.querySelector('meta[name=\"cp-ea-original-revision\"]');";
function exact(s,a,b){if(s.split(a).length!==2)throw Error('Original-study source context changed: '+a.slice(0,80));return s.replace(a,()=>b);}
function blockEnd(text,start){
  if(text[start]!=='{')throw Error('Expected controller block');
  let depth=0,quote=null,escape=false,line=false,comment=false;
  for(let i=start;i<text.length;i++){
    const c=text[i],n=text[i+1];
    if(line){if(c==='\n')line=false;continue;}
    if(comment){if(c==='*'&&n==='/'){comment=false;i++;}continue;}
    if(quote){if(escape)escape=false;else if(c==='\\')escape=true;else if(c===quote)quote=null;continue;}
    if(c==='/'&&n==='/'){line=true;i++;continue;}if(c==='/'&&n==='*'){comment=true;i++;continue;}
    if(c==='"'||c==="'"||c==='`'){quote=c;continue;}
    if(c==='{')depth++;else if(c==='}'&&!--depth)return i;
  }
  throw Error('Unclosed controller block');
}
function restorePracticeBranches(text){
  // The reviewed overlay wraps the exact native history branch. Retain that
  // branch, including its real session caps and pass counters, byte for byte.
  let start=0;
  while((start=text.indexOf('if(reviewRequested){',start))!==-1){
    const open=start+'if(reviewRequested)'.length,end=blockEnd(text,open),head=text.slice(open+1,end);
    if(!/personalReview\.(?:assessment|submitAssessment|queryAttempt)\(/.test(head)){start=end+1;continue;}
    const next=/^\s*else\s*\{/.exec(text.slice(end+1));
    if(!next)throw Error('Missing original practice history branch');
    const other=end+1+next[0].lastIndexOf('{'),finish=blockEnd(text,other),native=text.slice(other+1,finish);
    text=text.slice(0,start)+native+text.slice(finish+1);start+=native.length;
  }
  return text;
}
function restoreFunction(candidate,original,needle){
  const from=original.indexOf(needle),to=candidate.indexOf(needle);
  if(from<0||to<0||original.indexOf(needle,from+1)>=0||candidate.indexOf(needle,to+1)>=0)throw Error('Native practice function changed');
  const a=original.indexOf('{',from),b=candidate.indexOf('{',to);
  return candidate.slice(0,to)+original.slice(from,blockEnd(original,a)+1)+candidate.slice(blockEnd(candidate,b)+1);
}

export async function buildOriginalLearningOverrides({assets,app='/Office_work/Excel_study/'}={}){
  if(!(assets instanceof Map))throw Error('Pinned original asset map required');
  const result=new Map(assets),original=new Map();
  for(const entry of pin.assets){
    const bytes=assets.get(app+entry.path);
    if(!bytes||bytes.length!==entry.bytes||sha(bytes)!==entry.sha256)throw Error('Original-study source pin drift: '+entry.path);
    original.set(entry.path,Buffer.from(bytes));
  }
  for(const name of ['excel-formula-page.js','excel-reference-page.js'])result.set(app+name,Buffer.from(await releasedControllerCandidate(name,original.get(name))));
  applyCurriculumReview(result,app);
  for(const [name,transform] of [
    ['excel-operations.js',section1OperationsDraftCandidate],['excel-practice-ribbon.js',section1RibbonDraftCandidate],
    ['excel-guided.js',section1GuideDraftCandidate],['excel-assessment.js',section1AssessmentDraftCandidate]])
    result.set(app+name,Buffer.from(transform(original.get(name).toString('utf8'))));
  const controllers=['excel-formula-page.js','excel-reference-page.js',...CURRICULUM_FAMILIES.map(f=>'excel-'+f+'-page.js'),'excel-query-page.js','Section_1_Study.html'];
  for(const name of controllers){
    let text=result.get(app+name).toString('utf8');
    text=restorePracticeBranches(text);
    if(name==='excel-formula-page.js')text=restoreFunction(text,original.get(name).toString('utf8'),"$('submit').addEventListener('click',()=>");
    if(name==='excel-reference-page.js'){
      text=restoreFunction(text,original.get(name).toString('utf8'),'function submit()');
      text=exact(text,'    else quizChecks++;','    quizChecks++;');
    }
    if(name==='excel-table-page.js')text=exact(text,'if(!reviewRequested)quizChecks++;','quizChecks++;');
    if(name==='Section_1_Study.html'){
      text=exact(text,'  function save(){if(reviewRequested)return;try{localStorage.setItem(key,JSON.stringify(state));}catch(e){}}',
        '  function save(){try{localStorage.setItem(key,JSON.stringify(state));}catch(e){}}');
      text=exact(text,'lessons:examples.guided(scenario,window.CommonplaceExcelGuidedLessons),resetWorksheet,\n    canStart:()=>!reviewRequested||!!personalReview?.available(),onStarted:id=>{if(reviewRequested)personalReview.guideStarted(id,scenario.id);},onAccepted:(action,done)=>{if(reviewRequested)personalReview.guideAccepted(action,done);}});',
        'lessons:examples.guided(scenario,window.CommonplaceExcelGuidedLessons),resetWorksheet});');
      text=exact(text,'    canSubmit:()=>!reviewRequested||!!personalReview?.available(),onSubmitted:(record,worksheet)=>{if(reviewRequested)personalReview.sectionAssessment(record,worksheet);},\n','');
    }
    if(name==='excel-query-page.js'){
      text=restoreFunction(text,original.get(name).toString('utf8'),"out('download').addEventListener('click',()=>");
      text=exact(text,'personalReview.queryQuiz(()=>adapter.quiz(input));','personalReview.quiz(input.selectedChoices,input.displayedQuestions);');
    }
    text=exact(text,flag,enabled);
    for(const name of ['released-personal-study','curriculum-personal-review'])
      if(text.includes('../../platform/learning-records/'+name+'.mjs'))text=exact(text,'../../platform/learning-records/'+name+'.mjs','/learner/original-learning.js');
    // Overlay status text describes the account-backed operation without
    // replacing any original lesson, worksheet, exercise or quiz interface.
    text=text.replaceAll('Local study review is not ready, or a save needs attention.','Study save is not ready, or a pending save needs attention.')
      .replaceAll('Local review is not ready, or a pending save needs attention.','Study save is not ready, or a pending save needs attention.')
      .replaceAll('Local review unavailable; no durable submission enabled.','Saved study unavailable.')
      .replaceAll('Local review unavailable: ','Saved study unavailable: ').replaceAll('Local review not ready','Study save not ready');
    if(/personalReview\.(?:assessment|submitAssessment|queryAttempt|queryQuiz|guideStarted|guideAccepted|sectionAssessment)\(/.test(text))throw Error('Personal assessment writer escaped restricted overlay');
    result.set(app+name,Buffer.from(text));
  }
  return result;
}
