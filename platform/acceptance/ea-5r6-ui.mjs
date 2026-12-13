// EA-5R6 hosted presentation only. No authorization decisions, storage,
// provider requests, account mutations or static route exposure.
import {createHash} from 'node:crypto';
import {pages,scopePath} from './ea-5r2-section-runtime.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const csp=s=>"'sha256-"+createHash('sha256').update(s,'utf8').digest('base64')+"'";
const owners=new Map(pages.flatMap((group,i)=>group.map(file=>[file,i+1])));
const allowed=(mask,n)=>Boolean(mask&(1<<(n-1)));
const exact=(s,a,b)=>{
 if(s.split(a).length!==2)throw Error('EA-5R6 homepage structure changed: '+a.slice(0,60));
 return s.replace(a,()=>b);
};
const one=(s,pattern,fn)=>{
 let count=0;
 const out=s.replace(pattern,(...args)=>{count++;return fn(...args);});
 if(count!==1)throw Error('EA-5R6 homepage structure changed');
 return out;
};
// Match the original _lib/gate.js palette, mark, type, spacing and card.
// Only the server-reviewed OAuth forms are used on this origin.
const style=':root{color-scheme:light}*{box-sizing:border-box}body{margin:0;min-height:100vh;min-height:100dvh;display:grid;place-items:center;padding:16px;background:#f6f1e7;color:#2b241c;font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}.g-card{width:min(380px,100%);background:#fffdf7;border:1px solid #e3d8c6;border-radius:18px;padding:26px 24px 22px;box-shadow:0 18px 50px -20px rgba(60,40,10,.35)}.g-mark{width:42px;height:42px;border-radius:12px;background:#2b241c;color:#fffdf7;display:grid;place-items:center;font:700 20px/1 Georgia,serif;margin-bottom:14px}h1{font:700 22px/1.2 Georgia,"Times New Roman",serif;margin:0 0 4px}.g-sub{margin:0 0 18px;color:#7a6a55;font-size:14px}.g-google,.g-ghost{width:100%;min-height:44px;display:flex;align-items:center;justify-content:center;gap:10px;text-decoration:none;border:1px solid #d8cbb8;border-radius:10px;font:600 15px/1.3 system-ui,sans-serif;background:#fff;color:#2b241c;cursor:pointer;padding:8px 12px}.g-ghost{margin-top:12px;background:transparent;color:#5a4632}.g-google span{font:bold 20px Arial,sans-serif;color:#4285f4}.g-msg{margin:12px 0;font-size:13.5px;min-height:1.5em;color:#5a4632}.g-foot{color:#7a6a55;font-size:12px;margin:18px 0 0;text-align:center}a{color:#5a4632}button:focus-visible,a:focus-visible{outline:2px solid #8a5a2b;outline-offset:3px}button:disabled{opacity:.6;cursor:default}';
const htmlType='text/html; charset=utf-8';
const loginPath=role=>role==='admin'?'/admin/account':'/account';
const card=(body,script=false)=>'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Commonplace</title><style>'+style+'</style>'+(script?'<script src="/account.js" defer></script>':'')+'</head><body><main class="g-card"><div class="g-mark" aria-hidden="true">C</div><h1>Commonplace</h1>'+body+'</main></body></html>';
const lockIcon='<svg class="arrow" aria-hidden="true" focusable="false" viewBox="0 0 16 18"><rect x="2" y="8" width="12" height="9" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5 8V5a3 3 0 0 1 6 0v3" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';
const lockedNote='<p class="ea-locked-note">Locked · Not currently assigned</p>';
const extraCss='.ea-locked-card{background:#edeae2;border-color:#d1ccbf;color:#626b60;cursor:default}.ea-locked-card:hover{transform:none;box-shadow:none}.ea-locked-card .mini{filter:grayscale(.65)}.ea-locked-card .arrow{color:#626b60}.ea-locked-note{color:#566052;font-size:12px;font-weight:650;margin:6px 0 0}.ea-online-note{font-size:13px;color:var(--muted);margin:12px 0}.crumb span{min-width:0}';
const anchor=/<a\b[^>]*>[\s\S]*?<\/a>/g;
function projectHome(template,mask,context){
 if(!Number.isInteger(mask)||mask<1||mask>127||!/^[a-f0-9]{64}$/.test(context??''))throw Error('Authorized homepage context required');
 const count=pages.filter((_,i)=>allowed(mask,i+1)).length;
 let html=exact(template,'__EA_CONTEXT__',context);
 html=html.replaceAll('href="/platform/auth/index.html?account"','href="/account"');
 html=one(html,/<nav class="crumb"[^>]*>[\s\S]*?<\/nav>/g,()=>'<nav class="crumb" aria-label="Breadcrumb"><span>Commonplace</span><span class="sep" aria-hidden="true">/</span><span aria-current="page">Excel Study</span></nav>');
 html=one(html,/<div class="facts">[^\n]*<\/div>/g,()=>'<div class="facts"><div><strong>'+count+' / 7</strong><span>approved sections</span></div><div>Online study</div></div>');
 html=exact(html,'<span class="count">7 available</span>','<span class="count">'+count+' available</span>');
 html=exact(html,'<section class="panel"><h2>Online study</h2><p>Use your approved Google account while connected. Practice stays in this page; workbook and CSV downloads remain available.</p></section>','<p class="ea-online-note">Study while connected. Your practice stays in the open lesson; files for approved sections can be downloaded.</p>');
 let lessons=0;
 html=html.replace(/<a class="lesson" href="(Section_([1-7])_Study\.html)" aria-label="([^"]+)">([\s\S]*?)<\/a>/g,(_tag,file,num,label,body)=>{
  const n=Number(num);if(owners.get(file)!==n)throw Error('Unexpected lesson card');lessons++;
  if(allowed(mask,n))return '<a class="lesson" data-section="'+n+'" href="'+file+'" aria-label="'+label+'">'+body+'</a>';
  body=exact(body,'</p></div>','</p>'+lockedNote+'</div>');
  body=one(body,/<svg class="arrow"[^>]*>[\s\S]*?<\/svg>/g,()=>lockIcon);
  return '<article class="lesson ea-locked-card" data-section="'+n+'" aria-label="'+label+' · Locked">'+body+'</article>';
 });
 if(lessons!==7)throw Error('Expected seven illustrated lesson cards');
 let tasks=0;
 html=html.replace(/<article class="task">([\s\S]*?)<\/article>/g,(_tag,body)=>{
  const n=Number(/<div class="index">SECTION 0([1-7])<\/div>/.exec(body)?.[1]);
  if(!n)throw Error('Unexpected practice/workbook card');tasks++;
  return '<article class="task'+(allowed(mask,n)?'':' ea-locked-card')+'" data-section="'+n+'">'+(allowed(mask,n)?body:body.replace(anchor,'')+lockedNote)+'</article>';
 });
 if(tasks!==15)throw Error('Practice/workbook source structure changed');
 // The original Section 7 file links live in a workbook note rather than a
 // card. Preserve those exact approved links in a matching illustrated card.
 html=one(html,/<p class="note">Section 6 conditional-summary,[\s\S]*?<\/p>/g,tag=>{
  const links=[...tag.matchAll(anchor)].map(m=>m[0]);
  if(links.length!==5)throw Error('Section 7 file navigation changed');
  return '<article class="task'+(allowed(mask,7)?'':' ea-locked-card')+'" data-section="7"><div class="task-head"><div class="mini"><svg aria-hidden="true" focusable="false"><use href="#m-query"/></svg></div><div><div class="index">SECTION 07</div><h3>Data import and preparation files</h3></div></div>'+(allowed(mask,7)?links.join(''):lockedNote)+'</article><p class="note">Open an approved lesson to use its practice files and workbook generators.</p>';
 });
 html=one(html,/<section class="pane" id="roadmap">[\s\S]*?<\/section>/g,tag=>{
  tag=one(tag,/<p class="note">[\s\S]*?<\/p>/g,()=>'<p class="note">Explore the seven-section curriculum in Learn. Your administrator can assign more sections.</p>');
  return allowed(mask,7)?tag:tag.replace('Next in Section 7','Section 7 · Locked').replace('class="planned-item"','class="planned-item ea-locked-card"').replace('Repeat queries · refresh · export','Locked · Not currently assigned');
 });
 html=one(html,/<footer class="foot">[\s\S]*?<\/footer>/g,()=>'<footer class="foot"><span>Commonplace · Private online Excel study</span><a href="/account">Account / sign out</a></footer>');
 html=html.replace('</style>','\n'+extraCss+'\n</style>');
 // Server-side projection of every navigation target, including fragment links.
 // If a new or unexpected link appears, fail closed rather than expose it.
 html=html.replace(/href="(Section_[A-Za-z0-9_]+\.html)(#[A-Za-z0-9_-]+)?"/g,(_tag,file,fragment='')=>{
  const n=owners.get(file);
  if(!n||!allowed(mask,n))throw Error('Unapproved homepage link');
  return 'href="'+scopePath(n,file)+fragment+'"';
 });
 for(const [,href] of html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)){
  if(href==='/account'||href==='/excel/index.html'||/^#[a-z]+$/.test(href))continue;
  const m=/^\/excel\/section-([1-7])\/(Section_[A-Za-z0-9_]+\.html)(?:#[A-Za-z0-9_-]+)?$/.exec(href);
  if(!m||owners.get(m[2])!==Number(m[1])||!allowed(mask,Number(m[1])))throw Error('Unreviewed homepage navigation');
 }
 return html;
}
export function createHostedUi(bytes,expectedSha256){
 if(!Buffer.isBuffer(bytes)||bytes.length>200000||!/^[a-f0-9]{64}$/.test(expectedSha256??'')||sha(bytes)!==expectedSha256)throw Error('Exact compiled homepage required');
 const template=bytes.toString('utf8');
 if(template.split('__EA_CONTEXT__').length!==2||!template.includes('data-ea-locked')||!template.includes('src="/excel/_access.js"')||/<script[^>]*src="(?!\/excel\/_access\.js")/i.test(template))throw Error('Compiled homepage not reviewed');
 const hashes=[...template.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter(m=>!/\bsrc\s*=/.test(m[1])).map(m=>csp(m[2]));
 // Validate projection before accepting any request.
 projectHome(template,127,'0'.repeat(64));projectHome(template,1,'0'.repeat(64));
 return Object.freeze({
  styleHash:csp(style),loginPath,
  account(role){
   if(role!=='admin'&&role!=='learner')throw Error('Unknown login role');
   const admin=role==='admin';
   const description=admin?'Sign in to manage learner access.':'Sign in to continue your Excel studies.';
   const destination=admin?'/admin/studio':'/excel/index.html';
   return {type:htmlType,body:card('<p class="g-sub">'+description+'</p><p id="status" class="g-msg" role="status">Preparing secure sign-in…</p><form method="post" action="/auth/'+role+'/start"><button class="g-google" disabled><span aria-hidden="true">G</span>Continue with Google</button></form><form method="post" action="/'+role+'/logout"><button class="g-ghost" disabled>Sign out</button></form><p><a href="'+destination+'">Continue to '+(admin?'Admin Studio':'Excel Study')+'</a></p><p class="g-foot">'+(admin?'Admin Studio':'Private study workspace')+'</p>',true)};
  },
  failure(role,state,status){
   const title=state==='unassigned'?'Access awaiting approval':status===401?'Sign-in required':state==='unavailable'?'Sign-in temporarily unavailable':'Access unavailable';
   const message=state==='unassigned'?'Your Google identity has been verified. Ask your administrator to activate your Excel sections, then sign in again.':status===401?'Your session may have expired, or your access may have changed. Sign in again with your approved Google account.':state==='unavailable'?'Please reconnect and try signing in again.':'You do not have access to this page, or sign-in was not completed. Sign in again with your approved Google account or contact your administrator.';
   return card('<h2>'+title+'</h2><p class="g-sub">'+message+'</p><a class="g-google" href="'+loginPath(role)+'">Sign in again</a>');
  },
  index(mask,context){
   const body=projectHome(template,mask,context);
   const actual=[...body.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter(m=>!/\bsrc\s*=/.test(m[1])).map(m=>csp(m[2]));
   if(JSON.stringify(actual)!==JSON.stringify(hashes))throw Error('Unexpected homepage executable change');
   return {body,type:htmlType,hashes:[...hashes]};
  },
  lessonAsset(path,asset){
   if(path.endsWith('/_access.js')){
    const body=Buffer.from(asset.body).toString('utf8').replace('Access is unavailable. Reopen Account to continue.','Your online access is unavailable. Sign in again or contact your administrator.');
    return {...asset,body:Buffer.from(body)};
   }
   if(path.endsWith('.html')){
    const body=String(asset.body).replaceAll('<span class="sync-note" style="font-size:12px">Saved on this device</span>','<span class="sync-note" style="font-size:12px">Practice stays in this open lesson</span>').replaceAll('>Account / reconnect</a>','>Sign in again</a>');
    return {...asset,body};
   }
   return asset;
  }
 });
}
