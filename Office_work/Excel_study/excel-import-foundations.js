/* F6A: fictional, versioned samples; personal source text stays outside this adapter. */
(function(global){
  'use strict';
  const C=global.CommonplaceExcelCurriculum,S=global.CommonplaceExcelScenarios;
  if(!C||!S)throw Error('Load the Excel curriculum and scenarios before import foundations.');
  const runtime=Object.freeze({id:'personal-data-import',version:1});
  const rubric=Object.freeze({id:'data-import-foundations',version:1});
  const lessonId='preview-delimited-data';
  const samples={
    'general-office':{
      labels:['Notebook batch','Pen batch','Folder batch','Display samples','Envelope batch','Paper batch'],
      groups:['Front Office','Warehouse'],amounts:['12.00','20.00','8.00','0.00','16.00','10.00'],unit:'items',code:100,
    },
    'jp-ph-trade':{
      labels:['Used office chairs','Used rice cookers','Used electric fans','Sample accessories','Used bookshelves','Used tables'],
      groups:['Manila','Cebu'],amounts:['1800.00','2400.00','1600.00','0.00','2500.00','900.00'],unit:'JPY',code:200,
    },
    'ph-customer-quote':{
      labels:['Bookshelf quote','Dining table quote','Electric fan quote','Sample accessory quote','Rice cooker quote','Chair quote'],
      groups:['Cebu','Davao'],amounts:['1800.00','5200.00','950.00','0.00','2200.00','1450.00'],unit:'PHP',code:300,
    },
    'mechanical-engineering':{
      labels:['M8 bolt batch','Bearing batch','Spacer batch','Spare samples','Bracket batch','Washer batch'],
      groups:['Line A','Line B'],amounts:['24.00','8.00','14.00','0.00','12.00','20.00'],unit:'pieces',code:400,
    },
    'monthly-expenses':{
      labels:['Rent estimate','Electricity estimate','Transport estimate','No-cost service','Internet estimate','Supply estimate'],
      groups:['Operations','Admin'],amounts:['50000.00','8000.00','12000.00','0.00','6500.00','4500.00'],unit:'JPY',code:500,
    },
  };
  function exercise(id,scenarioId,version,mode){
    const scenario=S.list().find(item=>item.id===scenarioId&&item.version===version);
    if(id!==lessonId||!scenario||version!==1||!Object.hasOwn(samples,scenarioId)||!['guided','independent'].includes(mode))
      throw Error('Choose the exact import lesson, a version-1 context and guided or independent mode.');
    const sample=samples[scenarioId],independent=mode==='independent',delimiter=independent?';':',';
    const records=sample.labels.map((label,index)=>[
      String(sample.code+(independent?1000:0)+index+1).padStart(5,'0'),
      index===0?label+delimiter+' fictional sample':index===1?label+' "sample"':label+(independent?' — second register':''),
      sample.groups[(index+(independent?1:0))%2],
      sample.amounts[independent?(index+2)%sample.amounts.length:index],
    ]);
    const quote=value=>value.includes(delimiter)||/["\r\n]/.test(value)?'"'+value.replace(/"/g,'""')+'"':value;
    const source=[['Code','Description','Group','Amount'],...records].map(row=>row.map(quote).join(delimiter)).join('\r\n')+'\r\n';
    return {
      lesson:C.resolveLesson({id:lessonId,version:1}),scenario,
      dataset:{id:'f6a-'+lessonId+'-'+scenarioId+'-'+mode,version:1},mode,source,delimiter,headers:true,
      context:'Fictional '+scenario.title.toLowerCase()+' '+(independent?'independent':'guided')+' import register. Amount is in '+sample.unit+'. Keep codes and amounts as text. Use '+(independent?'semicolon':'comma')+' as the delimiter and the first row as headers.',
      expectedRows:6,expectedColumns:4,
    };
  }
  function canonical(ex){
    if(!ex||ex.lesson?.id!==lessonId||ex.lesson?.version!==1)
      throw Error('An exact version-1 import exercise is required.');
    const original=exercise(ex.lesson.id,ex.scenario?.id,ex.scenario?.version,ex.mode),dataset=ex.dataset;
    if(!dataset||Object.getPrototypeOf(dataset)!==Object.prototype||
        Object.keys(dataset).sort().join()!=='id,version'||Object.getOwnPropertySymbols(dataset).length||
        dataset.id!==original.dataset.id||dataset.version!==original.dataset.version)
      throw Error('The exact import dataset ID and version are required.');
    return original;
  }
  global.CommonplaceExcelImportFoundations=Object.freeze({
    list:()=>C.listLessons(runtime),exercise,
    preview:(text,settings)=>C.previewDelimitedData(runtime,text,settings),
    grade:(ex,preview,currentText,settings)=>C.gradeImport(rubric,canonical(ex),preview,currentText,settings),
    sourceFile:ex=>{
      const original=canonical(ex);
      return {filename:'Commonplace-Excel-'+original.scenario.id+'-v1-F6A-'+original.mode+'.csv',
        mime:'text/csv;charset=utf-8',bytes:new TextEncoder().encode(original.source)};
    },
  });
})(window);
