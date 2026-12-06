// Review-only follow-on to the exact EA-5R6B package bridge.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {preparePackageUpgrade} from './ea-5r6b-package-upgrade.mjs';
const hash=x=>createHash('sha256').update(x).digest('hex');
const one=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Workbook bridge anchor mismatch');return s.replace(a,()=>b);};
export async function prepareWorkbookUpgrade({mode}={}){
 if(mode!=='review-only')throw Error('Review-only workbook upgrade required');
 const prior=await preparePackageUpgrade({mode});
 const marker='create or replace function cp_excel_rpc_private.invoke(';
 if(prior.forward.split(marker).length!==2)throw Error('Missing package bridge');
 const tail=prior.forward.slice(prior.forward.indexOf(marker));
 const original=tail.slice(0,tail.indexOf('$$;')+3);
 if(original.split('$$').length!==3)throw Error('Unexpected package bridge');
 const ddl=await readFile(new URL('./ea-5r6c-workbooks.sql',import.meta.url),'utf8');
 let updated=one(original,'octet_length(request)>8192',"octet_length(request)>(case when capability='admin' then 750000 else 8192 end)");
 updated=one(updated,"a:=p->'args'; op:=p->>'op';","a:=p->'args'; op:=p->>'op';\n if octet_length(request)>8192 and not(capability='admin' and op='workbook_admin' and a->>2='save') then return denied; end if;");
 const before=" when capability='delivery' and op='close_session'";
 const branch=(cap,op)=>" when capability='"+cap+"' and op='"+op+"' and jsonb_array_length(a)=4 and "+[0,1,2,3].map(i=>"jsonb_typeof(a->"+i+")='string'").join(' and ')+" then\n  result:=coalesce(cp_excel_private."+op+"(a->>0,a->>1,a->>2,(a->>3)::jsonb),'null'::jsonb);\n";
 updated=one(updated,before,branch('admin','workbook_admin')+branch('delivery','workbook_learner')+before);
 const guard=def=>"do $wb_guard$\nbegin\n if not exists(select 1 from pg_catalog.pg_proc p where p.oid=pg_catalog.to_regprocedure('cp_excel_rpc_private.invoke(text,bigint,text,text,text)') and p.proowner='cp_excel_owner'::pg_catalog.regrole and p.prosecdef and p.proconfig=array['search_path=pg_catalog, pg_temp']::text[] and p.prosrc=$wb_body$"+def.split('$$')[1]+"$wb_body$) then raise exception 'Workbook bridge source or authority mismatch'; end if;\nend\n$wb_guard$;\n";
 const begin="-- EA-5R6C REVIEW ONLY. No hosted installation authorization.\nbegin;\nset local role cp_excel_owner;\nset local lock_timeout='5s';\nlock table cp_excel_rpc_private.capability_keys,cp_excel_rpc_private.nonces in access exclusive mode nowait;\n";
 const forward=begin+guard(original)+ddl+'\n'+updated+'\ncommit;\n';
 const rollback=begin+guard(updated)+original+'\ncommit;\n';
 return Object.freeze({forward,rollback,forwardSha256:hash(forward),rollbackSha256:hash(rollback),hostedInstallationAuthorized:false,rollbackPolicy:'Disable workbook flag first; restore exact EA-5R6B dispatcher. Retain all workbook bytes and pins. Re-enable only after retained schema review.'});
}
