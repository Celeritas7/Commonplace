/* F6D: bounded, versioned repeatable queries. All state belongs to this page session. */
(function(global){
  'use strict';
  const C=global.CommonplaceExcelCurriculum,T=global.CommonplaceExcelTransformFoundations,S=global.CommonplaceExcelScenarios;
  if(!C||!T||!S)throw Error('Load the released import and transformation curriculum first.');
  const columns=Object.freeze(['Code','Description','Group','Units','Amount']);
  const runtime=Object.freeze({id:'personal-repeatable-queries',version:1});
  const lesson=Object.freeze({id:'repeatable-query-refresh',version:1,title:'Repeatable queries and refresh',runtime,
    rubric:Object.freeze({id:'query-refresh-foundations',version:1})});
  const importRef={id:'personal-data-import',version:1},transformRef={id:'personal-data-transforms',version:1};
  const copy=x=>JSON.parse(JSON.stringify(x));
  const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  function freeze(value){if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;}
  function exact(value,keys){
    return !!value&&Object.getPrototypeOf(value)===Object.prototype&&Reflect.ownKeys(value).length===keys.length&&keys.every(key=>{
      const d=Object.getOwnPropertyDescriptor(value,key);return d&&d.enumerable&&Object.hasOwn(d,'value');
    });
  }
  function recipe(delimiter,options){
    if(![',',';','\t'].includes(delimiter)||!exact(options,['trim','removeBlank','units','amount','group','projection'])||
      typeof options.trim!=='boolean'||typeof options.removeBlank!=='boolean'||
      !['text','whole'].includes(options.units)||!['text','decimal'].includes(options.amount)||
      !(options.group===null||typeof options.group==='string'&&Array.from(options.group).length<=1000)||
      !['all','report'].includes(options.projection))throw Error('Choose explicit import, cleaning, types, filter and output settings.');
    const normalized={trim:options.trim,removeBlank:options.removeBlank,units:options.units,amount:options.amount,group:options.group,projection:options.projection};
    return freeze({runtime:{...runtime},delimiter,headers:true,options:normalized,steps:[
      {id:'trim',columns:options.trim?['Description','Group']:[]},
      {id:'remove-blank-rows',enabled:options.removeBlank},
      {id:'convert-types',types:columns.map(column=>({column,type:column==='Units'?options.units:column==='Amount'?options.amount:'text'}))},
      {id:'filter',filter:options.group===null?null:{column:'Group',value:options.group}},
      {id:'keep-columns',columns:options.projection==='report'?['Code','Description','Amount']:columns.slice()}
    ]});
  }
  function canonicalRecipe(value){
    if(!exact(value,['runtime','delimiter','headers','options','steps'])||
      !exact(value.runtime,['id','version'])||value.runtime.id!==runtime.id||value.runtime.version!==runtime.version||value.headers!==true)
      throw Error('An exact version-1 query recipe is required.');
    const expected=recipe(value.delimiter,value.options);
    if(!equal(value.steps,expected.steps))throw Error('The applied steps must match the saved instructions in their original order.');
    return expected;
  }
  function run(saved,text){
    const q=canonicalRecipe(saved);
    const source=C.previewDelimitedData(importRef,text,{delimiter:q.delimiter,headers:true});
    const missing=columns.filter(column=>!source.columns.includes(column));
    const extra=source.columns.filter(column=>!columns.includes(column));
    if(missing.length||extra.length)throw Error('Source schema changed. '+(missing.length?'Missing columns: '+missing.join(', ')+'. ':'')+
      (extra.length?'Unexpected columns: '+extra.join(', ')+'.':'')+' Restore the expected headers before refreshing.');
    const [trim,blank,types,filter,keep]=q.steps;
    const result=C.transformImportedData(transformRef,source,{trimColumns:trim.columns,removeBlankRows:blank.enabled,
      types:types.types,filter:filter.filter,keepColumns:keep.columns});
    return freeze({recipe:q,input:result.input,columns:result.columns,columnTypes:result.columnTypes,
      rows:result.rows,rowCount:result.rowCount,columnCount:result.columnCount,sourceRows:result.sourceRows});
  }
  function csv(headers,rows,delimiter){
    const quote=value=>value.includes(delimiter)||/["\r\n]/.test(value)?'"'+value.replace(/"/g,'""')+'"':value;
    return [headers,...rows].map(row=>row.map(quote).join(delimiter)).join('\n')+'\n';
  }
  function exercise(scenarioId,version,mode){
    if(version!==1||!['guided','independent'].includes(mode)||!S.list().some(x=>x.id===scenarioId&&x.version===version))
      throw Error('Choose an exact version-1 professional context and mode.');
    const ex=T.exercise('shape-imported-table',scenarioId,version,mode);
    const src=C.previewDelimitedData(importRef,ex.source,{delimiter:ex.delimiter,headers:true});
    const group=ex.targetGroup;
    const next=src.rows.map(row=>row.slice()),added=next[0].slice();
    added[0]=String(Number(added[0])+90).padStart(5,'0');
    added[1]=added[1].trim()+' — new record';added[3]='9';added[4]=mode==='guided'?'125.50':'275.25';
    next.push(added);
    const invalid=next.map(row=>row.slice());invalid[1][4]='not a number';
    const missing=next.map(row=>row.slice(0,4));
    return freeze({lesson:{...lesson},scenario:ex.scenario,mode,dataset:{id:'f6d-repeatable-query-refresh-'+scenarioId+'-'+mode,version:1},
      delimiter:ex.delimiter,group,original:ex.source.replace(/\r\n/g,'\n'),updated:csv(columns,next,ex.delimiter),
      missing:csv(columns.slice(0,4),missing,ex.delimiter),invalid:csv(columns,invalid,ex.delimiter),
      expected:recipe(ex.delimiter,{trim:true,removeBlank:true,units:'whole',amount:'decimal',group,projection:'report'})});
  }
  function createSession(scenarioId,version,mode){
    const ex=exercise(scenarioId,version,mode);
    let saved=null,original=null,last=null,error=null,failures=new Set(),successes=0;
    function save(draft,text){
      try{
        const next=run(draft,text);
        saved=next.recipe;original=last=next;error=null;failures=new Set();successes=0;
        return {ok:true};
      }catch(e){error=String(e.message);return {ok:false,error};}
    }
    function refresh(text){
      if(!saved){error='Create a query before refreshing.';return {ok:false,error};}
      try{
        const next=run(saved,text);
        last=next;error=null;successes++;
        return {ok:true};
      }catch(e){
        error=String(e.message);
        if(equal(saved,ex.expected)&&last.input.source===ex.updated){
          if(text===ex.missing)failures.add('missing');
          if(text===ex.invalid)failures.add('invalid');
        }
        return {ok:false,error};
      }
    }
    function state(text,draft){
      let unsaved=true;
      try{unsaved=!saved||!equal(saved,canonicalRecipe(draft));}catch{}
      return freeze({saved,original,last,error,unsaved,
        fresh:!!last&&last.input.source===text&&!error,successfulRefreshes:successes,
        rowDelta:last&&original?last.rowCount-original.rowCount:null});
    }
    function grade(text,draft,comparison){
      const current=state(text,draft);
      const expectedOriginal=run(ex.expected,ex.original),expectedUpdated=run(ex.expected,ex.updated);
      const criteria=[
        {id:'recipe',label:'Saved exact import settings and ordered applied steps',passed:!current.unsaved&&equal(saved,ex.expected)},
        {id:'original',label:'Created the query from the original example',passed:equal(original,expectedOriginal)},
        {id:'refresh',label:'Refreshed the revised example with the same saved recipe',passed:current.fresh&&successes>0&&equal(last,expectedUpdated)},
        {id:'missing',label:'Missing-column refresh failed without replacing the revised result',passed:failures.has('missing')},
        {id:'invalid',label:'Invalid-number refresh failed without replacing the revised result',passed:failures.has('invalid')},
        {id:'comparison',label:'Correctly compared original and refreshed row counts',passed:comparison===String(expectedUpdated.rowCount-expectedOriginal.rowCount)}
      ];
      const score=criteria.filter(x=>x.passed).length;
      return freeze({score,maxScore:criteria.length,passed:score===criteria.length,criteria});
    }
    return Object.freeze({exercise:ex,save,refresh,state,grade});
  }
  global.CommonplaceExcelQueryFoundations=Object.freeze({runtime,lesson,recipe,run,exercise,createSession});
})(window);
