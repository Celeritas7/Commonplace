/* F5D-3: native Excel chart objects with linked formula summaries. Guided data only. */
(function(global){
  'use strict';
  const P=global.CommonplaceExcelWorkbookPackaging,A=global.CommonplaceExcelChartFoundations;
  const {zip,parts,esc,cell,scenarioFor,XML,REL,PKG,MIME}=P;
  const tasks=[
    {id:'chart-group-amounts',name:'01 Group chart',goal:{type:'column',category:'group',measure:'sum-amount',filter:'all'}},
    {id:'chart-status-counts',name:'02 Status chart',goal:{type:'bar',category:'status',measure:'count-records',filter:'all'}},
    {id:'chart-ready-report',name:'03 Ready report',goal:{type:'bar',category:'group',measure:'sum-amount',filter:'Ready'}}
  ];
  function exercises(id,version){
    return tasks.map(task=>{
      const ex=A.exercise(task.id,id,version,'guided');
      if(ex.lesson.id!==task.id||ex.lesson.version!==1||ex.lesson.runtime.id!=='personal-charts'||ex.lesson.runtime.version!==1||
          ex.lesson.rubric.id!=='chart-foundations'||ex.lesson.rubric.version!==1||ex.lesson.worksheet.range!=='A1:D7'||
          ex.dataset.id!=='f5c-'+task.id+'-'+id+'-guided'||ex.dataset.version!==1||ex.mode!=='guided'||
          ex.scenario.id!==id||ex.scenario.version!==version||Object.keys(task.goal).some(k=>ex.lesson.goal[k]!==task.goal[k]))
        throw Error('Unsupported chart workbook material version.');
      return ex;
    });
  }
  function formula(i,address,workbookVersion=1){
    if(workbookVersion===2&&i!==1){
      if(/^H[45]$/.test(address)){
        const row=address.slice(1);
        return 'COUNTIFS(C2:C7,F'+row+',A2:A7,"<>"'+(i===2?',B2:B7,"Ready"':'')+')';
      }
      if(address==='G10')return 'SUM(H4:H5)';
      if(address==='G11')return 'IF(G10=0,"No matching records",IF(H4=0,F5,IF(H5=0,F4,IF(G4=G5,"Tie for highest",IF(G4>G5,F4,F5)))))';
    }
    const last=i===1?6:5,range='G4:G'+last,labels='F4:F'+last;
    if(/^G[456]$/.test(address)&&Number(address.slice(1))<=last){
      const row=address.slice(1);
      return i===0?'SUMIF(C2:C7,F'+row+',D2:D7)':i===1?'COUNTIFS(B2:B7,F'+row+',A2:A7,"<>")':'SUMIFS(D2:D7,C2:C7,F'+row+',B2:B7,"Ready")';
    }
    if(address==='G9')return 'SUM('+range+')';
    if(address==='G10')return i===2?'COUNTIF(B2:B7,"Ready")':'COUNTA(A2:A7)';
    if(address==='G11')return 'IF(G10=0,"No matching records",IF(COUNTIF('+range+',MAX('+range+'))>1,"Tie for highest",INDEX('+labels+',MATCH(MAX('+range+'),'+range+',0))))';
    throw Error('Unsupported chart formula address.');
  }
  function context(id,version){
    const scenario=scenarioFor(id,version);
    return {title:scenario.title,units:exercises(id,version).map((ex,i)=>i===1?'records':ex.unit),sheetCount:4};
  }
  function buildModel(id,version,kind,workbookVersion=1){
    if(![1,2].includes(workbookVersion))throw Error('Unsupported chart workbook release.');
    const corrected=workbookVersion===2;
    if(!['practice','solution'].includes(kind))throw Error('Unknown workbook type.');
    const scenario=scenarioFor(id,version),done=kind==='solution',exs=exercises(id,version);
    const instructions=exs.map((ex,i)=>i===0?'In G4:G5 use SUMIF to total Amount by '+ex.groupHeading+'. Select F3:G5 and insert a clustered column chart.':
      i===1?'In G4:G6 use COUNTIFS to count each Status with a nonblank Record label. Select F3:G6 and insert a clustered horizontal bar chart.':
      'In G4:G5 use SUMIFS to total Amount by '+ex.groupHeading+' for Ready records only. Select F3:G5 and insert a clustered horizontal bar chart.');
    const guide=[
      [cell('COMMONPLACE · EXCEL STUDY',1),cell(done?'F5D-3 · SOLUTIONS':'F5D-3 · PRACTICE',1)],
      [cell('Professional context',7),cell(scenario.title,6)],
      [cell('How to use',7),cell(done?'Each exercise has a live formula summary and editable chart. Change an amount or existing status to explore recalculation.':'Save a copy. Complete the yellow summary and report cells, then insert the indicated chart. No completed formulas or chart objects are provided.',6)],
      ...exs.map((ex,i)=>[cell(tasks[i].name,7),cell(instructions[i],6)]),
      [cell('Report cells',7),cell('G9 sums the displayed categories; G10 counts included records; G11 identifies the highest category, a tie or no matching records. Keep G9:G11 out of the chart.',6)],
      [cell('Scope and units',7),cell('Count uses records, not money. Ready-only includes only Ready rows. Keep the six nonblank record labels and existing group/status choices. Rebuild the summary for new categories or rows.',6)],
      [cell('Chart axes',7),cell('Use a zero baseline and bounds that include all values, including negatives if you experiment. Read exact amounts from the table.',6)],
      [cell('Material version',7),cell(id+' · scenario '+version+' · F5D-3 workbook 1 · F5C guided datasets 1',6)],
      [cell('Save / review',7),cell('Fictional data. Excel edits stay on your device; Commonplace does not collect or grade them.',6)]
    ];
    if(corrected){
      guide[2][1]=cell(done?'Each exercise has a live formula summary and editable chart. Change an amount, existing category or status to explore recalculation.':'Save a copy. Complete the yellow summary, included-record and report cells, then insert the indicated chart. No completed formulas or chart objects are provided.',6);
      guide[6][1]=cell('G9: sum the category totals. G10: count included records (sum H4:H5 on amount sheets). G11: if no included records, say No matching records; otherwise compare only categories with records. Equal represented totals are a tie. Do not chart G9:G11 or column H.',6);
      guide[7][1]=cell('Count uses records, not money. Ready-only includes only Ready rows. In amount charts, H4:H5 counts records by category (COUNTIFS); zero total with zero included records is an empty placeholder, not a genuine zero. Keep six nonblank labels and existing group/status choices; rebuild for new categories or rows.',6);
      guide[9][1]=cell(id+' · scenario '+version+' · F5D-3 workbook 2 (F5D-R1) · F5C guided datasets 1',6);
    }
    const sheets=exs.map((ex,i)=>{
      const task=tasks[i],count=i===1,filtered=i===2,config=A.config(task.goal),view=A.view(config,A.capture(ex.values)),
        unit=count?'records':ex.unit,category=count?'Status':ex.groupHeading,
        title=(count?'Record count':'Total '+ex.heading.toLowerCase())+' by '+category+' ('+unit+')'+(filtered?' — Ready only':'');
      if(view.rows.length!==(count?3:2))throw Error('Unexpected guided chart categories.');
      const rows=[['Record','Status',ex.groupHeading,'Amount ('+ex.unit+')'].map(v=>cell(v,1))],formulas={};
      for(let row=2;row<=7;row++){
        const labels=['A','B','C'].map(col=>ex.values[col+row]),amount=global.CommonplaceExcelFormulaSyntax.numericCell(ex.values['D'+row]);
        if(labels.some(v=>typeof v!=='string'||!v)||!Number.isFinite(amount))throw Error('Invalid guided chart source.');
        rows.push([...labels.map(v=>cell(v)),cell(amount,ex.unit==='PHP'?10:2)]);
      }
      const put=(row,col,c)=>{while(rows.length<row)rows.push([]);while(rows[row-1].length<col)rows[row-1].push(cell(null));rows[row-1][col-1]=c;};
      const style=count?(done?4:3):ex.unit==='PHP'?(done?11:12):(done?4:3);
      const answer=(row,value,s)=>{
        if(done)formulas['G'+row]={formula:formula(i,'G'+row,workbookVersion),value,style:s};
        put(row,7,cell(null,s));
      };
      put(1,6,cell(title,1));put(2,6,cell('Scope: '+(filtered?'Ready only':'All statuses'),7));
      put(3,6,cell(category,1));put(3,7,cell((count?'Count':'Total')+' ('+unit+')',1));
      view.rows.forEach((row,j)=>{put(4+j,6,cell(row.label));answer(4+j,row.value,style);});
      const insight=view.insight==='tie'?'Tie for highest':view.insight==='none'?'No matching records':view.rows[Number(view.insight.split(':')[1])]?.label;
      if(typeof insight!=='string')throw Error('Invalid chart conclusion.');
      put(9,6,cell('Report total ('+unit+')',7));answer(9,view.total,style);
      put(10,6,cell('Included records',7));answer(10,view.includedRows.length,done?4:3);
      put(11,6,cell('Highest category',7));answer(11,insight,done?7:8);
      if(corrected&&!count){
        put(2,6,cell('Scope: '+(filtered?'Ready only':'All statuses')+' · Zero with 0 included records = no data',7));
        put(3,8,cell('Included records',1));
        view.rows.forEach((row,j)=>{
          const r=4+j,addr='H'+r,s=done?9:8;
          const included=view.includedRows.filter(n=>ex.values['C'+n]===row.label).length;
          if(done)formulas[addr]={formula:formula(i,addr,workbookVersion),value:included,style:s};
          put(r,8,cell(null,s));
        });
      }
      put(13,6,cell(done?'Editable chart below':'Insert your chart below',7));
      const notes=[['Task',instructions[i]],['Report',ex.context+' Complete G9:G11. Unit: '+unit+'. Exclude totals from the chart.'],
        ['Material version',ex.dataset.id+' · dataset '+ex.dataset.version+' · lesson '+ex.lesson.version],
        ['Next step','Keep the six nonblank records and existing category choices. Use a zero baseline. New categories or rows need a rebuilt summary.']];
      if(corrected&&!count)notes[1][1]='G9: sum G4:G5. G10: sum H4:H5 (COUNTIFS by category'+(filtered?' and Ready':'')+'). G11: skip groups with zero records; compare represented totals only. Equal represented totals tie. Unit: '+unit+'. Chart F:G only.';
      notes.forEach(([label,value],j)=>{put(10+j,1,cell(label,7));put(10+j,2,cell(value,6));});
      return {name:task.name,rows,formulas,widths:[34,18,23,24,4,29,24,corrected&&!count?22:15,15,15,15,15,15],
        heights:[36,28,34,27,27,27,27,18,32,68,corrected&&!count?92:54,36,48],
        merges:['F1:M1','F2:M2','F13:M13','B10:D10','B11:D11','B12:D12','B13:D13'],
        chart:done?{index:i+1,title,unit,series:count?'Record count':'Total amount',type:config.type,rows:view.rows.map(r=>({...r})),
          numFmt:count?'0':ex.unit==='PHP'?'#,##0.00':'#,##0'}:null};
    });
    return {scenario,kind,...(corrected?{workbookVersion}:{}),filename:'Commonplace-Excel-'+id+'-v'+version+'-F5D3-'+(corrected?'workbook-v2-':'')+kind+'.xlsx',
      sheets:[{name:'Read me',rows:guide,widths:[32,88],heights:[32,30,76,62,62,62,corrected?112:62,corrected?132:76,62,36,54]},...sheets]};
  }
  function chartParts(model){
    const entries=parts(model,true),charts=model.sheets.filter(s=>s.chart);
    if(!charts.length)return entries;
    const C='http://schemas.openxmlformats.org/drawingml/2006/chart',D='http://schemas.openxmlformats.org/drawingml/2006/main',
      X='http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing';
    const rel=(id,type,target)=>'<Relationship Id="'+id+'" Type="'+REL+'/'+type+'" Target="'+target+'"/>';
    const relationships=body=>XML+'<Relationships xmlns="'+PKG+'">'+body+'</Relationships>';
    const entry=path=>{const e=entries.find(e=>e[0]===path);if(!e)throw Error('Missing chart package parent.');return e;};
    const append=(path,end,xml)=>{const e=entry(path);if(!e[1].endsWith(end))throw Error('Invalid XML parent.');e[1]=e[1].slice(0,-end.length)+xml+end;};
    const title=value=>'<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr/></a:pPr><a:r><a:rPr lang="en-US"/><a:t>'+esc(value)+'</a:t></a:r><a:endParaRPr lang="en-US"/></a:p></c:rich></c:tx><c:overlay val="0"/></c:title>';
    const overrides=[];
    for(const sheet of charts){
      const ch=sheet.chart,n=ch.index,vertical=ch.type==='column',last=3+ch.rows.length,
        name="'"+sheet.name.replace(/'/g,"''")+"'!",catId=100000+n*2,valId=catId+1;
      const ws='xl/worksheets/sheet'+(n+1)+'.xml',e=entry(ws);
      for(const [addr,f] of Object.entries(sheet.formulas)){
        if(formula(n-1,addr,model.workbookVersion)!==f.formula)throw Error('Unexpected chart formula.');
        const open='<c r="'+addr+'" s="'+f.style+'"',old=open+'/>';
        if(e[1].split(old).length!==2)throw Error('Missing unique formula target '+addr);
        const str=addr==='G11';
        if(str?(typeof f.value!=='string'||!f.value):(typeof f.value!=='number'||!Number.isFinite(f.value)))throw Error('Invalid formula cache.');
        e[1]=e[1].replace(old,open+(str?' t="str"':'')+'><f>'+esc(f.formula)+'</f><v>'+esc(f.value)+'</v></c>');
      }
      const categories='<c:strRef><c:f>'+esc(name+'$F$4:$F$'+last)+'</c:f><c:strCache><c:ptCount val="'+ch.rows.length+'"/>'+
        ch.rows.map((row,i)=>'<c:pt idx="'+i+'"><c:v>'+esc(row.label)+'</c:v></c:pt>').join('')+'</c:strCache></c:strRef>';
      const values='<c:numRef><c:f>'+esc(name+'$G$4:$G$'+last)+'</c:f><c:numCache><c:formatCode>'+esc(ch.numFmt)+'</c:formatCode><c:ptCount val="'+ch.rows.length+'"/>'+
        ch.rows.map((row,i)=>'<c:pt idx="'+i+'"><c:v>'+row.value+'</c:v></c:pt>').join('')+'</c:numCache></c:numRef>';
      const chart=XML+'<c:chartSpace xmlns:c="'+C+'" xmlns:a="'+D+'" xmlns:r="'+REL+'"><c:lang val="en-US"/><c:chart>'+title(ch.title)+
        '<c:autoTitleDeleted val="0"/><c:plotArea><c:layout/><c:barChart><c:barDir val="'+(vertical?'col':'bar')+'"/><c:grouping val="clustered"/><c:varyColors val="0"/>'+
        '<c:ser><c:idx val="0"/><c:order val="0"/><c:tx><c:v>'+esc(ch.series)+'</c:v></c:tx><c:spPr><a:solidFill><a:srgbClr val="27734D"/></a:solidFill></c:spPr>'+
        '<c:cat>'+categories+'</c:cat><c:val>'+values+'</c:val></c:ser><c:gapWidth val="90"/><c:axId val="'+catId+'"/><c:axId val="'+valId+'"/></c:barChart>'+
        '<c:catAx><c:axId val="'+catId+'"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="'+(vertical?'b':'l')+'"/>'+
        '<c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:crossAx val="'+valId+'"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/></c:catAx>'+
        '<c:valAx><c:axId val="'+valId+'"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="'+(vertical?'l':'b')+'"/><c:majorGridlines/>'+title(ch.unit)+
        '<c:numFmt formatCode="'+esc(ch.numFmt)+'" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:crossAx val="'+catId+'"/><c:crosses val="autoZero"/><c:crossBetween val="between"/></c:valAx>'+
        '</c:plotArea><c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/><c:showDLblsOverMax val="0"/></c:chart></c:chartSpace>';
      const anchor=(tag,col,row)=>'<xdr:'+tag+'><xdr:col>'+col+'</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>'+row+'</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:'+tag+'>';
      const drawing=XML+'<xdr:wsDr xmlns:xdr="'+X+'" xmlns:a="'+D+'" xmlns:c="'+C+'" xmlns:r="'+REL+'"><xdr:twoCellAnchor editAs="oneCell">'+
        anchor('from',5,13)+anchor('to',12,28)+'<xdr:graphicFrame><xdr:nvGraphicFramePr><xdr:cNvPr id="2" name="Commonplace Chart '+n+'" descr="'+esc(ch.title)+'"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr>'+
        '<xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="'+C+'"><c:chart r:id="rIdChart"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor></xdr:wsDr>';
      const chartPath='xl/charts/chart'+n+'.xml',drawingPath='xl/drawings/drawing'+n+'.xml';
      entries.push([chartPath,chart],[drawingPath,drawing],
        ['xl/worksheets/_rels/sheet'+(n+1)+'.xml.rels',relationships(rel('rIdDrawing','drawing','../drawings/drawing'+n+'.xml'))],
        ['xl/drawings/_rels/drawing'+n+'.xml.rels',relationships(rel('rIdChart','chart','../charts/chart'+n+'.xml'))]);
      append(ws,'</worksheet>','<drawing xmlns:r="'+REL+'" r:id="rIdDrawing"/>');
      overrides.push('<Override PartName="/'+drawingPath+'" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>',
        '<Override PartName="/'+chartPath+'" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>');
    }
    append('[Content_Types].xml','</Types>',overrides.join(''));
    return entries;
  }
  function createWorkbook(id,version,kind,workbookVersion=1){
    const model=buildModel(id,version,kind,workbookVersion);
    return {filename:model.filename,mime:MIME,bytes:zip(chartParts(model))};
  }
  global.CommonplaceExcelChartWorkbooks=Object.freeze({buildModel,createWorkbook,context});
})(window);
