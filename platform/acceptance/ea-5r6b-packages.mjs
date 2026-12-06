// Versioned professional package contract and learner-only projection.
// Uses only reviewed scenario identities; administrator text is inert data.
import {createHash} from 'node:crypto';
export const TEMPLATES=Object.freeze(['general-office','jp-ph-trade','ph-customer-quote','mechanical-engineering','monthly-expenses']);
export const DEFAULT_PACKAGE='00000000-0000-4000-8000-000000000001';
const id=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x);
const integer=x=>Number.isInteger(x)&&x>0&&x<=2147483647;
const text=(x,max,empty=false)=>typeof x==='string'&&x.length<=max&&(empty||x.trim().length>0)&&x.trim()===x&&!/[\u0000-\u001f\u007f]/.test(x);
const exact=(x,k)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
export const validTemplates=x=>Array.isArray(x)&&x.length===7&&x.every(t=>TEMPLATES.includes(t));
export function validPackage(p){
 return exact(p,['id','version','title','description','templates'])&&id(p.id)&&integer(p.version)&&
  text(p.title,100)&&text(p.description,300,true)&&validTemplates(p.templates);
}
export function validPackageAccess(a){
 return exact(a,['mask','package'])&&Number.isInteger(a.mask)&&a.mask>=1&&a.mask<=127&&validPackage(a.package);
}
export function publishArgs(d){
 return exact(d,['id','expected','title','description','templates'])&&
  (d.id===''&&d.expected===0||id(d.id)&&integer(d.expected))&&text(d.title,100)&&text(d.description,300,true)&&validTemplates(d.templates)?
  [d.id,d.expected,d.title,d.description,d.templates.join(',')]:null;
}
export function assignArgs(d){
 return exact(d,['id','revision','packageId','version'])&&id(d.id)&&integer(d.revision)&&id(d.packageId)&&integer(d.version)?
  [d.id,d.revision,d.packageId,d.version]:null;
}
const escape=x=>x.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const csp=s=>"'sha256-"+createHash('sha256').update(s,'utf8').digest('base64')+"'";
const startupFiles=new Set(['excel-formula-page.js','excel-reference-page.js','excel-table-page.js','excel-decision-page.js','excel-conditional-page.js','excel-lookup-page.js','excel-summary-page.js','excel-pivot-page.js','excel-chart-page.js','excel-import-page.js','excel-transform-page.js','excel-combine-page.js','excel-query-page.js']);
function defaults(s,template){return s.replace(/(['"])(?:general-office|jp-ph-trade)\1/g,(_,quote)=>quote+template+quote);}
function scenarios(s,template){
 const match=/  const scenarios=\[\r?\n([\s\S]*?)\r?\n  \];/.exec(s);
 if(!match)throw Error('Unreviewed scenario source');
 const rows=match[1].split(/\r?\n/);
 if(rows.length!==5||TEMPLATES.some(t=>rows.filter(r=>r.includes("{id:'"+t+"'")).length!==1))throw Error('Unreviewed scenario catalog');
 const selected=rows.find(r=>r.includes("{id:'"+template+"'"));
 if(!selected)throw Error('Unknown scenario');
 let result=s.replace(match[0],'  const scenarios=[\n'+selected.replace(/,\s*$/,'')+'\n  ];');
 // Preserve the original quiz choice order rather than changing assessment keys.
 result=result.replace('Math.max(0,scenarios.findIndex(item=>item.id===s.id))%3',String(TEMPLATES.indexOf(template)%3));
 return result;
}
const controls='html [hidden]{display:none!important}.ea-assigned-package{margin:12px 0;padding:12px 14px;border:1px solid #bfd4c5;border-radius:9px;background:#eff6ee;color:#18583c;overflow-wrap:anywhere;font:inherit}.ea-assigned-package strong{display:block}.ea-assigned-package small{display:block;margin-top:4px;color:#4c6555}.s1-example-picker{display:none!important}';
function lessonMarkup(s,template,p){
 // Keep the existing selectors in the DOM for the lesson engines, but never
 // expose them as learner controls. Only the assigned option is delivered.
 s=s.replace(/<label\b[^>]*>[^<]*<select\b[^>]*\bid="[^"]*scenario(?:-picker)?"[^>]*>[\s\S]*?<\/select>\s*<\/label>/gi,tag=>tag.replace('<label','<label hidden'));
 s=s.replace(/<label\b[^>]*\bfor="[^"]*scenario(?:-picker)?"[^>]*>[\s\S]*?<\/label>/gi,tag=>tag.replace('<label','<label hidden'));
 s=s.replace(/<select\b[^>]*\bid="[^"]*scenario(?:-picker)?"[^>]*>/gi,tag=>tag.replace('<select','<select hidden'));
 s=s.replace(/<a\b[^>]*\bhref="#[^"]*scenario(?:-picker)?"[^>]*>[\s\S]*?<\/a>/gi,tag=>tag.replace('<a','<a hidden'));
 s=s.replace(/ \(apply the new example above before downloading; applying it resets the worksheet\)\./g,'');
 s=s.replace(/Loading another example resets its query, source and quiz selection\./g,'Reloading the assigned example resets its query, source and quiz selection.');
 s=s.replace(/<small\b[^>]*>Choose a file example without changing your lesson, worksheet or quiz\.<\/small>/g,'');
 s=s.replace(/<small\b[^>]*>\(changes reset the current worksheet\)<\/small>/g,'');
 s=s.replace(/ \(choosing a different example resets the current worksheet\)\./g,'');
 s=s.replace(/Changing the professional example or formula skill resets the worksheet\./g,'Changing the formula skill resets the worksheet.');
 s=s.replace(/Choose (?:your |a )?lesson and example/gi,'Choose a lesson').replace(/Choose (?:your |a )?(?:professional )?example/gi,'Assigned example');
 // Existing inline scripts may contain a reviewed startup scenario literal.
 s=s.replace(/(<script\b[^>]*>)([\s\S]*?)(<\/script>)/gi,(all,open,code,close)=>/\bsrc\s*=/.test(open)?all:open+defaults(code,template)+close);
 const banner='<div class="ea-assigned-package"><strong>Learning package: '+escape(p.title)+'</strong><small>Version '+p.version+' · Your administrator selects the professional context.</small></div>';
 if(!s.includes('</head>'))throw Error('Unreviewed lesson document');
 s=s.replace('</head>','<style>'+controls+'</style></head>');
 // Insert as an ordinary element after the first main opening; the shared
 // session gate controls the entire document, including this banner.
 if(/<main\b[^>]*>/i.test(s))s=s.replace(/<main\b[^>]*>/i,tag=>tag+banner);
 else if(/<body\b[^>]*>/i.test(s))s=s.replace(/<body\b[^>]*>/i,tag=>tag+banner);
 else throw Error('Unreviewed document body');
 return s;
}
export function projectAssignedAsset(path,asset,access){
 if(!validPackageAccess(access))throw Error('Invalid package access');
 if(path==='/excel/index.html'){
  const p=access.package,body=String(asset.body);
  const banner='<p class="ea-assigned-package">Your learning package: <strong>'+escape(p.title)+'</strong> · Version '+p.version+'</p>';
  if(!body.includes('</head>')||!/<main\b[^>]*>/i.test(body))throw Error('Unreviewed launcher');
  return {...asset,body:body.replace('</head>','<style>'+controls+'</style></head>').replace(/<main\b[^>]*>/i,t=>t+banner)};
 }
 const match=/^\/excel\/section-([1-7])\/([^/]+)$/.exec(path);
 if(!match)return asset;
 const n=Number(match[1]),file=match[2];
 if(!(access.mask&(1<<(n-1))))throw Error('Foreign section package');
 const template=access.package.templates[n-1];
 if(file==='excel-scenarios.js')return {...asset,body:Buffer.from(scenarios(Buffer.from(asset.body).toString('utf8'),template))};
 if(startupFiles.has(file))return {...asset,body:Buffer.from(defaults(Buffer.from(asset.body).toString('utf8'),template))};
 if(file.endsWith('.html')){
  const body=lessonMarkup(String(asset.body),template,access.package);
  const hashes=[...body.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter(m=>!/\bsrc\s*=/.test(m[1])).map(m=>csp(m[2]));
  return {...asset,body,hashes};
 }
 return asset;
}
