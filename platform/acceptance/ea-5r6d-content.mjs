// Small versioned, data-only lesson supplements. No HTML, script, URL or formula evaluation.
import {pages} from './ea-5r2-section-runtime.mjs';
import {validLessonImage} from './ea-5r7-image-runtime.mjs';
export const CONTENT_TYPES=Object.freeze(['explanation','example','dataset','guided','assignment','quiz','solution']);
export const MAX_CONTENT_VERSIONS=120;
export const MAX_BLOCK_BYTES=2600;
const encoder=new TextEncoder();
const bytes=x=>encoder.encode(JSON.stringify(x)).length;
const exact=(x,k)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x);
const pos=x=>Number.isInteger(x)&&x>0&&x<=2147483647;
const zero=x=>x===0||pos(x);
const text=(x,n)=>typeof x==='string'&&x.trim().length>0&&[...x].length<=n&&!/[\u0000-\u0008\u000b-\u001f\u007f]/.test(x);
const cell=x=>typeof x==='number'?Number.isFinite(x)&&Math.abs(x)<=1e12:typeof x==='string'&&[...x].length<=160&&!/[\u0000-\u001f\u007f]/.test(x);
export const validLessonTarget=(section,lesson)=>Number.isInteger(section)&&section>=1&&section<=7&&typeof lesson==='string'&&(lesson===''||pages[section-1].includes(lesson));
const scope=(id,v)=>id===''&&v===0||uuid(id)&&pos(v);
export function validBlocks(kind,blocks,{learner=false}={}){
 if(!CONTENT_TYPES.includes(kind)||!Array.isArray(blocks)||!blocks.length||blocks.length>12||bytes(blocks)>MAX_BLOCK_BYTES+(learner?500:0))return false;
 if(kind==='dataset'&&!blocks.some(b=>b?.kind==='table'))return false;
 if(kind==='quiz'&&!blocks.some(b=>b?.kind==='question'))return false;
 return blocks.every(b=>{
  if(b?.kind==='paragraph')return exact(b,['kind','text'])&&text(b.text,1200);
  if(b?.kind==='formula')return exact(b,['kind','text'])&&text(b.text,300)&&b.text.startsWith('=')&&!/[\r\n\t]/.test(b.text);
  if(b?.kind==='table'){
   return exact(b,['kind','headers','rows'])&&Array.isArray(b.headers)&&b.headers.length>=1&&b.headers.length<=8&&
    b.headers.every(h=>text(h,60)&&!/[ \t]*\n/.test(h))&&new Set(b.headers).size===b.headers.length&&
    Array.isArray(b.rows)&&b.rows.length>=1&&b.rows.length<=16&&b.rows.every(row=>Array.isArray(row)&&row.length===b.headers.length&&row.every(cell));
  }
  if(b?.kind==='question'){
   return kind==='quiz'&&exact(b,learner?['kind','prompt','choices']:['kind','prompt','choices','answer','explanation'])&&text(b.prompt,600)&&
    Array.isArray(b.choices)&&b.choices.length>=2&&b.choices.length<=6&&b.choices.every(c=>text(c,200))&&new Set(b.choices).size===b.choices.length&&
    (learner||Number.isInteger(b.answer)&&b.answer>=0&&b.answer<b.choices.length&&text(b.explanation,600));
  }
  return false;
 });
}
const meta=d=>validLessonTarget(d.section,d.lesson)&&scope(d.packageId,d.packageVersion)&&CONTENT_TYPES.includes(d.kind)&&text(d.title,100)&&d.title.trim()===d.title;
const fields=['id','version','revision','status','section','lesson','packageId','packageVersion','kind','title','blocks'];
export function validContentRecord(d,{learner=false}={}){
 return exact(d,fields)&&uuid(d.id)&&pos(d.version)&&pos(d.revision)&&['draft','published','archived'].includes(d.status)&&(!learner||d.status==='published')&&meta(d)&&validBlocks(d.kind,d.blocks,{learner});
}
export function saveContentArgs(d){
 if(!exact(d,['op','id','version','expected','section','lesson','packageId','packageVersion','kind','title','blocks'])||!meta(d)||!validBlocks(d.kind,d.blocks)||bytes(d)>3700)return null;
 if(d.op==='new')return d.id===''&&d.version===0&&d.expected===0?[d]:null;
 return ['edit','revise'].includes(d.op)&&uuid(d.id)&&pos(d.version)&&pos(d.expected)?[d]:null;
}
export function transitionContentArgs(d){
 return exact(d,['op','id','version','expected','expectedCurrent'])&&['publish','archive','restore'].includes(d.op)&&uuid(d.id)&&pos(d.version)&&pos(d.expected)&&zero(d.expectedCurrent)?[d]:null;
}
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const titles={explanation:'Explanation',example:'Professional example',dataset:'Dataset',guided:'Guided practice',assignment:'Independent assignment',quiz:'Quiz questions',solution:'Solution and explanation'};
export function projectContentAsset(path,asset,records,access,{performance=false,images=[]}={}){
 const m=/^\/excel\/section-([1-7])\/([^/]+\.html)$/.exec(path);
 if(!m)return asset;
 const n=Number(m[1]);
 if(!validLessonTarget(n,m[2])||!Array.isArray(records)||records.length>MAX_CONTENT_VERSIONS||
  !records.every(v=>validContentRecord(v,{learner:true})&&v.section===n&&(v.lesson===''||v.lesson===m[2])&&
   (v.packageId===''||v.packageId===access.package.id&&v.packageVersion===access.package.version))||
  new Set(records.map(v=>v.id)).size!==records.length)throw Error('Invalid content projection');
 if(!Array.isArray(images)||images.length>100||!images.every(i=>validLessonImage(i)&&!i.retired&&records.some(v=>v.id===i.contentId&&v.version===i.version))||new Set(images.map(i=>i.id)).size!==images.length)throw Error('Invalid image projection');
 const figures=v=>images.filter(i=>i.contentId===v.id&&i.version===v.version).map(i=>'<figure class="ea-lesson-image"><img src="/learner/content/images/file/'+i.id+'" alt="'+esc(i.alt)+'" loading="lazy" decoding="async" style="display:block;max-width:100%;height:auto">'+(i.caption?'<figcaption>'+esc(i.caption)+'</figcaption>':'')+'</figure>').join('');
 if(!records.length)return asset;
 const block=(b,index,id)=>{
  if(b.kind==='paragraph')return '<p class="ea-content-text">'+esc(b.text)+'</p>';
  if(b.kind==='formula')return '<pre><code>'+esc(b.text)+'</code></pre>';
  if(b.kind==='table')return '<div class="ea-content-scroll"><table><thead><tr>'+b.headers.map(h=>'<th scope="col">'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+b.rows.map(row=>'<tr>'+row.map(c=>'<td>'+esc(c)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
  if(performance)return '<fieldset class="ea-quiz-question" data-ea-question><legend>'+esc(b.prompt)+'</legend>'+b.choices.map((c,i)=>'<label><input type="radio" name="ea-q-'+id+'-'+index+'" value="'+i+'"> '+esc(c)+'</label>').join('')+'</fieldset>';
  return '<p class="ea-content-text"><strong>'+esc(b.prompt)+'</strong></p><ol type="A">'+b.choices.map(c=>'<li>'+esc(c)+'</li>').join('')+'</ol>';
 };
 const markup='<section class="ea-content-supplements" aria-label="Additional learning content"><h2>Additional learning content</h2><p>Prepared by your administrator. The original Excel lesson is unchanged.</p>'+records.map(v=>'<details class="ea-content-card" data-content-id="'+v.id+'" data-content-version="'+v.version+'"><summary>'+esc(v.title)+' <small> · '+titles[v.kind]+' · v'+v.version+'</small></summary>'+v.blocks.map((b,i)=>block(b,i,v.id)).join('')+figures(v)+(performance?(v.kind==='quiz'?'<button type="button" data-ea-record="quiz">Submit quiz attempt</button><p data-ea-result role="status"></p>':['explanation','example','dataset','guided','assignment'].includes(v.kind)?'<button type="button" data-ea-record="material">Mark material complete</button><p data-ea-result role="status"></p>':''):(v.kind==='quiz'?'<p><small>Review questions only. Scored attempts and learning history are not enabled yet.</small></p>':''))+'</details>').join('')+'</section>';
 const css='<style>.ea-content-supplements{margin:18px 0;padding:16px;border:1px solid #c9dacd;border-radius:12px;background:#f4f8f4;color:#184d37;overflow-wrap:anywhere;min-width:0}.ea-content-supplements h2{font-size:1.15rem;margin:0 0 8px}.ea-content-card{background:white;border:1px solid #c9dacd;border-radius:8px;padding:12px;margin:8px 0}.ea-content-card summary{cursor:pointer;font-weight:600}.ea-content-card small{font-weight:400}.ea-content-text{white-space:pre-wrap}.ea-content-scroll{overflow-x:auto;max-width:100%}.ea-content-scroll table{border-collapse:collapse;width:auto;min-width:0}.ea-content-scroll td,.ea-content-scroll th{border:1px solid #c9dacd;padding:6px 10px}.ea-content-card pre{white-space:pre-wrap;overflow-wrap:anywhere}</style>';
 let body=String(asset.body);
 if(!body.includes('</head>')||!/<\/(?:main|body)>/i.test(body))throw Error('Unreviewed lesson document');
 body=body.replace('</head>',css+'</head>');
 body=/<\/main>/i.test(body)?body.replace(/<\/main>/i,t=>markup+t):body.replace(/<\/body>/i,t=>markup+t);
 return {...asset,body};
}
