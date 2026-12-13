/* F5D-2 downloads use the selected context's exact guided material only. */
(function(){
  'use strict';
  const $=id=>document.getElementById('f5d2-'+id);
  const selector=document.getElementById('f5b-scenario');
  const library=window.CommonplaceExcelTutorials,scenarios=window.CommonplaceExcelScenarios.list();
  function selected(){
    const s=scenarios.find(s=>s.id===selector.value);
    if(!s)throw Error('Choose a supported professional example.');
    return s;
  }
  function refresh(){
    $('download-status').textContent='';
    try{
      const s=selected(),context=library.pivotWorkbookContext(s.id,s.version);
      $('workbook-context').textContent=context.title;
      $('workbook-units').textContent='Group totals: '+context.units[0]+' · Status counts: '+context.units[1]+' · Ready totals: '+context.units[2];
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
      const s=selected(),file=library.createPivotWorkbook(s.id,s.version,kind);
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
