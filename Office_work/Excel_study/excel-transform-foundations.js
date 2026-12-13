/* F6B: canonical fictional sources; personal source text is never stored here. */
(function(global){
  'use strict';
  const C=global.CommonplaceExcelCurriculum,S=global.CommonplaceExcelScenarios;
  if(!C||!S)throw Error('Load the Excel curriculum and scenarios before transformation foundations.');
  const runtime=Object.freeze({id:'personal-data-transforms',version:1});
  const importRuntime=Object.freeze({id:'personal-data-import',version:1});
  const rubric=Object.freeze({id:'data-transform-foundations',version:1});
  const columns=['Code','Description','Group','Units','Amount'];
  const samples={
    'general-office':{
      labels:['Notebook batch','Pen batch','Folder batch','Display samples','Envelope batch','Paper batch'],
      groups:['Front Office','Warehouse'],amounts:['12.50','20.25','8.00','0.00','16.75','10.50'],unit:'items',code:100,
    },
    'jp-ph-trade':{
      labels:['Used office chairs','Used rice cookers','Used electric fans','Sample accessories','Used bookshelves','Used tables'],
      groups:['Manila','Cebu'],amounts:['1800.50','2400.25','1600.00','0.00','2500.75','900.50'],unit:'JPY',code:200,
    },
    'ph-customer-quote':{
      labels:['Bookshelf quote','Dining table quote','Electric fan quote','Sample accessory quote','Rice cooker quote','Chair quote'],
      groups:['Cebu','Davao'],amounts:['1800.50','5200.25','950.00','0.00','2200.75','1450.50'],unit:'PHP',code:300,
    },
    'mechanical-engineering':{
      labels:['M8 bolt batch','Bearing batch','Spacer batch','Spare samples','Bracket batch','Washer batch'],
      groups:['Line A','Line B'],amounts:['24.50','8.25','14.00','0.00','12.75','20.50'],unit:'pieces',code:400,
    },
    'monthly-expenses':{
      labels:['Rent estimate','Electricity estimate','Transport estimate','No-cost service','Internet estimate','Supply estimate'],
      groups:['Operations','Admin'],amounts:['50000.50','8000.25','12000.00','0.00','6500.75','4500.50'],unit:'JPY',code:500,
    },
  };
  function exercise(id,scenarioId,version,mode){
    const lesson=C.listLessons(runtime).find(item=>item.id===id&&item.version===1);
    const scenario=S.list().find(item=>item.id===scenarioId&&item.version===version);
    if(!lesson||!scenario||version!==1||!Object.hasOwn(samples,scenarioId)||!['guided','independent'].includes(mode))
      throw Error('Choose an exact transformation lesson, a version-1 context and guided or independent mode.');
    const sample=samples[scenarioId],independent=mode==='independent',delimiter=independent?';':',';
    const units=independent?['8','15','','0','2','6']:['4','12','','0','7','3'];
    const records=sample.labels.map((label,index)=>[
      String(sample.code+(independent?1000:0)+index+1).padStart(5,'0'),
      '  '+(index===0?label+delimiter+' fictional sample':index===1?label+' "sample"':label)+(independent?' — second register':'')+'  ',
      ' '+sample.groups[(index+(independent?1:0))%2]+' ',units[index],
      index===2?'':index===3?'0.00':sample.amounts[independent?(index+2)%sample.amounts.length:index],
    ]);
    const sourceRows=[...records.slice(0,2),['','  ','  ','',''],...records.slice(2)];
    const quote=value=>value.includes(delimiter)||/["\r\n]/.test(value)?'"'+value.replace(/"/g,'""')+'"':value;
    const source=[columns,...sourceRows].map(row=>row.map(quote).join(delimiter)).join('\r\n')+'\r\n';
    return {lesson,scenario,dataset:{id:'f6b-'+id+'-'+scenarioId+'-'+mode,version:1},mode,source,delimiter,headers:true,
      context:'Fictional '+scenario.title.toLowerCase()+' '+(independent?'independent':'guided')+' transformation register. Amount is in '+sample.unit+'. Import with '+(independent?'semicolon':'comma')+' and the first row as headers. The source has six real records and one row containing only empty values or whitespace.',
      expectedRows:lesson.shaped?3:6,expectedColumns:lesson.shaped?3:5,targetGroup:records[0][2].trim()};
  }
  function canonical(ex){
    if(!ex||ex.lesson?.version!==1)throw Error('An exact version-1 transformation exercise is required.');
    const original=exercise(ex.lesson.id,ex.scenario?.id,ex.scenario?.version,ex.mode),dataset=ex.dataset;
    if(!dataset||Object.getPrototypeOf(dataset)!==Object.prototype||
        Reflect.ownKeys(dataset).length!==2||!['id','version'].every(key=>{
          const descriptor=Object.getOwnPropertyDescriptor(dataset,key);
          return descriptor&&descriptor.enumerable&&Object.hasOwn(descriptor,'value');
        })||dataset.id!==original.dataset.id||dataset.version!==original.dataset.version)
      throw Error('The exact transformation dataset ID and version are required.');
    return original;
  }
  global.CommonplaceExcelTransformFoundations=Object.freeze({
    list:()=>C.listLessons(runtime),exercise,
    capture:(text,settings)=>{
      if(settings?.headers!==true)throw Error('Use the first row as headers for transformation practice.');
      return C.previewDelimitedData(importRuntime,text,settings);
    },
    transform:(source,config)=>C.transformImportedData(runtime,source,config),
    grade:(ex,result,currentText,settings,config)=>C.gradeTransform(rubric,canonical(ex),result,currentText,settings,config),
    sourceFile:ex=>{
      const original=canonical(ex);
      return {filename:'Commonplace-Excel-'+original.scenario.id+'-v1-F6B-'+original.lesson.id+'-'+original.mode+'.csv',
        mime:'text/csv;charset=utf-8',bytes:new TextEncoder().encode(original.source)};
    },
  });
})(window);
