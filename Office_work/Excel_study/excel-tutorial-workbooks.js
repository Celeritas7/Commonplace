/* Small, dependency-free XLSX writer for the five reviewed fictional D1 scenarios.
   No arbitrary formulas, files, URLs, account data or external requests. */
(function(global){
  'use strict';
  const NS='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const REL='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const PKG='http://schemas.openxmlformats.org/package/2006/relationships';
  const CT='http://schemas.openxmlformats.org/package/2006/content-types';
  const XML='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const MIME='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const SUM='SUM(B2:B4)';
  const FORMULAS=new Set(['SUM','AVERAGE','COUNT','MIN','MAX'].map(fn=>fn+'(B2:B4)'));
  // F2 permits only these reviewed formulas at their reviewed worksheet addresses.
  // This separate path does not broaden the D2/F1 formula allowlist.
  const REFERENCE_FORMULAS={
    'relative-line-totals':{D3:'B3*C3',D4:'B4*C4',D5:'B5*C5'},
    'absolute-rate':{C3:'B3*$F$2',C4:'B4*$F$2',C5:'B5*$F$2'},
    'mixed-quotation':{C3:'$B3*C$2',D3:'$B3*D$2',C4:'$B4*C$2',D4:'$B4*D$2'},
    'relative-unit-cost':{D3:'B3/C3',D4:'B4/C4',D5:'B5/C5'}
  };
  const esc=value=>String(value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
  const cell=(value,style=0)=>({value,style});
  const number=v=>cell(v,2);
  function scenarioFor(id,version){
    const catalog=global.CommonplaceExcelScenarios;
    if(!catalog)throw Error('The scenario library is unavailable.');
    const s=catalog.list().find(x=>x.id===id&&x.version===version);
    if(!s)throw Error('Unknown tutorial example or version.');
    if(!/^[a-z0-9-]+$/.test(s.id)||s.values.length!==3||s.labels.length!==3||[...s.values,s.revised].some(v=>!Number.isSafeInteger(v)||Math.abs(v)>1e12))throw Error('Unsupported sample data.');
    return s;
  }
  function buildModel(id,version,kind){
    if(kind!=='practice'&&kind!=='solution')throw Error('Unknown workbook type.');
    const s=scenarioFor(id,version),done=kind==='solution';
    const total=values=>values.reduce((a,b)=>a+b,0);
    const instructionRows=[
      [cell('COMMONPLACE · EXCEL STUDY',1),cell(done?'COMPLETED SOLUTIONS':'PRACTICE WORKBOOK',1)],
      [cell('Professional context',7),cell(s.title,6)],
      [cell('Situation',7),cell(s.context,6)],
      [cell('How to use',7),cell(done?'Compare your independently completed workbook with these worked examples. The formulas and formatting are editable.':'Open the exercise tabs in Microsoft Excel. Save a copy before working; type or use Ribbon tools in the highlighted answer cells. The Format tab deliberately starts with a plain A1 heading.',6)],
      [cell('01 Sum',7),cell('Select B5. Use Home → Editing → AutoSum (Σ), then confirm the range B2:B4, or enter a SUM formula and press Enter.',6)],
      [cell('02 Revise',7),cell('Update B3 ('+s.labels[1]+') to '+s.revised+'. Keep B2 and B4 unchanged. Recalculate B5 with SUM.',6)],
      [cell('03 Copy',7),cell('Select B2. Use Home → Clipboard → Copy. Select B3 and use Paste. Keep B2 and B4 unchanged. Calculate B5 with SUM.',6)],
      [cell('04 Format',7),cell('Select A1 only. Use Home → Font → Bold, Fill Color (choose yellow), and Borders (choose All Borders). Keep the heading text unchanged.',6)],
      [cell('Units',7),cell(s.unit+' — the numbers are fictional practice values, not actual prices or exchange rates.',6)],
      [cell('Material version',7),cell(s.id+' · scenario '+s.version+' · tutorial 1',6)],
      [cell('Save / review',7),cell(done?'This is the separate answer file, not the file to submit.':'Save the finished practice file on your device. Download the separate solution after trying all four tasks. Commonplace does not collect changes made in Excel.',6)]
    ];
    function exercise(name,action){
      const values=s.values.slice();
      if(done&&action==='revise')values[1]=s.revised;
      if(done&&action==='copy')values[1]=values[0];
      const format=action==='format';
      const rows=[[cell(s.heading,format?(done?5:0):1),cell(s.quantity,format?0:1)],...s.labels.map((label,i)=>[cell(label),cell(values[i],!done&&i===1&&(action==='revise'||action==='copy')?3:2)])];
      if(!format)rows.push([cell('Total ('+s.unit+')',4),done?{value:total(values),style:4,formula:SUM}:cell(null,3)]);
      rows.push([], [cell('Task',7),cell(action==='sum'?'Calculate the total in B5.':action==='revise'?'Change B3 to '+s.revised+', then calculate B5.':action==='copy'?'Copy B2 into B3, then calculate B5.':'Make A1 bold, yellow and bordered without changing its text.',6)], [cell('Tool location',7),cell(action==='sum'||action==='revise'?'Home → Editing → AutoSum; confirm B2:B4.':action==='copy'?'Home → Clipboard → Copy / Paste; then Home → Editing → AutoSum.':'Home → Font → Bold / Fill Color / Borders.',6)]);
      return {name,rows,widths:[32,55],heights:rows.map((_,i)=>i===0?25:i>=rows.length-2?42:20)};
    }
    return {scenario:s,kind,filename:'Commonplace-Excel-'+s.id+'-v'+s.version+'-'+kind+'.xlsx',sheets:[
      {name:'Read me',rows:instructionRows,widths:[25,85],heights:[29,27,55,60,48,45,48,48,35,26,56]},
      exercise('01 Sum','sum'),exercise('02 Revise','revise'),exercise('03 Copy','copy'),exercise('04 Format','format')
    ]};
  }
  function buildFormulaModel(id,version,kind){
    if(kind!=='practice'&&kind!=='solution')throw Error('Unknown workbook type.');
    const s=scenarioFor(id,version),done=kind==='solution',engine=global.CommonplaceExcelFormulaFoundations;
    if(!engine)throw Error('Formula lesson library is unavailable.');
    const lessons=engine.list();
    const readme=[
      [cell('COMMONPLACE · ESSENTIAL FORMULAS',1),cell(done?'COMPLETED SOLUTIONS':'INDEPENDENT PRACTICE',1)],
      [cell('Context',7),cell(s.title,6)],
      [cell('Situation',7),cell(s.context,6)],
      [cell('Instructions',7),cell('Use the appropriate function in B5 for each sheet. Leave starting input cells unchanged. AVERAGE and COUNT include one intentional blank; a blank is not zero.',6)],
      ...lessons.map((l,i)=>[cell(String(i+1).padStart(2,'0')+' '+l.fn,7),cell(l.concept,6)]),
      [cell('Material version',7),cell(s.id+' · scenario '+s.version+' · F1 formula foundations 1',6)]
    ];
    const sheets=lessons.map((l,i)=>{
      const ex=engine.exercise(l.id,id,version,'independent');
      const result=engine.evaluate(ex.formula,ex.values);
      if(result.error||!Number.isFinite(result.result))throw Error('Invalid reviewed exercise.');
      const rows=[[cell(s.heading,1),cell(s.quantity,1)],...s.labels.map((label,j)=>[cell(label),ex.values[j]===''?cell(null,2):number(Number(ex.values[j]))]),
        [cell('Result ('+ex.unit+')',7),done?{value:result.result,style:9,formula:ex.formula.slice(1)}:cell(null,8)],
        [],[cell('Task',7),cell(ex.instruction,6)]];
      return {name:String(i+1).padStart(2,'0')+' '+l.fn,rows,widths:[33,62],heights:[26,21,21,21,24,12,50]};
    });
    return {scenario:s,kind,filename:'Commonplace-Excel-'+s.id+'-v'+s.version+'-F1-'+kind+'.xlsx',sheets:[
      {name:'Read me',rows:readme,widths:[34,88],heights:readme.map((_,i)=>i===0?28:i===3||i>=4&&i<=8?64:34)},...sheets
    ]};
  }
  function buildReferenceModel(id,version,kind){
    if(kind!=='practice'&&kind!=='solution')throw Error('Unknown workbook type.');
    const s=scenarioFor(id,version),done=kind==='solution',engine=global.CommonplaceExcelReferenceFoundations;
    if(!engine)throw Error('Reference lesson library is unavailable.');
    const names=['01 Line totals','02 Fixed rate','03 Quote grid','04 Unit cost'];
    const ids=Object.keys(REFERENCE_FORMULAS);
    const exercises=ids.map(lessonId=>engine.exercise(lessonId,id,version,'guided'));
    const readme=[
      [cell('COMMONPLACE · CELL REFERENCES',1),cell(done?'COMPLETED SOLUTIONS':'PRACTICE WORKBOOK',1)],
      [cell('Professional context',7),cell(s.title,6)],
      [cell('Situation',7),cell(exercises[0].context,6)],
      [cell('How to use',7),cell(done?'Compare your practice with these editable source formulas and copied results. Change an input to see each dependent result update.':'Open the exercise sheets in Microsoft Excel and save a copy. Enter the source formula, then copy it into every highlighted answer cell. The source and copied answer cells are blank in this file.',6)],
      ...exercises.map((ex,i)=>[cell(names[i],7),cell(ex.lesson.concept,6)]),
      [cell('Money and quantities',7),cell('Item costs and unit costs are in JPY. Only the fixed-rate sheet converts JPY to PHP, using a fictional PHP-per-JPY rate in F2. Quantities are counts of items. All data are fictional.',6)],
      [cell('Material version',7),cell(s.id+' · scenario '+s.version+' · F2 references 1 · guided datasets 1',6)],
      [cell('Save / review',7),cell(done?'This separate answer file contains the formulas for comparison.':'Save the finished practice file on your device. Download the separate solution after trying the tasks. Commonplace does not collect changes made in Excel.',6)]
    ];
    const sheets=exercises.map((ex,i)=>{
      const columns=ex.grid.columns,outputs=[ex.lesson.worksheet.sourceCell,...ex.lesson.worksheet.targetCells];
      if(ex.lesson.id!==ids[i]||ex.lesson.version!==1||ex.dataset.version!==1)throw Error('Unsupported reference material.');
      const rows=Array.from({length:ex.grid.rows},(_,r)=>columns.map(col=>{
        const address=col+(r+1),value=ex.cells[address];
        if(outputs.includes(address)){
          if(!done)return cell(null,12);
          const formula=engine.copy(ex.lesson.worksheet.formula,ex.lesson.worksheet.sourceCell,address);
          const result=engine.evaluate(formula,ex.cells);
          if(result.error||!Number.isFinite(result.result))throw Error('Invalid reviewed reference exercise.');
          return {value:result.result,style:11,formula:formula.slice(1)};
        }
        if(Object.hasOwn(ex.values,address)){
          const numeric=Number(value);
          if(typeof value!=='string'||!Number.isFinite(numeric)||Math.abs(numeric)>1e12)throw Error('Invalid reference input.');
          return cell(numeric,ex.quantityCells.includes(address)?2:10);
        }
        return cell(value==null||value===''?null:value,r===0&&value?1:0);
      }));
      const details=[
        ['Task',ex.instruction],['Reference rule',ex.note],
        ['Units',ex.unit+' · fictional practice values; no live prices or exchange rates.'],
        ['Material version',ex.dataset.id+' · dataset '+ex.dataset.version+' · lesson '+ex.lesson.version]
      ];
      rows.push([],...details.map(([title,value])=>[cell(title,7),cell(value,6),...columns.slice(2).map(()=>cell(null))]));
      return {name:names[i],referenceLesson:ids[i],rows,
        widths:columns.length===6?[30,23,24,6,3,29]:[30,23,24,26],
        heights:[44,23,25,25,25,12,76,60,42,42],
        merges:details.map((_,j)=>'B'+(j+7)+':'+columns.at(-1)+(j+7))};
    });
    return {scenario:s,kind,filename:'Commonplace-Excel-'+s.id+'-v'+s.version+'-F2-'+kind+'.xlsx',sheets:[
      {name:'Read me',rows:readme,widths:[33,91],heights:[32,30,64,76,64,64,64,64,64,38,64]},...sheets
    ]};
  }
  // F3 has its own native table/format/filter/validation export path. Earlier
  // workbook parts remain byte-for-byte stable and keep their formula allowlists.
  const TABLE_LESSONS=['number-formats','create-table','sort-records','filter-records','validate-entry'];
  const TABLE_FIELDS=['id','item','status','quantity','unitPrice','discount','shipDate'];
  const TABLE_FORMAT_STYLES={general:0,integer:4,decimal:5,jpy:6,php:7,percent:8,date:9};
  function buildTableModel(id,version,kind){
    if(kind!=='practice'&&kind!=='solution')throw Error('Unknown workbook type.');
    const s=scenarioFor(id,version),done=kind==='solution',library=global.CommonplaceExcelTableFoundations;
    if(!library)throw Error('Table lesson library is unavailable.');
    const engine=library.forVersion(1); // Preserve the published F3 workbook data and lesson labels.
    const names=['01 Formats','02 Table','03 Sort','04 Filter','05 Validation'];
    const tableNames=[null,'PracticeItems','SortItems','FilterItems','ValidationItems'];
    const exercises=TABLE_LESSONS.map(lessonId=>engine.exercise(lessonId,id,version,'guided'));
    const sheets=exercises.map((ex,i)=>{
      if(ex.lesson.id!==TABLE_LESSONS[i]||ex.lesson.version!==1||ex.dataset.version!==1||
          !['JPY','PHP'].includes(ex.currency)||ex.rows.length!==6||
          ex.columns.map(column=>column.id).join()!==TABLE_FIELDS.join())throw Error('Unsupported table material.');
      let state=engine.initial(ex);
      if(done){
        if(i===0)for(const [column,format] of Object.entries({quantity:'integer',unitPrice:ex.currency.toLowerCase(),discount:'percent',shipDate:'date'}))
          state=engine.apply(state,{type:'set-format',column,format});
        if(i===1)state=engine.apply(state,{type:'create-table',name:'PracticeItems',range:'A1:G7',headers:true,banded:true});
        if(i===2)state=engine.apply(state,{type:'sort',column:'quantity',direction:'asc'});
        if(i===3)state=engine.apply(state,{type:'filter',status:'Ready',minimumQuantity:5});
        if(i===4)for(const column of ['quantity','status'])state=engine.apply(state,{type:'set-validation',column,enabled:true});
        if(!engine.grade(ex,state).passed)throw Error('The reviewed table solution does not satisfy its lesson.');
      }
      const byId=new Map(state.rows.map(row=>[row.id,row]));
      const visible=new Set(engine.view(state).map(row=>row.id));
      const rows=[ex.columns.map(column=>cell(column.label,1)),...state.order.map(rowId=>{
        const row=byId.get(rowId);
        return TABLE_FIELDS.map(field=>cell(row[field],Object.hasOwn(state.formats,field)?TABLE_FORMAT_STYLES[state.formats[field]]:0));
      })];
      const desktop=[
        'Select D2:D7 and use Home > Number for a whole-number display. Format E2:E7 as '+ex.currency+' currency, F2:F7 as 0.0%, and G2:G7 as yyyy-mm-dd. Check the formula bar to see unchanged values.',
        'Select A1:G7, then Home > Format as Table. Select My table has headers, use banded rows and name the table PracticeItems on Table Design.',
        'Select a Quantity cell. Use Data > Sort Smallest to Largest. Keep the full table selected so each item ID stays with its item, price, discount and date.',
        'Use the Status header filter to show Ready. Use Quantity > Number Filters > Greater Than or Equal To > 5. Data > Clear restores every row; Data > Reapply refreshes filters after edits.',
        'For D2:D7 use Data > Data Validation > Whole number > Between 0 and 10000. For C2:C7 choose List with Ready,Reserved,Shipped. Use Stop alerts and clear Ignore blank. Test direct entry; copying or deleting cells can bypass native Excel validation.'
      ];
      const notes=[['Task',ex.instruction],['In Excel',desktop[i]],
        ['Remember',i===0?'Currency symbols and date/percentage formats change the display only. They do not convert currencies or change raw values.':
          i===3?'Filtering hides records; it does not delete them. The solution keeps all six source rows, including the hidden rows.':
          i===4?'Adding validation does not repair existing entries. Use Data Validation > Circle Invalid Data to inspect them.':
          'Keep complete item records together and preserve the original values.'],
        ['Data version',ex.dataset.id+'; dataset '+ex.dataset.version+'; lesson '+ex.lesson.version]];
      rows.push([],...notes.map(([label,value])=>[cell(label,2),cell(value,3),...TABLE_FIELDS.slice(2).map(()=>cell(null))]));
      return {name:names[i],tableLesson:TABLE_LESSONS[i],rows,widths:[16,29,16,14,20,15,20],
        heights:[32,28,28,28,28,28,28,12,48,70,48,32],
        merges:notes.map((_,j)=>'B'+(j+9)+':G'+(j+9)),
        hiddenRows:state.order.map((rowId,index)=>visible.has(rowId)?null:index+2).filter(row=>row!==null),
        table:state.table?{name:tableNames[i],range:'A1:G7',headers:ex.columns.map(column=>column.label),banded:state.table.banded}:null,
        sort:state.sort,filters:state.filters,validation:state.validation};
    });
    const readme=[
      [cell('COMMONPLACE EXCEL TABLES',1),cell(done?'COMPLETED SOLUTIONS':'PRACTICE WORKBOOK',1)],
      [cell('Professional context',2),cell(s.title,3)],
      [cell('Situation',2),cell(exercises[0].context,3)],
      [cell('How to use',2),cell(done?'Compare each sheet with your completed practice. The table, filters and validation rules are editable native Excel features.':'Save a copy and complete the five sheets in order. Each sheet starts with its own six-row dataset. Use the Ribbon instructions below the data. Download the separate solution after trying the tasks.',3)],
      ...exercises.map((ex,i)=>[cell(names[i],2),cell(i===4?'Use whole-number validation for quantities from 0 to 10000, and a Ready,Reserved,Shipped list for status. Choose a status from the dropdown. The Commonplace practice checks status spelling exactly. Native Excel validation can be bypassed by copying or deleting cells; inspect existing values separately.':ex.lesson.concept,3)]),
      [cell('Data and units',2),cell('All prices, quantities, discounts and December 2026 dates are fictional. Prices use '+exercises[0].currency+'. Discount 0.05 means 5%. Dates are numeric Excel 1900-system dates displayed as yyyy-mm-dd when formatted.',3)],
      [cell('Table names',2),cell('The create-table task uses PracticeItems. The later sheets use SortItems, FilterItems and ValidationItems because Excel table names must be unique within a workbook.',3)],
      [cell('Save and review',2),cell('Downloads use the selected context’s guided starting data. Commonplace does not collect or score changes made in Excel. The solution is a separate self-study file.',3)]
    ];
    return {scenario:s,kind,filename:'Commonplace-Excel-'+s.id+'-v'+s.version+'-F3-'+kind+'.xlsx',sheets:[
      {name:'Read me',rows:readme,widths:[30,99],heights:[32,32,64,76,80,80,80,80,80,72,58,58],merges:[],hiddenRows:[],table:null},...sheets]};
  }
  function tableStylesXml(){
    const font=(color,bold=false)=>'<font>'+(bold?'<b/>':'')+'<sz val="11"/><color rgb="FF'+color+'"/><name val="Calibri"/><family val="2"/></font>';
    const xf=(fontId=0,fillId=0,numFmtId=0,wrap=false)=>'<xf numFmtId="'+numFmtId+'" fontId="'+fontId+'" fillId="'+fillId+'" borderId="0" xfId="0" applyFont="1" applyFill="1" applyNumberFormat="1" applyAlignment="1"><alignment vertical="center"'+(wrap?' wrapText="1"':'')+'/></xf>';
    const custom=[[164,'"JPY" #,##0'],[165,'"PHP" #,##0.00'],[166,'0.0%'],[167,'yyyy-mm-dd']];
    return XML+'<styleSheet xmlns="'+NS+'"><numFmts count="4">'+custom.map(([id,code])=>'<numFmt numFmtId="'+id+'" formatCode="'+esc(code)+'"/>').join('')+'</numFmts><fonts count="3">'+font('20362A')+font('FFFFFF',true)+font('185C37',true)+'</fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF185C37"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE8F1E9"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="10">'+[xf(),xf(1,2,0,true),xf(2,3,0,true),xf(0,0,0,true),xf(0,0,3),xf(0,0,4),xf(0,0,164),xf(0,0,165),xf(0,0,166),xf(0,0,167)].join('')+'</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles><dxfs count="0"/><tableStyles count="0" defaultTableStyle="TableStyleMedium4" defaultPivotStyle="PivotStyleLight16"/></styleSheet>';
  }
  function tableSheetXml(sheet,tableId){
    const rows=sheet.rows.map((row,r)=>'<row r="'+(r+1)+'" ht="'+(sheet.heights[r]||28)+'" customHeight="1"'+(sheet.hiddenRows.includes(r+1)?' hidden="1"':'')+'>'+row.map((c,i)=>{
      if(c.formula)throw Error('Formulas are outside the F3 workbook export.');
      if(!Number.isInteger(c.style)||c.style<0||c.style>9)throw Error('Unexpected table cell style.');
      const a=' r="'+String.fromCharCode(65+i)+(r+1)+'" s="'+c.style+'"';
      if(c.value===null)return '<c'+a+'/>';
      if(typeof c.value==='number'){if(!Number.isFinite(c.value))throw Error('Invalid table numeric value.');return '<c'+a+'><v>'+c.value+'</v></c>';}
      if(typeof c.value!=='string')throw Error('Invalid table text value.');
      return '<c'+a+' t="inlineStr"><is><t xml:space="preserve">'+esc(c.value)+'</t></is></c>';
    }).join('')+'</row>').join('');
    const merges=sheet.merges.length?'<mergeCells count="'+sheet.merges.length+'">'+sheet.merges.map(range=>'<mergeCell ref="'+range+'"/>').join('')+'</mergeCells>':'';
    const validations=[];
    if(sheet.validation?.quantity)validations.push('<dataValidation type="whole" operator="between" allowBlank="0" showErrorMessage="1" errorStyle="stop" errorTitle="Whole quantity required" error="Enter a whole number from 0 to 10000." sqref="D2:D7"><formula1>0</formula1><formula2>10000</formula2></dataValidation>');
    if(sheet.validation?.status)validations.push('<dataValidation type="list" allowBlank="0" showDropDown="0" showErrorMessage="1" errorStyle="stop" errorTitle="Choose a listed status" error="Choose Ready, Reserved or Shipped." sqref="C2:C7"><formula1>"Ready,Reserved,Shipped"</formula1></dataValidation>');
    const validation=validations.length?'<dataValidations count="'+validations.length+'">'+validations.join('')+'</dataValidations>':'';
    const hasFilter=sheet.filters&&(sheet.filters.status!==null||sheet.filters.minimumQuantity!==null);
    return XML+'<worksheet xmlns="'+NS+'" xmlns:r="'+REL+'">'+(hasFilter?'<sheetPr filterMode="1"/>':'')+'<sheetViews><sheetView workbookViewId="0" showGridLines="1"/></sheetViews><sheetFormatPr defaultRowHeight="28"/><cols>'+sheet.widths.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join('')+'</cols><sheetData>'+rows+'</sheetData>'+merges+validation+(tableId?'<tableParts count="1"><tablePart r:id="rIdTable"/></tableParts>':'')+'</worksheet>';
  }
  function nativeTableXml(sheet,id){
    if(!sheet.table||sheet.table.range!=='A1:G7'||sheet.table.headers.length!==7||!['PracticeItems','SortItems','FilterItems','ValidationItems'].includes(sheet.table.name))throw Error('Unexpected native table.');
    const filters=[];
    if(sheet.filters.status!==null){if(sheet.filters.status!=='Ready')throw Error('Unexpected workbook status filter.');filters.push('<filterColumn colId="2"><filters><filter val="Ready"/></filters></filterColumn>');}
    if(sheet.filters.minimumQuantity!==null){if(sheet.filters.minimumQuantity!==5)throw Error('Unexpected workbook quantity filter.');filters.push('<filterColumn colId="3"><customFilters><customFilter operator="greaterThanOrEqual" val="5"/></customFilters></filterColumn>');}
    let sort='';
    if(sheet.sort){if(sheet.sort.column!=='quantity'||sheet.sort.direction!=='asc')throw Error('Unexpected workbook sort.');sort='<sortState ref="A2:G7"><sortCondition ref="D2:D7" descending="0"/></sortState>';}
    return XML+'<table xmlns="'+NS+'" id="'+id+'" name="'+sheet.table.name+'" displayName="'+sheet.table.name+'" ref="A1:G7" headerRowCount="1" totalsRowShown="0"><autoFilter ref="A1:G7">'+filters.join('')+'</autoFilter>'+sort+'<tableColumns count="7">'+sheet.table.headers.map((label,i)=>'<tableColumn id="'+(i+1)+'" name="'+esc(label)+'"/>').join('')+'</tableColumns><tableStyleInfo name="TableStyleMedium4" showFirstColumn="0" showLastColumn="0" showRowStripes="'+(sheet.table.banded?'1':'0')+'" showColumnStripes="0"/></table>';
  }
  function tableParts(model){
    const rel=(id,type,target)=>'<Relationship Id="'+id+'" Type="'+REL+'/'+type+'" Target="'+target+'"/>';
    const relationships=body=>XML+'<Relationships xmlns="'+PKG+'">'+body+'</Relationships>';
    const content=(path,type)=>'<Override PartName="/'+path+'" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.'+type+'+xml"/>';
    const tables=model.sheets.map((sheet,index)=>({sheet,index})).filter(item=>item.sheet.table).map((item,index)=>({...item,id:index+1}));
    const entries=[
      ['[Content_Types].xml',XML+'<Types xmlns="'+CT+'"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+content('xl/workbook.xml','sheet.main')+content('xl/styles.xml','styles')+model.sheets.map((_,i)=>content('xl/worksheets/sheet'+(i+1)+'.xml','worksheet')).join('')+tables.map(t=>content('xl/tables/table'+t.id+'.xml','table')).join('')+'</Types>'],
      ['_rels/.rels',relationships(rel('rId1','officeDocument','xl/workbook.xml'))],
      ['xl/workbook.xml',XML+'<workbook xmlns="'+NS+'" xmlns:r="'+REL+'"><workbookPr date1904="0"/><bookViews><workbookView activeTab="0"/></bookViews><sheets>'+model.sheets.map((sheet,i)=>'<sheet name="'+esc(sheet.name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets><calcPr calcId="191029" calcMode="auto" fullCalcOnLoad="1"/></workbook>'],
      ['xl/_rels/workbook.xml.rels',relationships(model.sheets.map((_,i)=>rel('rId'+(i+1),'worksheet','worksheets/sheet'+(i+1)+'.xml')).join('')+rel('rId'+(model.sheets.length+1),'styles','styles.xml'))],
      ['xl/styles.xml',tableStylesXml()]
    ];
    model.sheets.forEach((sheet,index)=>{
      const table=tables.find(t=>t.index===index);
      entries.push(['xl/worksheets/sheet'+(index+1)+'.xml',tableSheetXml(sheet,table?.id)]);
      if(table){
        entries.push(['xl/worksheets/_rels/sheet'+(index+1)+'.xml.rels',relationships(rel('rIdTable','table','../tables/table'+table.id+'.xml'))]);
        entries.push(['xl/tables/table'+table.id+'.xml',nativeTableXml(sheet,table.id)]);
      }
    });
    return entries;
  }
  function sheetXml(sheet,reference=false,summary=false){
    const rows=sheet.rows.map((row,r)=>{
      const cells=row.map((c,i)=>{
        const address=String.fromCharCode(65+i)+(r+1),a=' r="'+address+'" s="'+c.style+'"';
        if(c.formula){if(!(summary?(address==='G2'&&SUMMARY_FORMULAS[sheet.summaryLesson]===c.formula):reference?REFERENCE_FORMULAS[sheet.referenceLesson]?.[address]===c.formula:FORMULAS.has(c.formula))||typeof c.value!=='number'||!Number.isFinite(c.value))throw Error('Unexpected formula.');return '<c'+a+'><f>'+c.formula+'</f><v>'+c.value+'</v></c>';}
        if(c.value===null)return '<c'+a+'/>';
        if(typeof c.value==='number'){if(!Number.isFinite(c.value))throw Error('Invalid numeric value.');return '<c'+a+'><v>'+c.value+'</v></c>';}
        return '<c'+a+' t="inlineStr"><is><t xml:space="preserve">'+esc(c.value)+'</t></is></c>';
      }).join('');
      return '<row r="'+(r+1)+'" ht="'+(sheet.heights[r]||20)+'" customHeight="1">'+cells+'</row>';
    }).join('');
    const merges=reference&&sheet.merges?'<mergeCells count="'+sheet.merges.length+'">'+sheet.merges.map(range=>'<mergeCell ref="'+esc(range)+'"/>').join('')+'</mergeCells>':'';
    return XML+'<worksheet xmlns="'+NS+'"><sheetViews><sheetView workbookViewId="0" showGridLines="1"/></sheetViews><sheetFormatPr defaultRowHeight="20"/><cols>'+sheet.widths.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join('')+'</cols><sheetData>'+rows+'</sheetData>'+merges+'</worksheet>';
  }
  function stylesXml(unit,reference=false){
    const numeric=unit==='PHP'?4:3;
    const xf=(font=0,fill=0,border=0,fmt=0,wrap=false)=>'<xf numFmtId="'+fmt+'" fontId="'+font+'" fillId="'+fill+'" borderId="'+border+'" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyNumberFormat="1"'+(wrap?' applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>':'/>');
    const font=(color,bold=false)=>'<font>'+(bold?'<b/>':'')+'<sz val="11"/><color rgb="FF'+color+'"/><name val="Calibri"/><family val="2"/></font>';
    const fill=c=>'<fill><patternFill patternType="solid"><fgColor rgb="FF'+c+'"/><bgColor indexed="64"/></patternFill></fill>';
    const edge=e=>'<'+e+' style="thin"><color rgb="FF96B4A0"/></'+e+'>';
    return XML+'<styleSheet xmlns="'+NS+'"><fonts count="3">'+font('222222')+font('FFFFFF',true)+font('185C37',true)+'</fonts><fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'+fill('185C37')+fill('FFF2B3')+fill('E3F1E8')+'</fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>'+['left','right','top','bottom'].map(edge).join('')+'<diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="'+(reference?13:10)+'">'+[xf(),xf(1,2,0,0,true),xf(0,0,0,reference?3:numeric),xf(0,3,1,numeric),xf(2,4,1,numeric),xf(2,3,1,0),xf(0,0,0,0,true),xf(2,4,0,0,true),xf(0,3,1,0),xf(2,4,1,0),...(reference?[xf(0,0,0,4),xf(2,4,1,4),xf(0,3,1,4)]:[])].join('')+'</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  }
  function parts(model,reference=false,summary=false){
    const rel=(id,type,target)=>'<Relationship Id="'+id+'" Type="'+REL+'/'+type+'" Target="'+target+'"/>';
    const relationships=body=>XML+'<Relationships xmlns="'+PKG+'">'+body+'</Relationships>';
    const content=(path,type)=>'<Override PartName="/'+path+'" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.'+type+'+xml"/>';
    const entries=[
      ['[Content_Types].xml',XML+'<Types xmlns="'+CT+'"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+content('xl/workbook.xml','sheet.main')+content('xl/styles.xml','styles')+model.sheets.map((_,i)=>content('xl/worksheets/sheet'+(i+1)+'.xml','worksheet')).join('')+'</Types>'],
      ['_rels/.rels',relationships(rel('rId1','officeDocument','xl/workbook.xml'))],
      ['xl/workbook.xml',XML+'<workbook xmlns="'+NS+'" xmlns:r="'+REL+'"><bookViews><workbookView activeTab="0"/></bookViews><sheets>'+model.sheets.map((s,i)=>'<sheet name="'+esc(s.name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets><calcPr calcId="191029" calcMode="auto" fullCalcOnLoad="1"/></workbook>'],
      ['xl/_rels/workbook.xml.rels',relationships(model.sheets.map((_,i)=>rel('rId'+(i+1),'worksheet','worksheets/sheet'+(i+1)+'.xml')).join('')+rel('rId'+(model.sheets.length+1),'styles','styles.xml'))],
      ['xl/styles.xml',stylesXml(model.scenario.unit,reference)]
    ];
    model.sheets.forEach((s,i)=>entries.push(['xl/worksheets/sheet'+(i+1)+'.xml',sheetXml(s,reference,summary)]));
    return entries;
  }
  const crcTable=Uint32Array.from({length:256},(_,i)=>{let n=i;for(let j=0;j<8;j++)n=(n&1)?(0xedb88320^(n>>>1)):(n>>>1);return n>>>0;});
  function crc32(bytes){let n=0xffffffff;for(const b of bytes)n=crcTable[(n^b)&255]^(n>>>8);return (n^0xffffffff)>>>0;}
  function join(chunks){const bytes=new Uint8Array(chunks.reduce((n,c)=>n+c.length,0));let pos=0;for(const c of chunks){bytes.set(c,pos);pos+=c.length;}return bytes;}
  // ZIP method 0 (stored), UTF-8 file names, fixed DOS date. Bounded, known parts only.
  function zip(entries){
    const encoder=new TextEncoder(),locals=[],directory=[];let offset=0,dirSize=0;
    const record=n=>{const bytes=new Uint8Array(n),view=new DataView(bytes.buffer);return {bytes,u16:(p,v)=>view.setUint16(p,v,true),u32:(p,v)=>view.setUint32(p,v,true)};};
    for(const [path,xml] of entries){
      const name=encoder.encode(path),data=encoder.encode(xml),crc=crc32(data);
      const local=record(30);local.u32(0,0x04034b50);local.u16(4,20);local.u16(6,0x800);local.u16(12,0x21);local.u32(14,crc);local.u32(18,data.length);local.u32(22,data.length);local.u16(26,name.length);
      const central=record(46);central.u32(0,0x02014b50);central.u16(4,20);central.u16(6,20);central.u16(8,0x800);central.u16(14,0x21);central.u32(16,crc);central.u32(20,data.length);central.u32(24,data.length);central.u16(28,name.length);central.u32(42,offset);
      locals.push(local.bytes,name,data);directory.push(central.bytes,name);
      offset+=30+name.length+data.length;dirSize+=46+name.length;
    }
    const end=record(22);end.u32(0,0x06054b50);end.u16(8,entries.length);end.u16(10,entries.length);end.u32(12,dirSize);end.u32(16,offset);
    return join([...locals,...directory,end.bytes]);
  }
  function createWorkbook(id,version,kind){
    const model=buildModel(id,version,kind);
    return {filename:model.filename,mime:MIME,bytes:zip(parts(model))};
  }
  function createFormulaWorkbook(id,version,kind){
    const model=buildFormulaModel(id,version,kind);
    return {filename:model.filename,mime:MIME,bytes:zip(parts(model))};
  }
  function createReferenceWorkbook(id,version,kind){
    const model=buildReferenceModel(id,version,kind);
    return {filename:model.filename,mime:MIME,bytes:zip(parts(model,true))};
  }
  function createTableWorkbook(id,version,kind){
    const model=buildTableModel(id,version,kind);
    return {filename:model.filename,mime:MIME,bytes:zip(tableParts(model))};
  }
  // F4 uses a separate, exact-version native writer. Do not widen any of the
  // earlier formula allowlists or alter the published D2/F1/F2/F3 ZIP bytes.
  const F4_FORMULAS={
    'if-minimum-target':{D2:'IF(B2>=C2,"Ready","Review")',D3:'IF(B3>=C3,"Ready","Review")',D4:'IF(B4>=C4,"Ready","Review")'},
    'xlookup-exact':{F2:'_xlfn.XLOOKUP(E2,A2:A4,C2:C4)'},
    'vlookup-exact':{F2:'VLOOKUP(E2,A2:C4,3,FALSE)'}
  };
  function f4Numeric(value){
    return global.CommonplaceExcelFormulaSyntax.numericCell(value);
  }
  function f4Exercises(id,version){
    const decision=global.CommonplaceExcelDecisionFoundations,conditional=global.CommonplaceExcelConditionalFoundations,
      lookup=global.CommonplaceExcelLookupFoundations;
    if(!decision||!conditional||!lookup)throw Error('The Section 5 lesson libraries are unavailable.');
    const exercises=[
      decision.exercise(id,version,'guided'),
      conditional.exercise(id,version,'guided'),
      lookup.exercise('xlookup-exact',id,version,'guided'),
      lookup.exercise('vlookup-exact',id,version,'guided')
    ];
    const refs=[
      ['if-minimum-target','personal-decisions','decision-foundations','f4a-'],
      ['highlight-below-target','personal-conditional-formatting','conditional-foundations','f4b-'],
      ['xlookup-exact','personal-lookups','lookup-foundations','f4c-xlookup-exact-'],
      ['vlookup-exact','personal-lookups','lookup-foundations','f4c-vlookup-exact-']
    ];
    exercises.forEach((ex,i)=>{
      const [lesson,runtime,rubric,prefix]=refs[i];
      if(ex.lesson.id!==lesson||ex.lesson.version!==1||ex.lesson.runtime.id!==runtime||
          ex.lesson.runtime.version!==1||ex.lesson.rubric.id!==rubric||ex.lesson.rubric.version!==1||
          ex.dataset.id!==prefix+id+'-guided'||ex.dataset.version!==1||ex.mode!=='guided'||
          ex.scenario.id!==id||ex.scenario.version!==version)
        throw Error('Unsupported Section 5 workbook material version.');
    });
    return exercises;
  }
  function f4WorkbookContext(id,version){
    const scenario=scenarioFor(id,version),exercises=f4Exercises(id,version);
    return {title:scenario.title,units:exercises.map(ex=>ex.unit),sheetCount:5};
  }
  function buildF4Model(id,version,kind){
    if(!['practice','solution'].includes(kind))throw Error('Unknown workbook type.');
    const scenario=scenarioFor(id,version),done=kind==='solution',exercises=f4Exercises(id,version),
      [decision,conditional,xlookup,vlookup]=exercises;
    const decisionEngine=global.CommonplaceExcelDecisionFoundations,conditionalEngine=global.CommonplaceExcelConditionalFoundations,
      lookupEngine=global.CommonplaceExcelLookupFoundations;
    const valueStyle=ex=>ex.unit==='PHP'?10:2;
    const resultStyle=(ex,completed)=>ex.unit==='PHP'?(completed?11:12):(completed?4:3);
    const amount=(ex,address)=>cell(f4Numeric(ex.values[address]),valueStyle(ex));
    const heading=text=>cell(text,1);
    const names=['01 IF','02 Conditional format','03 XLOOKUP','04 VLOOKUP'];
    const versionText=ex=>ex.dataset.id+' · dataset '+ex.dataset.version+' · lesson '+ex.lesson.version;
    const descriptions=[
      'In D2:D4 enter IF tests comparing column B with column C in each row. Return Ready if the value is at least the target; otherwise return Review. Equality is included.',
      'Select B2:B4. In Home → Conditional Formatting → Highlight Cells Rules → Less Than, enter the target in D2 and select light red fill with dark red text. Do not manually color the cells. Changing D2 alone does not change an applied rule; use Manage Rules to edit its threshold.',
      'In F2 use XLOOKUP to find E2 in A2:A4 and return the corresponding amount from C2:C4. Exact matching is the default. Change E2 to another code to see the result update.',
      'In F2 use VLOOKUP to find E2 in A2:C4 and return its third column. Specify FALSE (or 0) for exact matching. The table need not be sorted.'
    ];
    const guide=[
      [heading('COMMONPLACE · EXCEL STUDY'),heading(done?'F4 · SOLUTIONS':'F4 · PRACTICE')],
      [cell('Professional context',7),cell(scenario.title,6)],
      [cell('How to use',7),cell(done?'Compare your work with these editable formulas and the native conditional rule. Change inputs to see the results update.':'Save a copy, open each exercise tab and follow its task. Yellow formula cells are blank; the conditional-formatting sheet has no applied rule yet.',6)],
      ...exercises.map((ex,i)=>[cell(names[i],7),cell(descriptions[i]+' Units: '+ex.unit+'.',6)]),
      [cell('Lookup compatibility',7),cell('XLOOKUP requires a supported newer Excel version, such as Microsoft 365 or Excel 2021/2024. In older Excel, practise VLOOKUP instead. A missing exact code returns #N/A; a real zero is a valid amount.',6)],
      [cell('Fictional data',7),cell('Every sheet uses its own guided example; prices and amounts are fictional. Currency is shown in the headers; there is no currency conversion.',6)],
      [cell('Material version',7),cell(scenario.id+' · scenario '+scenario.version+' · F4 workbook 1 · guided datasets 1',6)],
      [cell('Save / review',7),cell('Excel edits stay in the file on your device. Commonplace does not import, collect or grade those edits. The solution is a separate self-study file.',6)]
    ];
    function exerciseSheet(ex,index,rows,widths,extra={}){
      const details=[
        ['Task',descriptions[index]],
        ['Context and units',ex.context+' Units: '+ex.unit+'. All values are fictional.'],
        ['Material version',versionText(ex)]
      ];
      rows.push([], ...details.map(([label,value])=>[cell(label,7),cell(value,6)]));
      return {name:names[index],lesson:ex.lesson.id,rows,widths,
        heights:[42,28,28,28,12,72,54,34],
        merges:details.map((_,i)=>'B'+(i+6)+':'+String.fromCharCode(64+widths.length)+(i+6)),
        ...extra};
    }
    const ifRows=[[heading('Item'),heading(decision.actual+' ('+decision.unit+')'),
      heading(decision.target+' ('+decision.unit+')'),heading('Decision')]];
    for(let row=2;row<=4;row++){
      const address='D'+row,formula=F4_FORMULAS['if-minimum-target'][address];
      const expected=decisionEngine.evaluate('='+formula,decision.values).result;
      if(!['Ready','Review'].includes(expected))throw Error('Invalid reviewed IF result.');
      ifRows.push([cell(decision.labels[row-2]),amount(decision,'B'+row),amount(decision,'C'+row),
        done?{value:expected,style:9,formula}:cell(null,5)]);
    }
    const threshold=f4Numeric(conditional.threshold);
    const rule=conditionalEngine.apply({range:'B2:B4',operator:'lt',threshold:conditional.threshold,style:'red'});
    if(rule.range!=='B2:B4'||rule.operator!=='lt'||rule.style!=='red'||f4Numeric(rule.threshold)!==threshold)
      throw Error('Invalid reviewed conditional rule.');
    const cfRows=[[heading('Item'),heading(conditional.heading+' ('+conditional.unit+')'),cell(null),heading('Task target ('+conditional.unit+')')]];
    for(let row=2;row<=4;row++){
      cfRows.push([cell(conditional.labels[row-2]),amount(conditional,'B'+row),cell(null),
        row===2?cell(threshold,valueStyle(conditional)):cell(null)]);
    }
    function lookupSheet(ex,index){
      const formula=F4_FORMULAS[ex.lesson.id].F2;
      // The OOXML future-function prefix is required for the native XLOOKUP
      // formula. The reviewed simulator itself uses the ordinary Excel syntax.
      const result=lookupEngine.evaluate('='+formula.replace(/^_xlfn\./,''),ex.values);
      if(result.error!==null||typeof result.result!=='number'||!Number.isFinite(result.result))
        throw Error('Invalid reviewed lookup result.');
      const rows=[[heading('Code'),heading('Item'),heading(ex.heading+' ('+ex.unit+')'),cell(null),
        heading('Lookup code'),heading('Returned amount ('+ex.unit+')')]];
      for(let row=2;row<=4;row++){
        rows.push([cell(ex.values['A'+row]),cell(ex.values['B'+row]),amount(ex,'C'+row),cell(null),
          row===2?cell(ex.values.E2):cell(null),
          row===2?(done?{value:result.result,style:resultStyle(ex,true),formula}:cell(null,resultStyle(ex,false))):cell(null)]);
      }
      return exerciseSheet(ex,index,rows,[19,32,22,4,19,25]);
    }
    return {scenario,kind,filename:'Commonplace-Excel-'+id+'-v'+version+'-F4-'+kind+'.xlsx',
      sheets:[
        {name:'Read me',rows:guide,widths:[31,85],heights:[32,28,70,70,70,70,70,70,52,36,56]},
        exerciseSheet(decision,0,ifRows,[31,23,23,21]),
        exerciseSheet(conditional,1,cfRows,[31,23,5,24],{conditional:done?{range:'B2:B4',threshold}:null}),
        lookupSheet(xlookup,2),lookupSheet(vlookup,3)
      ]};
  }
  function f4SheetXml(sheet){
    const rows=sheet.rows.map((row,r)=>{
      const cells=row.map((c,i)=>{
        const address=String.fromCharCode(65+i)+(r+1),a=' r="'+address+'" s="'+c.style+'"';
        if(c.formula){
          if(F4_FORMULAS[sheet.lesson]?.[address]!==c.formula)throw Error('Unexpected F4 formula.');
          if(sheet.lesson==='if-minimum-target'){
            if(!['Ready','Review'].includes(c.value))throw Error('Invalid IF cache.');
            return '<c'+a+' t="str"><f>'+esc(c.formula)+'</f><v>'+esc(c.value)+'</v></c>';
          }
          if(typeof c.value!=='number'||!Number.isFinite(c.value))throw Error('Invalid lookup cache.');
          return '<c'+a+'><f>'+esc(c.formula)+'</f><v>'+c.value+'</v></c>';
        }
        if(c.value===null)return '<c'+a+'/>';
        if(typeof c.value==='number'){
          if(!Number.isFinite(c.value))throw Error('Invalid numeric value.');
          return '<c'+a+'><v>'+c.value+'</v></c>';
        }
        return '<c'+a+' t="inlineStr"><is><t xml:space="preserve">'+esc(c.value)+'</t></is></c>';
      }).join('');
      return '<row r="'+(r+1)+'" ht="'+(sheet.heights[r]||20)+'" customHeight="1">'+cells+'</row>';
    }).join('');
    const merges=sheet.merges?'<mergeCells count="'+sheet.merges.length+'">'+sheet.merges.map(range=>'<mergeCell ref="'+esc(range)+'"/>').join('')+'</mergeCells>':'';
    let conditional='';
    if(sheet.conditional){
      const {range,threshold}=sheet.conditional;
      if(sheet.lesson!=='highlight-below-target'||range!=='B2:B4'||!Number.isFinite(threshold)||Math.abs(threshold)>1e12)
        throw Error('Invalid F4 conditional rule.');
      conditional='<conditionalFormatting sqref="B2:B4"><cfRule type="cellIs" dxfId="0" priority="1" operator="lessThan"><formula>'+threshold+'</formula></cfRule></conditionalFormatting>';
    }
    return XML+'<worksheet xmlns="'+NS+'"><sheetViews><sheetView workbookViewId="0" showGridLines="1"/></sheetViews><sheetFormatPr defaultRowHeight="20"/><cols>'+
      sheet.widths.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join('')+'</cols><sheetData>'+rows+'</sheetData>'+merges+conditional+'</worksheet>';
  }
  function f4Parts(model){
    const rel=(id,type,target)=>'<Relationship Id="'+id+'" Type="'+REL+'/'+type+'" Target="'+target+'"/>';
    const relationships=body=>XML+'<Relationships xmlns="'+PKG+'">'+body+'</Relationships>';
    const content=(path,type)=>'<Override PartName="/'+path+'" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.'+type+'+xml"/>';
    const styles=stylesXml('JPY',true).replace('</styleSheet>',
      '<dxfs count="1"><dxf><font><color rgb="FF9C0006"/></font><fill><patternFill patternType="solid"><fgColor rgb="FFFFC7CE"/><bgColor rgb="FFFFC7CE"/></patternFill></fill></dxf></dxfs></styleSheet>');
    const entries=[
      ['[Content_Types].xml',XML+'<Types xmlns="'+CT+'"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+content('xl/workbook.xml','sheet.main')+content('xl/styles.xml','styles')+model.sheets.map((_,i)=>content('xl/worksheets/sheet'+(i+1)+'.xml','worksheet')).join('')+'</Types>'],
      ['_rels/.rels',relationships(rel('rId1','officeDocument','xl/workbook.xml'))],
      ['xl/workbook.xml',XML+'<workbook xmlns="'+NS+'" xmlns:r="'+REL+'"><bookViews><workbookView activeTab="0"/></bookViews><sheets>'+model.sheets.map((s,i)=>'<sheet name="'+esc(s.name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets><calcPr calcId="191029" calcMode="auto" fullCalcOnLoad="1"/></workbook>'],
      ['xl/_rels/workbook.xml.rels',relationships(model.sheets.map((_,i)=>rel('rId'+(i+1),'worksheet','worksheets/sheet'+(i+1)+'.xml')).join('')+rel('rId'+(model.sheets.length+1),'styles','styles.xml'))],
      ['xl/styles.xml',styles]
    ];
    model.sheets.forEach((sheet,i)=>entries.push(['xl/worksheets/sheet'+(i+1)+'.xml',f4SheetXml(sheet)]));
    return entries;
  }
  function createF4Workbook(id,version,kind){
    const model=buildF4Model(id,version,kind);
    return {filename:model.filename,mime:MIME,bytes:zip(f4Parts(model))};
  }
  // F5D-1: exact guided Section 6 material, separate formula allowlist.
  const SUMMARY_FORMULAS=Object.freeze({
    'sumif-status':'SUMIF(B2:B7,F2,D2:D7)',
    'sumifs-status-group':'SUMIFS(D2:D7,B2:B7,F2,C2:C7,F3)',
    'countif-status':'COUNTIF(B2:B7,F2)'
  });
  function summaryExercises(id,version){
    const engine=global.CommonplaceExcelSummaryFoundations;
    if(!engine)throw Error('The Section 6 summary lesson library is unavailable.');
    return Object.entries(SUMMARY_FORMULAS).map(([lesson,formula])=>{
      const ex=engine.exercise(lesson,id,version,'guided');
      if(ex.lesson.id!==lesson||ex.lesson.version!==1||
          ex.lesson.runtime.id!=='personal-conditional-summaries'||ex.lesson.runtime.version!==1||
          ex.lesson.rubric.id!=='conditional-summary-foundations'||ex.lesson.rubric.version!==1||
          ex.lesson.worksheet.formula!=='='+formula||ex.dataset.id!=='f5a-'+lesson+'-'+id+'-guided'||
          ex.dataset.version!==1||ex.mode!=='guided'||ex.scenario.id!==id||ex.scenario.version!==version)
        throw Error('Unsupported Section 6 workbook material version.');
      return ex;
    });
  }
  function summaryWorkbookContext(id,version){
    const s=scenarioFor(id,version),exercises=summaryExercises(id,version);
    return {title:s.title,units:exercises.map(ex=>ex.lesson.fn==='COUNTIF'?'records':ex.unit),sheetCount:4};
  }
  function buildSummaryModel(id,version,kind){
    if(!['practice','solution'].includes(kind))throw Error('Unknown workbook type.');
    const scenario=scenarioFor(id,version),done=kind==='solution',
      exercises=summaryExercises(id,version),engine=global.CommonplaceExcelSummaryFoundations;
    const names=['01 SUMIF','02 SUMIFS','03 COUNTIF'];
    const tasks=[
      'In G2, add the amounts in D2:D7 for records whose status in B2:B7 matches F2. Use SUMIF; its sum range is the third argument.',
      'In G2, add the amounts in D2:D7 only when the status in B2:B7 matches F2 AND the group in C2:C7 matches F3. Use SUMIFS; its sum range comes first.',
      'In G2, count records whose status in B2:B7 matches F2 using COUNTIF. A matching record with zero amount still counts as one.'
    ];
    const guide=[
      [cell('COMMONPLACE · EXCEL STUDY',1),cell(done?'F5D-1 · SOLUTIONS':'F5D-1 · PRACTICE',1)],
      [cell('Professional context',7),cell(scenario.title,6)],
      [cell('How to use',7),cell(done?'Compare with these editable formulas. Change F2, F3 (SUMIFS only) or an amount to explore recalculation.':'Save a copy. Read each task and enter your own formula into the yellow blank G2 cell.',6)],
      ...exercises.map((ex,i)=>[cell(names[i],7),cell(tasks[i],6)]),
      [cell('Zero versus count',7),cell('No matching records gives zero. A matching zero-amount record contributes zero to a sum but one to a count.',6)],
      [cell('Fictional material',7),cell('Each tab uses its own guided dataset. There is no currency conversion. Native Excel supports more criteria than the bounded simulator; use the supplied exact text criteria for these tasks.',6)],
      [cell('Material version',7),cell(id+' · scenario '+version+' · F5D-1 workbook 1 · F5A guided datasets 1',6)],
      [cell('Save / review',7),cell('Keep your completed file on your device. Commonplace does not collect or grade external workbook edits. The solution is a separate self-study file.',6)]
    ];
    const sheets=exercises.map((ex,i)=>{
      const count=ex.lesson.fn==='COUNTIF',formula=SUMMARY_FORMULAS[ex.lesson.id],
        result=engine.evaluate('='+formula,ex.values);
      if(result.error!==null||typeof result.result!=='number'||!Number.isFinite(result.result))
        throw Error('Invalid reviewed summary result.');
      const style=ex.unit==='PHP'?10:2,answerStyle=count?(done?9:8):ex.unit==='PHP'?(done?11:12):(done?4:3);
      const rows=[[cell('Record',1),cell('Status',1),cell(ex.groupHeading,1),cell(ex.heading+' ('+ex.unit+')',1),
        cell(null),cell('Criterion',1),cell('Result ('+(count?'records':ex.unit)+')',1)]];
      for(let row=2;row<=7;row++){
        const v=ex.values,amount=global.CommonplaceExcelFormulaSyntax.numericCell(v['D'+row]);
        if(!Number.isFinite(amount))throw Error('Invalid guided amount.');
        rows.push([cell(v['A'+row]),cell(v['B'+row]),cell(v['C'+row]),cell(amount,style),cell(null),
          row===2?cell(v.F2,6):row===3?cell(v.F3,6):cell(null),
          row===2?(done?{value:result.result,style:answerStyle,formula}:cell(null,answerStyle)):cell(null)]);
      }
      rows.push([], [cell('Task',7),cell(tasks[i],6)], [cell('Criteria',7),cell('F2 is the status. F3 is the group; used only by SUMIFS in these tasks.',6)],
        [cell('Context and units',7),cell(ex.context+' Amount unit: '+ex.unit+'. Result unit: '+(count?'records':ex.unit)+'.',6)],
        [cell('Material version',7),cell(ex.dataset.id+' · dataset '+ex.dataset.version+' · lesson '+ex.lesson.version,6)]);
      return {name:names[i],summaryLesson:ex.lesson.id,rows,widths:[34,18,22,25,4,22,24],
        heights:[42,25,25,25,25,25,25,12,42,34,42,30],
        merges:['B9:G9','B10:G10','B11:G11','B12:G12']};
    });
    return {scenario,kind,filename:'Commonplace-Excel-'+id+'-v'+version+'-F5D1-'+kind+'.xlsx',
      sheets:[{name:'Read me',rows:guide,widths:[31,88],heights:[32,30,62,60,60,60,48,62,36,60]},...sheets]};
  }
  function createSummaryWorkbook(id,version,kind){
    const model=buildSummaryModel(id,version,kind);
    return {filename:model.filename,mime:MIME,bytes:zip(parts(model,true,true))};
  }
  // F5D-2: native, refreshable PivotTables with one independent cache per task.
  // Starter files contain the same source ranges but no completed pivot or cache.
  const PIVOT_TASKS=Object.freeze([
    {id:'pivot-group-total',name:'01 Group totals',goal:{rows:'group',columns:'none',values:'sum-amount',filter:'all'}},
    {id:'pivot-status-count',name:'02 Status counts',goal:{rows:'group',columns:'status',values:'count-records',filter:'all'}},
    {id:'pivot-filtered-total',name:'03 Ready totals',goal:{rows:'group',columns:'none',values:'sum-amount',filter:'Ready'}}
  ]);
  function pivotExercises(id,version){
    const engine=global.CommonplaceExcelPivotFoundations;
    if(!engine)throw Error('The Section 6 PivotTable lesson library is unavailable.');
    return PIVOT_TASKS.map(task=>{
      const ex=engine.exercise(task.id,id,version,'guided');
      if(ex.lesson.id!==task.id||ex.lesson.version!==1||
          ex.lesson.runtime.id!=='personal-pivots'||ex.lesson.runtime.version!==1||
          ex.lesson.rubric.id!=='pivot-foundations'||ex.lesson.rubric.version!==1||
          ex.lesson.worksheet.range!=='A1:D7'||ex.dataset.id!=='f5b-'+task.id+'-'+id+'-guided'||
          ex.dataset.version!==1||ex.mode!=='guided'||ex.scenario.id!==id||ex.scenario.version!==version||
          Object.keys(task.goal).some(k=>ex.lesson.goal[k]!==task.goal[k]))
        throw Error('Unsupported PivotTable workbook material version.');
      return ex;
    });
  }
  function pivotWorkbookContext(id,version){
    const s=scenarioFor(id,version),exercises=pivotExercises(id,version);
    return {title:s.title,units:exercises.map((ex,i)=>i===1?'records':ex.unit),sheetCount:4};
  }
  function buildPivotModel(id,version,kind){
    if(!['practice','solution'].includes(kind))throw Error('Unknown workbook type.');
    const scenario=scenarioFor(id,version),done=kind==='solution',engine=global.CommonplaceExcelPivotFoundations,
      exercises=pivotExercises(id,version);
    const tasks=exercises.map((ex,i)=>{
      const field=ex.groupHeading;
      return 'Select A1:D7, then Insert → PivotTable → Existing Worksheet: F4. Put '+field+' in Rows, '+
        (i===1?'Status in Columns and Record in Values (Value Field Settings → Count). Include every status.':
        'Amount in Values (Value Field Settings → Sum). Leave Columns empty. '+
        (i===2?'Put Status in Filters and select Ready only.':'Include all statuses.'));
    });
    const guide=[
      [cell('COMMONPLACE · EXCEL STUDY',1),cell(done?'F5D-2 · SOLUTIONS':'F5D-2 · PRACTICE',1)],
      [cell('Professional context',7),cell(scenario.title,6)],
      [cell('How to use',7),cell(done?'Each exercise contains a native PivotTable linked to its own six-row source. Select a PivotTable cell to change fields. Edit a source amount, then use PivotTable Analyze → Refresh.':'Save a copy. Each exercise has an editable six-row source and an empty F4 destination. Use Insert → PivotTable to create your own report. Do not overwrite source rows.',6)],
      ...exercises.map((ex,i)=>[cell(PIVOT_TASKS[i].name,7),cell(tasks[i],6)]),
      [cell('Count versus sum',7),cell('Count of Record counts nonblank labels, even where Amount is zero. Empty cross-tab intersections are blank. Sum of Amount adds numeric values in the displayed source unit.',6)],
      [cell('Refresh / filter',7),cell('A native report filter changes the summary, not the source. Refresh after changing A2:D7. In the filtered task select Ready; all six original records remain in the source and cache.',6)],
      [cell('Material version',7),cell(id+' · scenario '+version+' · F5D-2 workbook 1 · F5B guided datasets 1',6)],
      [cell('Save / review',7),cell('Fictional material. Excel edits stay on your device; Commonplace does not import or grade them. The solution is a separate self-study file.',6)]
    ];
    const sheets=exercises.map((ex,i)=>{
      const task=PIVOT_TASKS[i],cross=i===1,filtered=i===2,
        config=engine.layout(task.goal),snapshot=engine.capture(ex.values),view=engine.view(config,snapshot),
        headers=['Record','Status',ex.groupHeading,'Amount'],source=[];
      for(let row=2;row<=7;row++){
        const record=['A','B','C'].map(col=>ex.values[col+row]);
        const amount=global.CommonplaceExcelFormulaSyntax.numericCell(ex.values['D'+row]);
        if(record.some(x=>typeof x!=='string'||!x)||!Number.isFinite(amount))throw Error('Invalid guided PivotTable source.');
        source.push([...record,amount]);
      }
      if(new Set(headers).size!==4||view.rows.length!==2||(cross&&view.columns.length!==3))
        throw Error('Unexpected guided PivotTable shape.');
      const rows=[headers.map(v=>cell(v,1)),...source.map(record=>record.map((v,j)=>cell(v,j===3?(ex.unit==='PHP'?10:2):0)))];
      const put=(row,col,value,style=0)=>{
        while(rows.length<row)rows.push([]);
        while(rows[row-1].length<col)rows[row-1].push(cell(null));
        rows[row-1][col-1]=cell(value,style);
      };
      const caption=cross?'Count of Record':'Sum of Amount',valueStyle=cross?2:ex.unit==='PHP'?10:2,
        totalStyle=cross?4:ex.unit==='PHP'?11:4;
      let reportRef=null;
      if(done){
        if(filtered){put(2,6,'Status',1);put(2,7,'Ready',7);}
        if(cross){
          put(4,6,caption,1);put(4,7,'Status',1);
          put(5,6,ex.groupHeading,1);
          view.columns.forEach((label,j)=>put(5,7+j,label,1));put(5,10,'Grand Total',1);
          view.rows.forEach((row,j)=>{
            put(6+j,6,row.label);
            row.cells.forEach((value,k)=>put(6+j,7+k,value,valueStyle));put(6+j,10,row.total,totalStyle);
          });
          put(8,6,'Grand Total',7);view.columnTotals.forEach((v,j)=>put(8,7+j,v,totalStyle));put(8,10,view.grandTotal,totalStyle);
          reportRef='F4:J8';
        }else{
          put(4,6,ex.groupHeading,1);put(4,7,caption,1);
          view.rows.forEach((row,j)=>{put(5+j,6,row.label);put(5+j,7,row.cells[0],valueStyle);});
          put(7,6,'Grand Total',7);put(7,7,view.grandTotal,totalStyle);
          reportRef='F4:G7';
        }
      }
      const notes=[
        ['Task',tasks[i]],['Source and units',ex.context+' Amount: '+ex.unit+'. Report: '+(cross?'records':ex.unit)+'. All records are fictional.'],
        ['Material version',ex.dataset.id+' · dataset '+ex.dataset.version+' · lesson '+ex.lesson.version],
        ['Next step',done?'Edit A2:D7, then refresh the PivotTable. Do not type over report cells.':'The target F4 is intentionally empty. Create the PivotTable yourself.']
      ];
      notes.forEach(([label,value],j)=>{put(10+j,1,label,7);put(10+j,2,value,6);});
      return {name:task.name,rows,widths:[35,17,23,21,4,26,22,18,18,18],
        heights:[34,26,26,26,26,26,26,26,14,68,54,36,46],
        merges:['B10:D10','B11:D11','B12:D12','B13:D13'],
        pivot:done?{index:i+1,headers,source,config,view,reportRef,caption,amountFmt:ex.unit==='PHP'?4:3,numFmt:cross?1:ex.unit==='PHP'?4:3}:null};
    });
    return {scenario,kind,filename:'Commonplace-Excel-'+id+'-v'+version+'-F5D2-'+kind+'.xlsx',
      sheets:[{name:'Read me',rows:guide,widths:[32,88],heights:[32,30,74,66,66,66,55,60,36,52]},...sheets]};
  }
  function nativePivotParts(model){
    const entries=parts(model,true),pivots=model.sheets.filter(s=>s.pivot);
    if(!pivots.length)return entries;
    const rel=(id,type,target)=>'<Relationship Id="'+id+'" Type="'+REL+'/'+type+'" Target="'+target+'"/>';
    const relationships=body=>XML+'<Relationships xmlns="'+PKG+'">'+body+'</Relationships>';
    const content=(path,type)=>'<Override PartName="/'+path+'" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.'+type+'+xml"/>';
    const append=(path,end,value)=>{
      const entry=entries.find(e=>e[0]===path);
      if(!entry||!entry[1].endsWith(end))throw Error('Missing PivotTable package parent.');
      entry[1]=entry[1].slice(0,-end.length)+value+end;
    };
    const cacheRefs=[],bookRels=[],overrides=[];
    for(const sheet of pivots){
      const p=sheet.pivot,n=p.index,cacheId=n,cross=p.config.columns==='status',filtered=p.config.filter==='Ready';
      const pivotPath='xl/pivotTables/pivotTable'+n+'.xml',
        cachePath='xl/pivotCache/pivotCacheDefinition'+n+'.xml',
        recordsPath='xl/pivotCache/pivotCacheRecords'+n+'.xml';
      const shared=[0,1,2].map(j=>[...new Set(p.source.map(record=>record[j]))].sort());
      const index=(j,v)=>{const k=shared[j].indexOf(v);if(k<0)throw Error('Missing PivotTable cache member.');return k;};
      const numbers=p.source.map(record=>record[3]),integers=numbers.every(Number.isInteger);
      const cacheFields=p.headers.map((header,j)=>'<cacheField name="'+esc(header)+'" numFmtId="'+(j===3?p.amountFmt:0)+'">'+
        (j===3?'<sharedItems containsSemiMixedTypes="0" containsString="0" containsNonDate="1" containsNumber="1" containsInteger="'+(integers?'1':'0')+'" minValue="'+Math.min(...numbers)+'" maxValue="'+Math.max(...numbers)+'"/>':
          '<sharedItems count="'+shared[j].length+'">'+shared[j].map(v=>'<s v="'+esc(v)+'"/>').join('')+'</sharedItems>')+'</cacheField>').join('');
      const cache=XML+'<pivotCacheDefinition xmlns="'+NS+'" xmlns:r="'+REL+'" r:id="rIdRecords" saveData="1" refreshOnLoad="0" enableRefresh="1" createdVersion="6" refreshedVersion="6" minRefreshableVersion="3" recordCount="6">'+
        '<cacheSource type="worksheet"><worksheetSource ref="A1:D7" sheet="'+esc(sheet.name)+'"/></cacheSource><cacheFields count="4">'+cacheFields+'</cacheFields></pivotCacheDefinition>';
      const records=XML+'<pivotCacheRecords xmlns="'+NS+'" count="6">'+p.source.map(record=>'<r>'+
        record.slice(0,3).map((v,j)=>'<x v="'+index(j,v)+'"/>').join('')+'<n v="'+record[3]+'"/></r>').join('')+'</pivotCacheRecords>';
      const rowLabels=p.view.rows.map(row=>row.label),colLabels=cross?p.view.columns:[];
      // Items are indexed within their field; rowItems/colItems index those items, not worksheet cells.
      const fieldItems=(j,labels,grand)=>'<items count="'+(labels.length+(grand?1:0))+'">'+labels.map(v=>'<item x="'+index(j,v)+'"/>').join('')+(grand?'<item t="default"/>':'')+'</items>';
      const fields='<pivotField'+(cross?' dataField="1"':'')+' showAll="0"/>'+
        (cross?'<pivotField axis="axisCol" showAll="0">'+fieldItems(1,colLabels,true)+'</pivotField>':
         filtered?'<pivotField axis="axisPage" showAll="0">'+fieldItems(1,shared[1],false)+'</pivotField>':'<pivotField showAll="0"/>')+
        '<pivotField axis="axisRow" showAll="0">'+fieldItems(2,rowLabels,true)+'</pivotField>'+
        '<pivotField'+(!cross?' dataField="1"':'')+' showAll="0"/>';
      const axisItems=labels=>labels.map((_,j)=>'<i><x v="'+j+'"/></i>').join('')+'<i t="grand"><x/></i>';
      const table=XML+'<pivotTableDefinition xmlns="'+NS+'" xmlns:r="'+REL+'" r:id="rIdCache" name="CommonplacePivot'+n+'" cacheId="'+cacheId+'" dataCaption="Values" grandTotalCaption="Grand Total" createdVersion="6" updatedVersion="6" minRefreshableVersion="3" rowGrandTotals="1" colGrandTotals="1" compact="1" compactData="1" rowHeaderCaption="'+esc(p.headers[2])+'"'+(cross?' colHeaderCaption="Status"':'')+'>'+
        '<location ref="'+p.reportRef+'" firstHeaderRow="1" firstDataRow="'+(cross?2:1)+'" firstDataCol="1"'+(filtered?' rowPageCount="1" colPageCount="1"':'')+'/>'+
        '<pivotFields count="4">'+fields+'</pivotFields><rowFields count="1"><field x="2"/></rowFields>'+
        '<rowItems count="'+(rowLabels.length+1)+'">'+axisItems(rowLabels)+'</rowItems>'+
        (cross?'<colFields count="1"><field x="1"/></colFields><colItems count="'+(colLabels.length+1)+'">'+axisItems(colLabels)+'</colItems>':'<colItems count="1"><i><x/></i></colItems>')+
        (filtered?'<pageFields count="1"><pageField fld="1" item="'+index(1,'Ready')+'" hier="-1"/></pageFields>':'')+
        '<dataFields count="1"><dataField name="'+p.caption+'" fld="'+(cross?0:3)+'" subtotal="'+(cross?'count':'sum')+'" baseField="0" baseItem="0" numFmtId="'+p.numFmt+'"/></dataFields>'+
        '<pivotTableStyleInfo name="PivotStyleMedium9" showRowHeaders="1" showColHeaders="1" showRowStripes="0" showColStripes="0" showLastColumn="1"/></pivotTableDefinition>';
      entries.push([pivotPath,table],[cachePath,cache],[recordsPath,records],
        ['xl/worksheets/_rels/sheet'+(n+1)+'.xml.rels',relationships(rel('rIdPivot','pivotTable','../pivotTables/pivotTable'+n+'.xml'))],
        ['xl/pivotTables/_rels/pivotTable'+n+'.xml.rels',relationships(rel('rIdCache','pivotCacheDefinition','../pivotCache/pivotCacheDefinition'+n+'.xml'))],
        ['xl/pivotCache/_rels/pivotCacheDefinition'+n+'.xml.rels',relationships(rel('rIdRecords','pivotCacheRecords','pivotCacheRecords'+n+'.xml'))]);
      cacheRefs.push('<pivotCache cacheId="'+cacheId+'" r:id="rIdPivotCache'+n+'"/>');
      bookRels.push(rel('rIdPivotCache'+n,'pivotCacheDefinition','pivotCache/pivotCacheDefinition'+n+'.xml'));
      overrides.push(content(pivotPath,'pivotTable'),content(cachePath,'pivotCacheDefinition'),content(recordsPath,'pivotCacheRecords'));
    }
    // The worksheet-to-pivot relationship is the native sheet association.
    // Pivot caches are registered after calcPr in the workbook element order.
    append('[Content_Types].xml','</Types>',overrides.join(''));
    append('xl/workbook.xml','</workbook>','<pivotCaches>'+cacheRefs.join('')+'</pivotCaches>');
    append('xl/_rels/workbook.xml.rels','</Relationships>',bookRels.join(''));
    return entries;
  }
  function createPivotWorkbook(id,version,kind){
    const model=buildPivotModel(id,version,kind);
    return {filename:model.filename,mime:MIME,bytes:zip(nativePivotParts(model))};
  }
  function download(file){
    const url=URL.createObjectURL(new Blob([file.bytes],{type:file.mime}));
    const a=document.createElement('a');a.href=url;a.download=file.filename;
    document.body.append(a);
    try{a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
  }
  function mount({panel,getScenario}){
    if(!panel||panel.dataset.tutorialMounted)return;
    const context=panel.querySelector('[data-tutorial-context]'),status=panel.querySelector('[data-tutorial-status]');
    const practice=panel.querySelector('[data-tutorial-practice]'),solution=panel.querySelector('[data-tutorial-solution]');
    if(!context||!status||!practice||!solution)return;
    panel.dataset.tutorialMounted='true';
    function refresh(){const s=getScenario();context.textContent='Current example: '+s.title+' · '+s.unit+' · 5 worksheets per file';status.textContent='';}
    function handle(kind){
      try{const s=getScenario(),file=createWorkbook(s.id,s.version,kind);download(file);status.textContent='Prepared '+file.filename+'. Open it from your browser downloads.';}
      catch(e){status.textContent='Could not prepare this workbook. '+(e.message||'Try again.');}
    }
    practice.addEventListener('click',()=>handle('practice'));solution.addEventListener('click',()=>handle('solution'));
    refresh();return {refresh};
  }
  // F5D-3 shares only the deterministic ZIP and XML package primitives.
  // Keep the released workbook generators and their outputs unchanged.
  global.CommonplaceExcelWorkbookPackaging=Object.freeze({
    zip,parts,esc,cell,scenarioFor,sheetXml,stylesXml,XML,NS,REL,PKG,CT,MIME
  });
  global.CommonplaceExcelTutorials={buildModel,createWorkbook,buildFormulaModel,createFormulaWorkbook,buildReferenceModel,createReferenceWorkbook,buildTableModel,createTableWorkbook,buildF4Model,createF4Workbook,f4WorkbookContext,buildSummaryModel,createSummaryWorkbook,summaryWorkbookContext,buildPivotModel,createPivotWorkbook,pivotWorkbookContext,mount};
})(window);
