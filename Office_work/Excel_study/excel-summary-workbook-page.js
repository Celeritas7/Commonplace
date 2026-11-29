/* F5D-1 downloads use the selected context's exact guided material only. */
(function(){
  'use strict';
  const $=id=>document.getElementById('f5d1-'+id);
  const selector=document.getElementById('f5a-scenario');
  const library=window.CommonplaceExcelTutorials,scenarios=window.CommonplaceExcelScenarios.list();
  function selected(){
    const s=scenarios.find(s=>s.id===selector.value);
    if(!s)throw Error('Choose a supported professional example.');
    return s;
  }
  function refresh(){
    $('download-status').textContent='';
    try{
      const s=selected(),context=library.summaryWorkbookContext(s.id,s.version);
      $('workbook-context').textContent=context.title;
      $('workbook-units').textContent='SUMIF: '+context.units[0]+' · SUMIFS: '+context.units[1]+' · COUNTIF: '+context.units[2];
      $('download').disabled=$('solution').disabled=false;
    }catch(error){
      $('workbook-context').textContent='Example unavailable';
      $('workbook-units').textContent='';
      $('download').disabled=$('solution').disabled=true;
      $('download-status').textContent=error.message;
    }
  }
  function download(kind){
    try{
      const s=selected(),file=library.createSummaryWorkbook(s.id,s.version,kind);
      const url=URL.createObjectURL(new Blob([file.bytes],{type:file.mime}));
      const link=document.createElement('a');link.href=url;link.download=file.filename;document.body.append(link);
      try{link.click();}finally{link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
      $('download-status').textContent='Prepared '+file.filename+'. Open it from your browser downloads.';
    }catch(error){$('download-status').textContent='Workbook could not be prepared. '+error.message;}
  }
  selector.addEventListener('change',refresh);
  $('download').addEventListener('click',()=>download('practice'));
  $('solution').addEventListener('click',()=>download('solution'));
  refresh();
})();
