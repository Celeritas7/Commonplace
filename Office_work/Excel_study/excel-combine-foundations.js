/* F6C: two canonical fictional sources; personal source text stays in the page. */
(function(global){
  'use strict';
  const C=global.CommonplaceExcelCurriculum,S=global.CommonplaceExcelScenarios;
  if(!C||!S)throw Error('Load the Excel curriculum and scenarios before combination foundations.');
  const runtime=Object.freeze({id:'personal-data-combine',version:1});
  const importRuntime=Object.freeze({id:'personal-data-import',version:1});
  const rubric=Object.freeze({id:'data-combine-foundations',version:1});
  const leftColumns=['Code','Description','Units','Amount'];
  const samples={
    'general-office':{
      labels:['Notebook batch','Pen batch','Folder batch','Display samples','Envelope batch','Paper batch'],
      locations:['Front Office','Warehouse'],categories:['Stationery','Writing supplies','Filing'],
      amounts:['12.50','20.25','8.00','0.00','16.75','10.50'],unit:'items',code:100,
    },
    'jp-ph-trade':{
      labels:['Used office chairs','Used rice cookers','Used electric fans','Sample accessories','Used bookshelves','Used tables'],
      locations:['Manila','Cebu'],categories:['Seating','Kitchen goods','Electrical goods'],
      amounts:['1800.50','2400.25','1600.00','0.00','2500.75','900.50'],unit:'JPY',code:200,
    },
    'ph-customer-quote':{
      labels:['Bookshelf quote','Dining table quote','Electric fan quote','Sample accessory quote','Rice cooker quote','Chair quote'],
      locations:['Cebu','Davao'],categories:['Storage furniture','Dining furniture','Electrical goods'],
      amounts:['1800.50','5200.25','950.00','0.00','2200.75','1450.50'],unit:'PHP',code:300,
    },
    'mechanical-engineering':{
      labels:['M8 bolt batch','Bearing batch','Spacer batch','Spare samples','Bracket batch','Washer batch'],
      locations:['Line A','Line B'],categories:['Fasteners','Rotating parts','Spacing parts'],
      amounts:['24.50','8.25','14.00','0.00','12.75','20.50'],unit:'pieces',code:400,
    },
    'monthly-expenses':{
      labels:['Rent estimate','Electricity estimate','Transport estimate','No-cost service','Internet estimate','Supply estimate'],
      locations:['Operations','Admin'],categories:['Premises','Utilities','Transport'],
      amounts:['50000.50','8000.25','12000.00','0.00','6500.75','4500.50'],unit:'JPY',code:500,
    },
  };
  function record(value,keys){
    return !!value&&Object.getPrototypeOf(value)===Object.prototype&&Reflect.ownKeys(value).length===keys.length&&
      keys.every(key=>{const descriptor=Object.getOwnPropertyDescriptor(value,key);
        return descriptor&&descriptor.enumerable&&Object.hasOwn(descriptor,'value');});
  }
  function exercise(id,scenarioId,version,mode){
    const lesson=C.listLessons(runtime).find(item=>item.id===id&&item.version===1);
    const scenario=S.list().find(item=>item.id===scenarioId&&item.version===version);
    if(!lesson||!scenario||version!==1||!Object.hasOwn(samples,scenarioId)||!['guided','independent'].includes(mode))
      throw Error('Choose an exact combination lesson, a version-1 context and guided or independent mode.');
    const sample=samples[scenarioId],independent=mode==='independent',delimiter=independent?';':',';
    const code=offset=>String(sample.code+(independent?1000:0)+offset).padStart(5,'0');
    const label=index=>sample.labels[index]+(index===0?delimiter+' fictional sample':index===1?' "sample"':'')+
      (independent?' — second register':'');
    const amount=index=>sample.amounts[independent?(index+2)%sample.amounts.length:index];
    let leftRows,rightRows,rightColumns;
    if(lesson.goal.config.operation==='append'){
      leftRows=[[code(1),label(0),independent?'8':'4',amount(0)],
        [code(2),label(1),independent?'15':'12',''],[code(3),label(2),'0','0.00']];
      rightColumns=['Description','Code','Note','Units'];
      const repeated=[label(1)+' — additional batch',code(2),'New batch',independent?'6':'5'];
      rightRows=[repeated.slice(),repeated.slice(),[label(5),code(6),'','0']];
    }else{
      const keys=[1,2,3,4,1,5],labels=[0,1,2,3,0,4],units=independent?['8','15','5','0','2','6']:['4','12','2','0','7','3'];
      leftRows=keys.map((key,index)=>[code(key),label(labels[index])+(index===4?' — repeat record':''),units[index],
        index===2?'':index===3?'0.00':amount(index)]);
      rightColumns=['ReferenceCode','Category','Location'];
      const locations=independent?sample.locations.slice().reverse():sample.locations;
      rightRows=[[code(1),sample.categories[0],locations[0]],
        [code(2),sample.categories[1],locations[0]],[code(1),sample.categories[0],locations[1]],
        [code(3),sample.categories[2],locations[1]],[code(99),'Unlisted reference',locations[0]]];
    }
    function source(columns,rows,label){
      const quote=value=>value.includes(delimiter)||/["\r\n]/.test(value)?'"'+value.replace(/"/g,'""')+'"':value;
      return {source:[columns,...rows].map(row=>row.map(quote).join(delimiter)).join('\r\n')+'\r\n',delimiter,headers:true,label};
    }
    const append=lesson.goal.config.operation==='append';
    return {lesson,scenario,dataset:{id:'f6c-'+id+'-'+scenarioId+'-'+mode,version:1},mode,
      sources:{left:source(leftColumns,leftRows,append?'Left · first register':'Left · activity records'),
        right:source(rightColumns,rightRows,append?'Right · additional register':'Right · reference records')},
      context:'Fictional '+scenario.title.toLowerCase()+' '+(independent?'independent':'guided')+' combination example. Amount is in '+sample.unit+
        '. Import both sources with '+(independent?'semicolon':'comma')+' and the first row as headers. All source values, including identifying codes, remain Text.',
      expectedRows:append?6:lesson.goal.config.join==='left'?8:6,expectedColumns:append?5:6};
  }
  function canonical(ex){
    if(!ex||ex.lesson?.version!==1)throw Error('An exact version-1 combination exercise is required.');
    const original=exercise(ex.lesson.id,ex.scenario?.id,ex.scenario?.version,ex.mode);
    if(!record(ex.dataset,['id','version'])||ex.dataset.id!==original.dataset.id||ex.dataset.version!==original.dataset.version)
      throw Error('The exact combination dataset ID and version are required.');
    return original;
  }
  global.CommonplaceExcelCombineFoundations=Object.freeze({
    list:()=>C.listLessons(runtime),exercise,
    capture:(text,settings)=>{
      if(!record(settings,['delimiter','headers'])||settings.headers!==true)
        throw Error('Use explicit delimiter settings and the first row as headers for combination practice.');
      return C.previewDelimitedData(importRuntime,text,settings);
    },
    combine:(left,right,config)=>C.combineImportedData(runtime,left,right,config),
    grade:(ex,result,currentSources,config)=>C.gradeCombine(rubric,canonical(ex),result,currentSources,config),
    sourceFile:(ex,side)=>{
      if(!['left','right'].includes(side))throw Error('Choose the left or right fictional source to download.');
      const original=canonical(ex);
      return {filename:'Commonplace-Excel-'+original.scenario.id+'-v1-F6C-'+original.lesson.id+'-'+original.mode+'-'+side+'.csv',
        mime:'text/csv;charset=utf-8',bytes:new TextEncoder().encode(original.sources[side].source)};
    },
  });
})(window);
