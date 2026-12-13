// Synthetic complete-evidence fixtures; no actual learner data.
import {readFileSync} from "node:fs";
const names=["formula-syntax","excel-curriculum","excel-scenarios","excel-table-foundations","excel-decision-foundations","excel-conditional-foundations","excel-lookup-foundations","excel-summary-foundations","excel-pivot-foundations","excel-chart-foundations","excel-import-foundations","excel-transform-foundations","excel-combine-foundations","excel-query-foundations","excel-tutorial-workbooks","excel-query-export"];
export function releasedAdvanced(){const win={};for(const name of names)new Function("window","TextEncoder",readFileSync(new URL("../../../Office_work/Excel_study/"+name+".js",import.meta.url),"utf8"))(win,TextEncoder);return win;}
export function goodEvidence(f,E,x){
 const l=x.lesson;
 switch(f){
 case "table":{let state=E.initial(x);const g=l.goal;
  if(g.formats)for(const [column,format] of Object.entries(g.formats))state=E.apply(state,{type:"set-format",column,format:format==="scenario-currency"?x.currency.toLowerCase():format});
  if(g.table)state=E.apply(state,{type:"create-table",...g.table});
  if(g.sort)state=E.apply(state,{type:"sort",...g.sort});
  if(g.filters)state=E.apply(state,{type:"filter",...g.filters});
  if(g.validation)for(const [column,enabled] of Object.entries(g.validation))state=E.apply(state,{type:"set-validation",column,enabled});
  return {state};}
 case "decision":return {cells:x.values,formulas:Object.fromEntries([2,3,4].map(n=>["D"+n,'=IF(B'+n+'>=C'+n+',"Ready","Review")']))};
 case "conditional":return {cells:x.values,rule:E.apply({...l.worksheet.goal,threshold:x.threshold})};
 case "lookup":case "summary":return {cells:x.values,formula:l.worksheet.formula};
 case "pivot":return {layout:l.goal,snapshot:E.capture(x.values),current:x.values};
 case "chart":return {config:l.goal,draftConfig:l.goal,snapshot:E.capture(x.values),current:x.values,insight:E.view(l.goal,E.capture(x.values)).insight};
 case "import":{const settings={delimiter:x.delimiter,headers:true};return {sourceKind:"sample",source:x.source,settings,preview:E.preview(x.source,settings)};}
 case "transform":{const settings={delimiter:x.delimiter,headers:true},g=l.goal,config={trimColumns:g.trimColumns,removeBlankRows:g.removeBlankRows,types:g.types,filter:g.filter==="first-group"?{column:"Group",value:x.targetGroup}:null,keepColumns:g.keepColumns};return {source:x.source,settings,config,result:E.transform(E.capture(x.source,settings),config)};}
 case "combine":{const sources=Object.fromEntries(["left","right"].map(s=>[s,{text:x.sources[s].source,settings:{delimiter:x.sources[s].delimiter,headers:true}}])),config=l.goal.config;return {sources,config,result:E.combine(E.capture(sources.left.text,sources.left.settings),E.capture(sources.right.text,sources.right.settings),config)};}
 }
}
export function gradeEvidence(f,E,x,v){
 switch(f){
 case "table":return E.grade(x,v.state);
 case "decision":return E.grade(x,v.formulas,v.cells);
 case "conditional":return E.grade(x,v.rule,v.cells);
 case "lookup":case "summary":return E.grade(x,v.formula,v.cells);
 case "pivot":return E.grade(x,v.layout,v.snapshot,v.current);
 case "chart":return E.grade(x,v.config,v.snapshot,v.current,v.insight);
 case "import":return E.grade(x,v.preview,v.source,v.settings);
 case "transform":return E.grade(x,v.result,v.source,v.settings,v.config);
 case "combine":return E.grade(x,v.result,v.sources,v.config);
 }
}
