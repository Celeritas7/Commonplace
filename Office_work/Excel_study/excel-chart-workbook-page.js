/* F5D-3 downloads use the selected context's exact guided material only. */
(function(){
  'use strict';
  const $=id=>document.getElementById('f5d3-'+id);
  const selector=document.getElementById('f5c-scenario');
  const library=window.CommonplaceExcelChartWorkbooks,scenarios=window.CommonplaceExcelScenarios.list();
  function selected(){
    const s=scenarios.find(s=>s.id===selector.value);
    if(!s)throw Error('Choose a supported professional example.');
    return s;
  }
  function refresh(){
    $('download-status').textContent='';
    try{
      const s=selected(),context=library.context(s.id,s.version);
      $('workbook-context').textContent=context.title;
      $('workbook-units').textContent='Group chart: '+context.units[0]+' · Status chart: '+context.units[1]+' · Ready report: '+context.units[2];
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
      const s=selected(),file=library.createWorkbook(s.id,s.version,kind,Number($('version').value));
      const url=URL.createObjectURL(new Blob([file.bytes],{type:file.mime}));
      const link=document.createElement('a');link.href=url;link.download=file.filename;document.body.append(link);
      try{link.click();}finally{link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
      $('download-status').textContent='Prepared '+file.filename+'. Open it from your browser downloads.';
    }catch(error){$('download-status').textContent='Workbook could not be prepared. '+error.message;}
  }
  selector.addEventListener('change',refresh);
  $('version').addEventListener('change',refresh);
  $('download').addEventListener('click',()=>download('practice'));
  $('solution').addEventListener('click',()=>download('solution'));
  refresh();
})();
