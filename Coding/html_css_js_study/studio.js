
(()=>{
 'use strict';
 const root=document.getElementById('web-book');
 const $=s=>root.querySelector(s),all=s=>root.querySelectorAll(s);
 const {names,fileNames,chapters,initialProject}=window.WebStudioLessons;
 const escape=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
 const loaded=window.WebStudioStore.load(),saved=loaded.data||{};
 const project={...initialProject,...saved.project};
 const state=Object.fromEntries(Object.entries(chapters).map(([key])=>{
  const old=(saved.lessons||{})[chapters[key].id]||{};
  return [key,{part:0,file:chapters[key].file,note:'',answers:Array(5).fill(null),question:0,submitted:false,practised:false,read:false,prediction:null,...old,file:chapters[key].file,source:project,bookmarks:new Set(old.bookmarks||[]),visited:new Set([old.part||0]),flags:Array.isArray(old.flags)?old.flags.map(f=>({part:f.part,text:f.text,at:f.at})):[],seen:new Set(old.seen||[]),drills:old.drills&&typeof old.drills==='object'?JSON.parse(JSON.stringify(old.drills)):{}}];
 }));
 let practice=null,practiceKeys=null,projectUI=null,importLocked=false,cloud=null,saveError=loaded.error;
 const projectManager=window.WebStudioProjects?.create(saved,initialProject);
 if(projectManager)Object.assign(project,projectManager.active().files);
 // The open lesson. `language` keeps the language it teaches, so a copy of the app from before there were several
 // lessons per language still opens; `lesson` names the lesson itself.
 let lesson=chapters[saved.lesson]&&chapters[saved.lesson].file===saved.language?saved.lesson:saved.language||'html';
 // The tab a lesson is listed under: its language, or its `track` (server: command line, Git, Node and so on).
 const tabOf=key=>chapters[key].track||chapters[key].file;
 const lastIn={html:'html',css:'css',js:'js',[tabOf(lesson)]:lesson};
 const order=((window.WEB_STUDIO_BOOK||{}).parts||[]).flatMap(p=>p.chapters.map(c=>c.lesson)).filter(key=>chapters[key]);
 const nextLesson=()=>order[order.indexOf(lesson)+1];
 const lessonName=key=>chapters[key].id===key?chapters[key].name+' · '+chapters[key].short:chapters[key].name;
 const bookView=()=>({root,chapters,names,lesson,order,coding:lastView==='practice',state:key=>state[key],sets:key=>chapters[key].id===key?null:window.WebStudioSets?.progress(key),exercise:key=>practice?.lastStatus(chapters[key].id)});
 // A visit starts on Home. Within a visit, reloading stays on the same screen: that is kept for this tab only, and
 // the study record keeps the last screen other than Home, so a copy of the app without Home still understands it.
 const HOME='web-studio-at-home';
 const visit={get(){try{return sessionStorage.getItem(HOME);}catch(_){return null;}},set(home){try{sessionStorage.setItem(HOME,home?'1':'0');}catch(_){}},
  // Leaving for another folder ends the visit, but the browser's Back button returns to the screen that was open.
  leave(){try{if(view!=='home')sessionStorage.setItem(HOME,'left');}catch(_){}},
  startsHome(){const at=this.get();return at==='left'?performance.getEntriesByType?.('navigation')[0]?.type!=='back_forward':at!=='0';}};
 let lastView=saved.view||'book';
 let view='book',textSize=saved.textSize||18,readerPrefs={theme:saved.theme||'auto',readerMode:!!saved.readerMode},practiceOrigin=0,returnScroll=0,hasPreview=false,returnButton=null;
 const legacy=document.getElementById('legacy-course');
 const backToStudio=document.getElementById('return-studio');
 const topBack=document.getElementById('web-return-book');
 const siteNav=document.getElementById('web-site-nav');
 function focusContent(element){
  if(!element)return;
  element.tabIndex=-1;
  element.focus({preventScroll:true});
  element.scrollIntoView({block:'start',behavior:'instant'});
 }
 function focusView(){if(view==='home'){const h=$('#wb-home-title');h.tabIndex=-1;h.focus({preventScroll:true});window.scrollTo({top:0,behavior:'instant'});return;}if(view==='book'){armed=false;pin=null;}focusContent(view==='book'?$('#wb-title'):root.querySelector('[data-screen="'+view+'"] h2'));}
 function compactLayout(){return root.getBoundingClientRect().width<900;}
 // The whole lesson is one page. `here` is the part on screen; the lesson record's `part` is the saved place.
 // The saved place follows the reader, but only from the place itself (opening a lesson at the top must not
 // forget where they left off), only after a moment on a part (scrolling past is not reading), and not while
 // they are above or below the lesson, at the tabs or the sources.
 let here=0,armed=false,pin=null,trackFrame=0,placeTimer=0;
 const partHead=p=>p===8?$('#wb-finish-title'):$('#wb-part-title-'+p);
 const partBody=p=>$('[data-read-part="'+p+'"] .wb-part-body');
 function focusPart(){const p=current().part;here=p;armed=true;paintPlace();focusContent(partHead(p));pin=window.scrollY;window.WebStudioReader?.landed();}
 function trackPlace(){
  trackFrame=0;const s=current();
  if(view!=='book'||root.hidden||!$('#wb-offline').hidden)return;
  if(pin!==null){   // a jump to a part keeps that part until the reader moves on, even where the page is too short to put it on top
   if(Math.abs(window.scrollY-pin)<40)return;
   pin=null;
  }
  const line=window.innerHeight*.35;let p=0;
  for(let i=1;i<9;i++)if(partHead(i).getBoundingClientRect().top<=line)p=i;
  const inside=partHead(0).getBoundingClientRect().top<=line&&$('#wb-finish').getBoundingClientRect().bottom>line;
  if(p===s.part&&inside)armed=true;
  if(p!==here||!inside){clearTimeout(placeTimer);placeTimer=0;}
  if(p!==here){here=p;paintPlace();}
  if(armed&&inside&&p!==s.part&&!placeTimer){
   const key=lesson;
   placeTimer=setTimeout(()=>{placeTimer=0;if(!armed||view!=='book'||lesson!==key||here!==p)return;s.part=p;s.visited.add(p);paintPlace();persist();},1000);
  }
 }
 const trackSoon=()=>{if(!trackFrame)trackFrame=requestAnimationFrame(trackPlace);};
 window.addEventListener('scroll',trackSoon,{passive:true});
 function showContents(){const box=$('#wb-contents'),r=box.getBoundingClientRect();armed=false;box.open=true;if(r.top<0||r.top>window.innerHeight-200)box.scrollIntoView({block:'start',behavior:'auto'});box.querySelector('summary').focus({preventScroll:true});}
 function offline(show){$('#wb-offline').hidden=!show;$('#wb-offline-toggle').setAttribute('aria-expanded',String(show));}
 function returnFromOffline(){offline(false);if(view==='book')focusPart();else focusView();}
 const untouched=s=>!s.part&&!s.note&&!s.bookmarks.size&&!s.flags.length&&!s.seen.size&&!s.submitted&&!s.practised&&!s.read&&s.prediction===null&&s.answers.every(a=>a===null)&&!Object.keys(s.drills).length;
 function snapshot(){
  const lessons={...(saved.lessons||{})};
  for(const [key,s]of Object.entries(state)){const id=chapters[key].id;if(id===key&&!lessons[id]&&untouched(s))continue;lessons[chapters[key].id]={...(lessons[chapters[key].id]||{}),part:s.part,note:s.note,bookmarks:[...s.bookmarks],answers:s.answers.slice(),question:s.question,submitted:s.submitted,practised:s.practised,read:s.read,prediction:s.prediction,flags:s.flags.map(f=>({...f})),seen:[...s.seen].sort((a,b)=>a-b),drills:JSON.parse(JSON.stringify(s.drills))};}
  return {...saved,version:1,language:chapters[lesson].file,lesson,view:view==='home'?lastView:view,textSize,theme:readerPrefs.theme,readerMode:readerPrefs.readerMode,project:{...project},lessons,...(practice?{exercises:practice.snapshot()}:{} ),...(projectManager?{projects:projectManager.snapshot(project)}:{})};
 }
 function saveStatus(error){saveError=error;const el=$('#wb-save-status');el.textContent=error||'Saved on this device';el.dataset.error=String(!!error);el.setAttribute('role',error?'alert':'status');}
 function persist(){if(importLocked)return false;try{const result=window.WebStudioStore.save(snapshot());saveStatus(result.ok?null:result.error);if(result.ok){window.dispatchEvent(new Event('web-studio-saved'));window.WebStudioReview?.render();if(view==='home')paintHome();}return result.ok;}catch(error){saveStatus(error.message||'Saving failed. Export your study backup before closing.');return false;}}
 function exportStudy(){
  const backup=window.WebStudioStore.exportData();backup.currentDraft=snapshot();backup.currentLegacyDraft=window.WebStudioLegacy?.snapshot?.()||null;
  const url=URL.createObjectURL(new Blob([JSON.stringify(backup,null,2)],{type:'application/json'}));
  const link=document.createElement('a');link.href=url;link.download='commonplace-web-studio-'+new Date().toISOString().slice(0,10)+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 const current=()=>state[lesson];
 function setText(id,value){const el=$(id);if(el)el.textContent=value;}
 function updateReadingState(){const s=current();setText('#wb-side-state',s.read?'✓ Lesson marked read':'Lesson not marked read');setText('#wb-read-state',s.read?'Marked read':'');setText('#wb-bookmark-label',s.bookmarks.has(here)?'Bookmarked':'Bookmark');$('#wb-bookmark').setAttribute('aria-pressed',String(s.bookmarks.has(here)));setText('#wb-mark-read',s.read?'✓ Marked read':'Mark lesson read');$('#wb-mark-read').setAttribute('aria-pressed',String(s.read));setText('#wb-mark-note',s.read?'Lesson marked read. Check the save status above.':'You may mark it read before passing the check.');setText('#wb-practice-state',s.practised?'✓ You marked the practice as tested.':'Make a change and inspect the browser result.');$('#wb-practice-confirm').checked=s.practised;}
 function renderSources(c){
  const detail=$('#wb-source-detail');if(!detail)return;
  detail.innerHTML='<p>'+escape(c.sourceNote||'Original Commonplace sample lesson; full course content is not loaded.')+'</p>'+(c.sources||[]).map(source=>'<p><a href="'+escape(source.url)+'" target="_blank" rel="noopener noreferrer">'+escape(source.label)+'</a></p>').join('')+'<p>Reference links open online. The explanations and practice on this page are included in the app.</p>';
 }
 // The lessons under the open tab, in book order. Hidden while a tab has only one written lesson.
 function renderLessonList(){
  const box=$('#wb-lesson-list'),keys=order.filter(key=>tabOf(key)===tabOf(lesson));
  if(!box)return;box.hidden=keys.length<2;
  box.innerHTML=box.hidden?'':keys.map(key=>'<button type="button" class="cursor-interaction" data-lesson="'+key+'" aria-pressed="'+(key===lesson)+'">'+(state[key].read?'<span aria-hidden="true">✓ </span>':'')+escape(chapters[key].short)+(state[key].read?'<span class="wb-sr">, read</span>':'')+'</button>').join('');
  const on=box.querySelector('[aria-pressed=true]');if(on)box.scrollLeft=on.offsetLeft-box.offsetLeft-12;   // one swipeable row on a phone
 }
 // The marks that follow the reader: contents, progress in the top bar, Home and Bookmark.
 function paintHome(){window.WebStudioHome?.render(bookView());}
 function paintPlace(){
  const s=current();
  setText('#wb-contents-current',here===8?'Final check':(here+1)+' / 8 · '+names[here]);
  paintHome();
  all('[data-part]').forEach(b=>{const p=Number(b.dataset.part);if(p===here)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');b.classList.toggle('wb-visited',s.visited.has(p));});
  const text=document.getElementById('wb-place-text');if(text){text.textContent=here===8?'Check':(here+1)+' / 8';document.getElementById('wb-place').setAttribute('aria-label',(here===8?'Final check':'Part '+(here+1)+' of 8, '+names[here])+'. Show the contents');}
  $('#wb-bookmark').setAttribute('aria-pressed',String(s.bookmarks.has(here)));setText('#wb-bookmark-label',s.bookmarks.has(here)?'Bookmarked':'Bookmark');
 }
 // All eight parts at once, as numbered sections; the final check follows them on the same page.
 function renderReading(){
  const s=current(),c=chapters[lesson];renderSources(c);root.dataset.language=tabOf(lesson);root.dataset.lesson=lesson;renderLessonList();
  setText('#wb-chapter-label',c.label);setText('#wb-title',c.title);setText('#wb-objective',c.objective);
  all('[data-language]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.language===tabOf(lesson))));
  const predict='<div class="wb-predict-options" aria-label="Your prediction">'+c.prediction.options.map((o,i)=>'<button class="cursor-interaction" data-prediction="'+i+'" aria-pressed="'+(s.prediction===i)+'">'+escape(o)+'</button>').join('')+'</div><p class="wb-feedback" id="wb-prediction-feedback" aria-live="polite"></p>';
  $('#wb-prose').innerHTML=c.parts.map((html,p)=>'<section class="wb-part" data-read-part="'+p+'" aria-labelledby="wb-part-title-'+p+'"><div class="wb-part-head"><span class="wb-part-num" aria-hidden="true">'+(p+1)+'</span><h2 id="wb-part-title-'+p+'">'+escape(names[p])+'</h2></div><div class="wb-part-body">'+html+(p===4?predict:'')+'</div></section>').join('');
  if(s.prediction!==null)renderPrediction();
  renderQuiz();setText('#wb-next-chapter',nextLesson()?'Next: '+chapters[nextLesson()].short+' →':'Chapter library →');updateReadingState();paintPlace();
  window.WebStudioDrills?.render();window.WebStudioRun?.render({lesson,part:2,prose:partBody(2),starter:c.starter});window.WebStudioReader?.render();window.WebStudioReview?.render();
 }
 function setView(next){
  offline(false);
  if(projectUI?.recoveryPending())next='projects';
  if(next==='book'&&view!=='book'){armed=false;pin=null;}
  if(next!=='projects')projectUI?.leave();
  if(next!=='practice')practice?.cancel();if(next!=='book')window.WebStudioRun?.stop();if(next!=='mistakes')window.WebStudioReview?.leave();if(next!=='sets')window.WebStudioSets?.leave();if(next!=='pages')window.WebStudioPages?.leave();
  if(next==='course'){showCourse(true);return;}
  view=next;if(next!=='home')lastView=next;visit.set(next==='home');legacy.hidden=true;backToStudio.hidden=true;if(topBack)topBack.hidden=true;root.hidden=false;$('#wb-contents').hidden=next!=='book';root.dataset.view=next;
  document.body.dataset.webView='book';document.getElementById('legacy-export').hidden=true;
  all('[data-screen]').forEach(e=>e.hidden=e.dataset.screen!==next);all('.wb-app-tabs [data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===next||(next==='library'&&b.dataset.view==='book')||(next==='mistakes'&&b.dataset.view==='notes')||(['sets','pages'].includes(next)&&b.dataset.view==='practice'))));
  if(next==='home')paintHome();if(next==='notes'){renderNotes();window.WebStudioReview?.renderCard();}if(next==='library')renderLibrary();if(next==='mistakes'){window.WebStudioReview?.renderBank();practice?.renderBank();window.WebStudioSets?.renderBank();}if(next==='sets')window.WebStudioSets?.home();if(next==='pages')window.WebStudioPages?.home();if(next==='projects')projectUI?.refresh();
 }
 function showCourse(manual=false){offline(false);if(projectUI?.recoveryPending()){setView('projects');return;}projectUI?.leave();window.WebStudioSets?.leave();window.WebStudioPages?.leave();view='course';lastView='course';visit.set(false);stopPreview();root.hidden=true;legacy.hidden=false;backToStudio.hidden=false;if(topBack)topBack.hidden=false;document.body.dataset.webView='course';document.getElementById('legacy-export').hidden=false;window.WebStudioLegacy?.activate?.();const id=location.hash.slice(1);if(!manual&&/^[lxq]\d+$/.test(id))window.WebStudioLegacy?.reveal(id);if(manual){window.scrollTo({top:0,behavior:'auto'});topBack?.focus({preventScroll:true});}window.dispatchEvent(new Event('resize'));}
 function setPart(part){current().part=Math.max(0,Math.min(8,part));current().visited.add(current().part);setView('book');if(root.getBoundingClientRect().width<870)$('#wb-contents').open=false;focusPart();}
 function selectLesson(key,toPlace=false){if(projectUI?.recoveryPending()||!chapters[key])return;stopPreview();lesson=key;lastIn[tabOf(key)]=key;armed=false;pin=null;here=0;renderReading();setView('book');if(toPlace&&current().part>0)focusPart();else focusView();}
 function renderPrediction(){const s=current(),p=chapters[lesson].prediction;if(s.prediction===null)return;setText('#wb-prediction-feedback',s.prediction===p.answer?p.correct:p.wrong);all('[data-prediction]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.prediction)===s.prediction)));}
 function renderQuiz(){const s=current(),c=chapters[lesson];$('#wb-quiz-question').hidden=s.submitted;$('#wb-quiz-result').hidden=!s.submitted;const score=s.answers.reduce((n,a,i)=>n+(a===c.quiz[i].correct?1:0),0);setText('#wb-check-state',s.submitted?(score>=4?'✓ Check passed · '+score+' / 5':'Keep practising · '+score+' / 5 · aim for 4 / 5'):'Aim for 4 / 5. You can retry after reviewing.');if(s.submitted){setText('#wb-quiz-score',score+' / 5');setText('#wb-quiz-summary',score>=4?'Check passed. Review any missed answer, then finish your practice.':'Review the explanations and try again. Your lesson reading mark is independent.');$('#wb-answer-review').innerHTML=c.quiz.map((q,i)=>'<div class="wb-answer-review"><strong>'+((s.answers[i]===q.correct)?'✓ ':'↺ ')+escape(q.q)+'</strong><p>Answer: '+escape(q.a[q.correct])+'. '+escape(q.why)+'</p></div>').join('');return;}const q=c.quiz[s.question];setText('#wb-quiz-count','Question '+(s.question+1)+' of 5');setText('#wb-quiz-title',q.q);$('#wb-quiz-options').innerHTML=q.a.map((a,i)=>'<label class="wb-quiz-option cursor-interaction"><input type="radio" name="wb-answer" value="'+i+'"'+(s.answers[s.question]===i?' checked':'')+'><span>'+escape(a)+'</span></label>').join('');$('#wb-quiz-dots').innerHTML=s.answers.map(a=>'<span class="wb-question-dot'+(a!==null?' answered':'')+'" aria-hidden="true"></span>').join('');$('#wb-quiz-dots').setAttribute('aria-label',s.answers.filter(a=>a!==null).length+' of 5 questions answered');$('#wb-quiz-prev').disabled=s.question===0;setText('#wb-quiz-next',s.question===4?'Check answers':'Next question →');setText('#wb-quiz-feedback','');}
 function quizNext(){const s=current();if(s.answers[s.question]===null){setText('#wb-quiz-feedback','Choose an answer before continuing.');return;}if(s.question<4)s.question++;else{const missing=s.answers.indexOf(null);if(missing!==-1)s.question=missing;else s.submitted=true;}renderQuiz();}
 function renderNotes(){const c=chapters[lesson];setText('#wb-note-context',c.name+' · '+c.title);$('#wb-note-editor').value=current().note;const saved=[];for(const [key,s]of Object.entries(state))for(const p of [...s.bookmarks].sort((a,b)=>a-b))saved.push('<button class="cursor-interaction" data-bookmark-language="'+key+'" data-bookmark-part="'+p+'"><span>'+escape(lessonName(key)+' · '+names[p])+'</span><span aria-hidden="true">→</span></button>');$('#wb-bookmarks-list').innerHTML=saved.length?saved.join(''):'<p class="wb-small" style="margin-top:12px">Bookmark a reading part to return directly to it.</p>';}
 function renderLibrary(){
  window.WebStudioShelf?.render(bookView());
 }
 function renderEditor(){const s=current();$('#wb-editor').value=project[s.file];for(const file of Object.keys(fileNames))$('#wb-editor-'+file).value=project[file];setText('#wb-editor-label','Edit '+fileNames[s.file]);all('[data-file]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.file===s.file)));setText('#wb-editor-state',(projectManager?projectManager.active().name:'One shared project')+' · '+fileNames[s.file]);setText('#wb-project-current',projectManager?projectManager.active().name:'Study project');practiceKeys?.refresh();}
 // Lessons with their own page swap their files into the open project, and the code that was there is kept
 // (saved.work) for the next time its lesson is practised. Code that belongs to no lesson is never replaced here.
 function openLessonFiles(){
  const c=chapters[lesson],owner=Object.values(chapters).find(x=>project.html.includes(x.marker));
  if(owner?.work===c.work)return null;
  if(!owner)return c.id===lesson?{own:true}:null;
  const code={html:project.html,css:project.css,js:project.js},plain=owner.id===owner.work?owner.starter:initialProject,edited=['html','css','js'].some(f=>code[f]!==plain[f]);
  const base=(projectManager?projectManager.active().id:'study-project')+':',work=saved.work||{};
  saved.work={...work,[base+owner.work]:{at:new Date().toISOString(),files:code}};
  Object.assign(project,work[base+c.work]?.files||c.id===lesson&&c.starter||initialProject);stopPreview();practice?.projectChanged();
  return edited?{kept:owner.work==='card'?'the study card':chapters[owner.id].short}:null;
 }
 function starterNote(swap){
  const box=$('#wb-starter-note');if(!box)return;box.hidden=!swap;if(!swap)return;
  $('#wb-starter-text').textContent=swap.own?'This lesson has its own page, and your project holds other code.':'This lesson’s page is open. Your code from '+swap.kept+' is kept and comes back with its lesson.';
  $('#wb-starter-load').hidden=!swap.own;
 }
 function openPractice(kind,restoring=false,origin=current().part){const fromOffline=!$('#wb-offline').hidden;practiceOrigin=restoring?current().part:origin;returnScroll=fromOffline||restoring?null:window.scrollY;returnButton=fromOffline?null:document.activeElement;const c=chapters[lesson],challenge=kind==='challenge'||practiceOrigin===6;setText('#wb-return-label','Return to '+names[practiceOrigin]);setText('#wb-practice-title',c.id===lesson?c.sampleTitle:'My first webpage');setText('#wb-task-title',challenge?c.challengeTitle:c.taskTitle);setText('#wb-task-detail',challenge?c.challengeText:c.taskText);current().file=c.edit||c.file;setWidths(c);const swap=openLessonFiles();if(practice){const ex=window.WebStudioExercises.byLesson(c.id);setText('#wb-task-title',ex.title);setText('#wb-task-detail',ex.goal);practice.selectLesson();}renderEditor();$('#wb-practice-confirm').checked=current().practised;setView('practice');setPane('code');const term=c.focus||{html:'<h1>',css:'padding',js:'count += '}[c.file];starterNote(swap);const index=$('#wb-editor').value.indexOf(term);if(index>=0)$('#wb-editor').setSelectionRange(index,index+term.length);if(!restoring){if(compactLayout())focusContent($('#wb-practice-title'));else $('#wb-editor').focus({preventScroll:true});}}
 // Lessons about screen size show the result as a phone or a laptop would.
 function setWidths(c){const box=$('#wb-preview-widths');if(!box)return;box.hidden=!c.widths;chooseWidth(c.widths?360:0);}
 function chooseWidth(width){all('[data-preview-width]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.previewWidth)===width)));preview.setWidth?.(width);}
 function returnToBook(){current().part=practiceOrigin;here=practiceOrigin;setView('book');updateReadingState();paintPlace();if(returnScroll===null){focusPart();return;}window.scrollTo({top:returnScroll,behavior:'auto'});if(returnButton?.isConnected)returnButton.focus({preventScroll:true});else{const head=partHead(practiceOrigin);head.tabIndex=-1;head.focus({preventScroll:true});}}
 function setPane(pane){$('#wb-work-grid').dataset.pane=pane;all('button[data-pane]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.pane===pane)));}
 function runStatus(text,error=false){setText('#wb-run-status',text);$('#wb-run-status').dataset.error=String(error);}
 const preview=window.WebStudioPreview.create({container:$('#wb-preview-host'),onStatus:runStatus,onLog(message){const output=$('#wb-console');output.textContent=(output.textContent+'\n'+message).trim().slice(-6000);}});
 practice=window.WebStudioPractice?.mount({root,records:saved.exercises,preview,getLesson:()=>chapters[lesson].id,getProject:()=>({...project}),save:persist,
  replaceProject(files){Object.assign(project,files);renderEditor();stopPreview();},
  showPreview(){$('#wb-console').textContent='';$('#wb-preview-empty').hidden=true;hasPreview=true;setPane('result');},
  finishCheck(){$('#wb-preview-empty').hidden=false;hasPreview=false;setPane('code');},
  openExercise(id){selectLesson(window.WebStudioLessons.keyFor(id));openPractice('challenge');persist();},onResult:updateReadingState
 });
 projectUI=window.WebStudioProjectUI?.mount({root,manager:projectManager,store:window.WebStudioStore,
  getProject:()=>({...project}),getSnapshot:snapshot,getLegacySnapshot:()=>window.WebStudioLegacy?.snapshot?.()||null,save:persist,exportStudy,
  replaceProject(files){stopPreview();for(const key of Object.keys(project))delete project[key];Object.assign(project,files);renderEditor();practice?.projectChanged();},
  openPractice(){openPractice('try');persist();},setImportLock(value){importLocked=value;window.WebStudioCloudLocked=value;},reload(){location.reload();}
 });
 function stopPreview(){practice?.cancel();preview.stop();hasPreview=false;$('#wb-preview-empty').hidden=false;setPane('code');}
 function runPreview(){practice?.cancel();persist();$('#wb-console').textContent='';$('#wb-preview-empty').hidden=true;hasPreview=true;preview.run({...project});setPane('result');}
 root.addEventListener('click',e=>{const menu=$('.wb-more-menu');if(menu?.open&&!e.target.closest('.wb-more-menu'))menu.open=false;const b=e.target.closest('button');if(!b||!root.contains(b)||b.disabled)return;if(b.closest('.wb-more-menu'))b.closest('.wb-more-menu').open=false;if(b.dataset.language){const tab=b.dataset.language;selectLesson(lastIn[tab]||order.find(key=>tabOf(key)===tab));return;}if(b.dataset.homePart){window.WebStudioShelf.openPart(b.dataset.homePart);setView('library');focusContent($('[data-shelf-part="'+b.dataset.homePart+'"] summary'));return;}if(b.dataset.lesson){selectLesson(b.dataset.lesson,!!b.closest('[data-screen=library]'));return;}if(b.dataset.part!==undefined){setPart(Number(b.dataset.part));return;}if(b.dataset.view){if(b.dataset.view==='practice')openPractice('try');else if(b.dataset.view==='book'&&view==='practice')returnToBook();else {const back=b.dataset.view==='book'&&(view!=='book'||!$('#wb-offline').hidden)&&current().part>0;setView(b.dataset.view);if(back)focusPart();else if(b.dataset.view!=='course')focusView();}return;}if(b.dataset.openPractice){const from=b.closest('[data-read-part]');openPractice(b.dataset.openPractice,false,from?Number(from.dataset.readPart):8);return;}if(b.dataset.prediction!==undefined){current().prediction=Number(b.dataset.prediction);renderPrediction();return;}if(b.dataset.file){current().file=b.dataset.file;renderEditor();return;}if(b.dataset.pane){setPane(b.dataset.pane);return;}if(b.dataset.bookmarkLanguage){selectLesson(b.dataset.bookmarkLanguage);setPart(Number(b.dataset.bookmarkPart));}});
 if($('#wb-resume-action'))$('#wb-resume-action').onclick=()=>{const key=window.WebStudioHome?.target(bookView());if(key===null){setView('library');focusView();}else if(key&&key!==lesson)selectLesson(key,true);else{setView('book');focusPart();}};
 document.getElementById('wb-place')?.addEventListener('click',showContents);
 $('#wb-sources').addEventListener('click',()=>{armed=false;});
 $('#wb-bookmark').onclick=()=>{const s=current();if(s.bookmarks.has(here))s.bookmarks.delete(here);else s.bookmarks.add(here);updateReadingState();};
 function resizeText(delta){textSize=Math.min(22,Math.max(16,textSize+delta));root.style.setProperty('--wb-reader',textSize+'px');$('#wb-font-smaller').disabled=textSize===16;$('#wb-font-larger').disabled=textSize===22;}
 $('#wb-font-smaller').onclick=()=>resizeText(-2);$('#wb-font-larger').onclick=()=>resizeText(2);
 $('#wb-quiz-options').onchange=e=>{if(e.target.name==='wb-answer'){current().answers[current().question]=Number(e.target.value);setText('#wb-quiz-feedback','Answer selected.');}};
 $('#wb-quiz-next').onclick=quizNext;$('#wb-quiz-prev').onclick=()=>{current().question=Math.max(0,current().question-1);renderQuiz();};$('#wb-quiz-retry').onclick=()=>{current().answers=Array(5).fill(null);current().question=0;current().submitted=false;renderQuiz();};
 $('#wb-mark-read').onclick=()=>{current().read=!current().read;updateReadingState();};const goNextLesson=()=>{if(nextLesson())selectLesson(nextLesson());else setView('library');};$('#wb-next-chapter').onclick=()=>{if(window.WebStudioDrills?.gate(goNextLesson))return;goNextLesson();};
 $('#wb-editor').oninput=e=>{current().source[current().file]=e.target.value;$('#wb-editor-'+current().file).value=e.target.value;setText('#wb-editor-state','Edited in this session');practice?.projectChanged();if(hasPreview)runStatus('Code changed. Run preview to see the latest edit.');};
 $('#wb-run').onclick=runPreview;$('#wb-reset').onclick=()=>{if(!confirm('Restore all three starter files? Your notes, bookmarks and reading progress will stay.'))return;Object.assign(project,chapters[lesson].id===lesson?chapters[lesson].starter:initialProject);renderEditor();stopPreview();practice?.projectChanged();starterNote(null);};
 if($('#wb-starter-load'))$('#wb-starter-load').onclick=()=>{if(!confirm('Replace the code in this project with this lesson’s starter page? To keep the current code, cancel and make a new project in Projects & backup first.'))return;Object.assign(project,chapters[lesson].starter);renderEditor();stopPreview();practice?.projectChanged();starterNote(null);};$('#wb-return').onclick=returnToBook;$('#wb-return-bottom').onclick=returnToBook;
 $('#wb-practice-confirm').onchange=e=>{current().practised=e.target.checked;updateReadingState();};
 $('#wb-note-editor').oninput=e=>{current().note=e.target.value;setText('#wb-note-state','Note updated. Check the save status above.');};
 all('[data-preview-width]').forEach(b=>{b.onclick=()=>chooseWidth(Number(b.dataset.previewWidth));});
 $('#wb-offline-toggle').onclick=()=>{if($('#wb-offline').hidden){offline(true);focusContent($('#wb-offline-title'));}else returnFromOffline();};
 $('#wb-offline-close').onclick=returnFromOffline;if($('#wb-offline-study'))$('#wb-offline-study').onclick=returnFromOffline;
 if(root.getBoundingClientRect().width<870)$('#wb-contents').open=false;
 $('#wb-stop').onclick=stopPreview;
 $('#wb-export').onclick=exportStudy;document.getElementById('legacy-export').onclick=exportStudy;
 $('#wb-show-course').onclick=()=>showCourse(true);
 $('#wb-split').onclick=()=>{renderEditor();const split=$('#wb-work-grid').dataset.layout!=='split';$('#wb-work-grid').dataset.layout=split?'split':'tabs';$('#wb-split').setAttribute('aria-pressed',String(split));};
 for(const file of Object.keys(fileNames))$('#wb-editor-'+file).oninput=e=>{project[file]=e.target.value;if(current().file===file)$('#wb-editor').value=e.target.value;practice?.projectChanged();if(hasPreview)runStatus('Code changed. Run preview to see the latest edit.');};
 backToStudio.onclick=()=>{setView('book');persist();focusView();};
 if(topBack)topBack.onclick=backToStudio.onclick;
 // Parent links work under /Commonplace/ and on a root-hosted copy. Save first
 // so leaving via a folder link has the same persistence as editing in place.
 siteNav?.addEventListener('click',event=>{
  if(!event.target.closest('a'))return;
  if(projectUI?.isApplying()){event.preventDefault();return;}projectUI?.leave();
  const savedNow=persist();
  const legacyError=document.getElementById('legacy-save-status').textContent.trim();
  if((!savedNow||legacyError)&&!confirm('Some study changes could not be saved. Leave anyway? Choose Cancel to stay and export a study backup.')){event.preventDefault();return;}
  visit.leave();
 });
 for(const eventName of ['click','input','change'])root.addEventListener(eventName,event=>{if(!event.target.closest('.wb-sync-details,.wb-offline,#wb-offline-toggle'))persist();});
 window.addEventListener('pagehide',()=>{persist();preview.stop();});
 window.addEventListener('hashchange',()=>{if(/^#(?:[lxq]\d+|cpx-resume)/.test(location.hash))showCourse();});
 function updateReloadAvailability(state){
  const reload=$('#wb-reload');
  reload.hidden=false;
  // Never switch a page into a partially deployed revision. The previous pack
  // stays usable while the explicit update download finishes.
  reload.disabled=!state||state.ready!==true;
  if(!state){setText('#wb-update-status','Offline pack verification did not finish. Keep this page open, reconnect and retry the check.');return;}
  if(state.updatePending&&state.previousReady)
   setText('#wb-update-status','Updated pack incomplete. Your previous saved pack is ready; resume the new download before reloading.');
  else if(state.ready&&state.reloadRecommended)
   setText('#wb-update-status','Updated pack verified. Save your work, then reload to use it.');
  else if(state.ready)
   setText('#wb-update-status','Study pack verified. You may reload after saving your work.');
  else setText('#wb-update-status','No complete updated pack verified. Use Study offline to finish the download before reloading.');
 }
 async function checkedUpdateState(){
  const manager=window.WebStudioOfflineState;
  if(!manager||typeof manager.check!=='function')return null;
  return manager.check();
 }
 $('#wb-update').onclick=async()=>{
  const button=$('#wb-update');button.disabled=true;
  $('#wb-reload').disabled=true;
  setText('#wb-update-status','Checking the worker and saved study pack…');
  try{
   if(!('serviceWorker' in navigator))throw new Error('App updates are not supported in this browser.');
   const timeout=ms=>new Promise((_,reject)=>setTimeout(()=>reject(new Error('Update check timed out. Reconnect and retry.')),ms));
   const registration=await Promise.race([navigator.serviceWorker.getRegistration('./'),timeout(10000)]);
   if(!registration)throw new Error('Web Studio offline registration is not ready. Reconnect and repair offline setup.');
   await Promise.race([registration.update(),timeout(15000)]);
   updateReloadAvailability(await checkedUpdateState());
  }catch(error){setText('#wb-update-status',error.message||'Update check failed. Reconnect and retry.');}
  finally{button.disabled=false;}
 };
 $('#wb-reload').onclick=async()=>{
  const button=$('#wb-reload');button.disabled=true;
  // Save before checking and again before navigation, so a sync/import
  // operation cannot silently replace an open workspace.
  if(!persist()){button.disabled=false;setText('#wb-update-status','Could not save your current work. Export a backup before reloading.');return;}
  setText('#wb-update-status','Verifying the saved update before reload…');
  const state=await checkedUpdateState();
  if(!state||state.ready!==true){updateReloadAvailability(state);return;}
  if(!persist()){button.disabled=false;setText('#wb-update-status','Study changes could not be saved. Reload cancelled.');return;}
  location.reload();
 };
 if('serviceWorker' in navigator)navigator.serviceWorker.addEventListener('controllerchange',()=>{
  $('#wb-reload').hidden=false;$('#wb-reload').disabled=true;
  setText('#wb-update-status','Web Studio offline worker updated. Verify or download the complete pack before reloading.');
 });
 window.addEventListener('web-studio-pack-status',event=>{
  // Completing a resumed download can enable Reload without another update
  // check; never show the control automatically during ordinary studying.
  if(!$('#wb-reload').hidden)updateReloadAvailability(event.detail);
 });
 window.WebStudioDrills?.mount({root,state:key=>state[key],lesson:()=>lesson,save:persist,check:key=>{const s=state[key],q=chapters[key].quiz,score=s.answers.reduce((n,a,i)=>n+(a===q[i].correct?1:0),0);return {taken:!!s.submitted,score,passed:!!s.submitted&&score>=4};}});
 window.WebStudioReview?.mount({root,chapters,lessonName,state:key=>state[key],review:()=>saved.review,setReview:(id,r)=>{saved.review={...(saved.review||{}),[id]:r};persist();},exercisesToRetry:()=>(practice?.retryCount()||0)+(window.WebStudioSets?.retryCount()||0),openBank:()=>{setView('mistakes');focusView();},refreshBank:()=>practice?.renderBank()});window.WebStudioReview?.render();
 window.WebStudioReader?.mount({root,names,state:key=>state[key],lessons:()=>Object.keys(state),lesson:()=>lesson,chapterName:lessonName,parts:key=>chapters[key].parts,go:(key,part)=>{if(key!==lesson)selectLesson(key);setPart(part);},save:persist,pref:key=>readerPrefs[key],setPref:(key,value)=>{readerPrefs[key]=value;persist();}});
 // Practice sets and My Pages keep their own code and results beside the lessons (saved.sets, saved.pages).
 const setsReady=window.WebStudioSets?.mount({root,sets:()=>saved.sets,setSet:(id,r)=>{saved.sets={...(saved.sets||{}),[id]:r};},save:persist,language:()=>chapters[lesson].file,focus:focusContent,show:()=>setView('sets'),changed:()=>window.WebStudioReview?.render()});
 const pagesReady=window.WebStudioPages?.mount({root,projects:()=>projectManager?projectManager.list().map(p=>p.id===projectManager.active().id?{...p,files:{...project}}:p):[{id:'study-project',name:'Study project',files:{...project}}],pages:()=>saved.pages,setPage:(id,file,r)=>{saved.pages={...(saved.pages||{}),[id]:{...((saved.pages||{})[id]||{}),[file]:r}};},save:persist,focus:focusContent});
 if(!setsReady)all('[data-view=sets],[data-sets-for]').forEach(b=>b.hidden=true);if(!pagesReady)all('[data-view=pages]').forEach(b=>b.hidden=true);
 const splitArea=()=>{const at=document.activeElement;return at&&at.closest?.('.wb-split-editors')&&at.tagName==='TEXTAREA'?at:null;};let lastSplit=null;
 root.addEventListener('focusin',()=>{lastSplit=splitArea()||lastSplit;practiceKeys?.refresh();});
 const split=()=>$('#wb-work-grid').dataset.layout==='split'&&$('.wb-split-editors').offsetWidth>0;
 practiceKeys=window.WebStudioKeys?.attach({host:$('#wb-practice-keys'),area:()=>split()?lastSplit||$('#wb-editor-'+current().file):$('#wb-editor'),lang:()=>split()&&lastSplit?lastSplit.id.replace('wb-editor-',''):current().file});
 renderReading();renderEditor();resizeText(0);
 const atHome=visit.startsHome()&&!!window.WebStudioHome&&!/^#(?:[lxq]\d+|cpx-resume|study-offline)/.test(location.hash);
 if(atHome)setView('home');else if(saved.view==='practice')openPractice('try',true);else if(['notes','library',...(setsReady?['sets']:[]),...(pagesReady?['pages']:[]),...(practice?['mistakes']:[]),...(projectUI?['projects']:[])].includes(saved.view))setView(saved.view);else setView('book');
 const requestedOfflineSetup=location.hash==='#study-offline';
 if(!requestedOfflineSetup&&(/^#(?:[lxq]\d+|cpx-resume)/.test(location.hash)||saved.view==='course'&&!atHome))showCourse();
 if(projectUI?.recoveryPending()){setView('projects');all('.wb-language-tabs button,.wb-app-tabs button,[data-screen=projects] [data-view]').forEach(button=>button.disabled=true);}
 if(requestedOfflineSetup){offline(true);focusContent($('#wb-offline-title'));}
 saveStatus(loaded.error);
 function cloudSnapshot(){
  if(importLocked||saveError)throw new Error(saveError||'Finish the backup review or recovery before syncing.');
  const recovery=window.WebStudioStore.getImportRecovery();if(recovery.pending||recovery.error)throw new Error(recovery.error||'Recover the interrupted import before syncing.');
  const legacyStatus=document.getElementById('legacy-save-status');if(legacyStatus.dataset.error==='true')throw new Error(legacyStatus.textContent);
  const exported=window.WebStudioStore.exportData();if(exported.error)throw new Error(exported.error);
  return {version:1,study:JSON.parse(exported.records.commonplace_web_studio_v1||'null'),legacy:JSON.parse(exported.records.commonplace_wdb_v1||'null')};
 }
 cloud=window.WebStudioCloud?.mount({root,readLocal:cloudSnapshot,isLocked:()=>importLocked,
  flush(){try{cloudSnapshot();return true;}catch(error){saveStatus(error.message);return false;}},
  applyLocal(incoming,captured){
   if(!window.WebStudioSyncMerge.equal(cloudSnapshot(),captured))throw new Error('Study data changed while syncing. Nothing was replaced. Retry sync.');
   const inspected=window.WebStudioStore.inspectBackup(JSON.stringify({format:'commonplace-web-studio-backup',version:1,exportedAt:new Date().toISOString(),records:{commonplace_web_studio_v1:incoming.study===null?null:JSON.stringify(incoming.study),commonplace_wdb_v1:incoming.legacy===null?null:JSON.stringify(incoming.legacy)}}));
   if((incoming.study===null&&captured.study!==null)||(incoming.legacy===null&&captured.legacy!==null))throw new Error('The account snapshot is missing a saved study record. Your existing work was kept. Export a backup before reviewing this change.');
   const plan=window.WebStudioStore.planImport(inspected,captured.study,captured.legacy,'replace');
   if(!plan.ok)throw new Error(plan.error);
   importLocked=true;window.WebStudioCloudLocked=true;stopPreview();
   const result=window.WebStudioStore.applyImport(plan);
   if(!result.ok){importLocked=!!result.recoveryPending;window.WebStudioCloudLocked=importLocked;throw new Error(result.error);}
   root.inert=true;legacy.inert=true;if(siteNav)siteNav.inert=true;backToStudio.disabled=true;if(topBack)topBack.disabled=true;
   return cloudSnapshotAfterApply();
  },reload(){location.reload();}
 });
 if(!cloud){const status=$('#wb-sync-status'),button=$('#wb-sync-now');if(status){status.dataset.state='error';status.textContent='Account sync files could not load. Local saving is available. Reconnect and reload to retry.';}if(button){button.textContent='Reload sync files';button.onclick=()=>{if(!saveError)location.reload();};}}
 function cloudSnapshotAfterApply(){const record=window.WebStudioStore.exportData().records;return {version:1,study:JSON.parse(record.commonplace_web_studio_v1||'null'),legacy:JSON.parse(record.commonplace_wdb_v1||'null')};}

 // Report success only after the learning and editor bootstrap has finished.
 window.WebStudioStartup?.ready();
})();
