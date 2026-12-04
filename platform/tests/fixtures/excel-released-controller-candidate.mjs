// R4-2F test-only candidate overlays. Preserve the EA-3/EA-4 approved
// source bytes and the v6 pack. Derive the candidate from the exact released
// controllers; both input and output hashes must match this reviewed patch.
// Nothing under the released lesson path imports these overlays.
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
const digest=bytes=>createHash("sha256").update(bytes).digest("hex");
const plan={
  "excel-formula-page.js": {
    "source": "c8e064f1deb8c281b584d33269c843a2608b38c81d8f078dc7f86d1fbf6288a5",
    "review": "6d86aac84651136e1f8d91ee405038e13e035a13af93429ea8e2ca1c73fd0520",
    "hunks": [
      {
        "at": 12,
        "before": [],
        "after": [
          "  // Explicit, loopback-only integration review. Normal released sessions keep",
          "  // their existing behavior, and a hosted origin can never enable this writer.",
          "  const reviewRequested=location.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(location.hostname)&&new URLSearchParams(location.search).get('r4-review')==='1';",
          "  let personalReview=null;"
        ]
      },
      {
        "at": 147,
        "before": [],
        "after": [
          "    personalReview?.selectionChanged();"
        ]
      },
      {
        "at": 288,
        "before": [
          "    if(records.length>=100){"
        ],
        "after": [
          "    if(reviewRequested&&!personalReview?.available()){feedback('Local study review is not ready, or a save needs attention.');return;}",
          "    if(!reviewRequested&&records.length>=100){"
        ]
      },
      {
        "at": 296,
        "before": [
          "    records.push({scenario:ex.scenario.title,lesson:ex.lesson.title,mode:ex.mode,score:r.score,maxScore:r.maxScore});",
          "    if(ex.mode==='independent'&&r.passed)passed.add(ex.scenario.id+'@'+ex.scenario.version+':'+ex.lesson.id);"
        ],
        "after": [
          "    if(reviewRequested){",
          "      personalReview.submitAssessment({lesson:ex.lesson.id,scenario:ex.scenario.id,mode:ex.mode,values:values(),formula:$('formula').value});",
          "    }else{",
          "      records.push({scenario:ex.scenario.title,lesson:ex.lesson.title,mode:ex.mode,score:r.score,maxScore:r.maxScore});",
          "      if(ex.mode==='independent'&&r.passed)passed.add(ex.scenario.id+'@'+ex.scenario.version+':'+ex.lesson.id);",
          "    }"
        ]
      },
      {
        "at": 302,
        "before": [
          "    submissionAck(r.passed?'passed':'review','Recorded: '+r.score+' / '+r.maxScore+(r.passed?' — all requirements met.':' — review the criteria.'));"
        ],
        "after": [
          "    submissionAck(r.passed?'passed':'review',(reviewRequested?'Evaluated (see local save status): ':'Recorded: ')+r.score+' / '+r.maxScore+(r.passed?' — all requirements met.':' — review the criteria.'));"
        ]
      },
      {
        "at": 308,
        "before": [],
        "after": [
          "    if(reviewRequested&&!personalReview?.available()){$('quiz-feedback').textContent='Local study review is not ready, or a save needs attention.';return;}",
          "    if(reviewRequested)personalReview.submitQuiz({lesson:ex.lesson.id,scenario:ex.scenario.id,mode:ex.mode,selectedChoice:Number(selected.value)});"
        ]
      },
      {
        "at": 352,
        "before": [],
        "after": [
          "  if(reviewRequested){",
          "    const selection=()=>({lesson:ex.lesson.id,scenario:ex.scenario.id,mode:ex.mode,view:['study','practice','quiz','workbooks'].find(v=>$('tab-'+v).getAttribute('aria-selected')==='true')||'study'});",
          "    const readDraft=()=>{",
          "      if(inputs.some(input=>input.validity.badInput))throw Error('Complete or clear the unfinished numeric input before saving.');",
          "      const checked=$('options').querySelector('input:checked');",
          "      return {values:values(),formula:$('formula').value,quizChoice:checked?Number(checked.value):null};",
          "    };",
          "    function restore(s,state){",
          "      // Validate everything before changing the real editor; a native number",
          "      // control must be able to represent each exact original input.",
          "      E.exercise(s.lesson,s.scenario,1,s.mode);",
          "      if(state){",
          "        state.values.forEach((value,i)=>{",
          "          const probe=inputs[i].cloneNode();probe.value=value;",
          "          if(probe.value!==value)throw Error('Saved number cannot be represented by this controller.');",
          "        });",
          "        if($('formula').maxLength>=0&&state.formula.length>$('formula').maxLength)throw Error('Saved formula exceeds the editor limit.');",
          "      }",
          "      $('scenario').value=s.scenario;$('lesson').value=s.lesson;start(s.mode);",
          "      if(state){inputs.forEach((input,i)=>{input.value=state.values[i];});$('formula').value=state.formula;",
          "        if(state.quizChoice!==null)$('options').querySelectorAll('input')[state.quizChoice].checked=true;",
          "        invalidate();",
          "      }",
          "      $('tab-'+s.view).click();",
          "    }",
          "    import('../../platform/learning-records/released-personal-study.mjs').then(m=>m.attachReleasedPersonalStudy({family:'f1',engine:E,scenarios:S,selection,readDraft,restore}))",
          "      .then(value=>{personalReview=value;}).catch(error=>feedback('Local review unavailable; no durable submission enabled. '+error.message));",
          "  }"
        ]
      }
    ]
  },
  "excel-reference-page.js": {
    "source": "5611c0edb3929bae54c32fa148b793cca5d7a6bb283586a178800e515b4b1abc",
    "review": "f8663e2d7cd945b9b9952f911f43e81db9b87a4b8138a8da4a1e9836e188968b",
    "hunks": [
      {
        "at": 12,
        "before": [],
        "after": [
          "  // Explicit, loopback-only integration review. Normal released sessions keep",
          "  // their existing behavior, and a hosted origin can never enable this writer.",
          "  const reviewRequested=location.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(location.hostname)&&new URLSearchParams(location.search).get('r4-review')==='1';",
          "  let personalReview=null;"
        ]
      },
      {
        "at": 106,
        "before": [],
        "after": [
          "    personalReview?.selectionChanged();"
        ]
      },
      {
        "at": 175,
        "before": [
          "    if (records.length >= historyLimit) { updateProgress(); return; }"
        ],
        "after": [
          "    if (reviewRequested&&!personalReview?.available()) { say('Local study review is not ready, or a save needs attention.'); return; }",
          "    if (!reviewRequested&&records.length >= historyLimit) { updateProgress(); return; }"
        ]
      },
      {
        "at": 190,
        "before": [
          "      records.push(record);",
          "      if (exercise.mode === 'independent' && grade.passed) passed.add(targetKey(exercise));"
        ],
        "after": [
          "      if(reviewRequested){",
          "        personalReview.submitAssessment({lesson:exercise.lesson.id,scenario:exercise.scenario.id,mode:exercise.mode,values:record.values,formulas:record.formulas});",
          "      }else{",
          "        records.push(record);",
          "        if (exercise.mode === 'independent' && grade.passed) passed.add(targetKey(exercise));",
          "      }"
        ]
      },
      {
        "at": 226,
        "before": [
          "    quizChecks++;"
        ],
        "after": [
          "    if(reviewRequested&&!personalReview?.available()){$('quiz-feedback').textContent='Local study review is not ready, or a save needs attention.';return;}",
          "    if(reviewRequested)personalReview.submitQuiz({lesson:exercise.lesson.id,scenario:exercise.scenario.id,mode:exercise.mode,selectedChoice:Number(selected.value)});",
          "    else quizChecks++;"
        ]
      },
      {
        "at": 233,
        "before": [],
        "after": [
          "  if(reviewRequested){",
          "    const selection=()=>({lesson:exercise.lesson.id,scenario:exercise.scenario.id,mode:exercise.mode,view:['study','practice','quiz','workbooks'].find(v=>$('tab-'+v).getAttribute('aria-selected')==='true')||'study'});",
          "    const readDraft=()=>{",
          "      const checked=$('options').querySelector('input:checked');",
          "      return {values:Object.fromEntries([...inputControls].map(([a,input])=>[a,input.value])),formulas:formulaValues(),quizChoice:checked?Number(checked.value):null};",
          "    };",
          "    function restore(s,state){",
          "      const target=E.exercise(s.lesson,s.scenario,1,s.mode);",
          "      if(state){",
          "        const outputs=[target.lesson.worksheet.sourceCell,...target.lesson.worksheet.targetCells];",
          "        const exact=(a,b)=>JSON.stringify([...a].sort())===JSON.stringify([...b].sort());",
          "        if(!exact(Object.keys(state.values),Object.keys(target.values))||!exact(Object.keys(state.formulas),outputs)||",
          "           Object.values(state.values).some(v=>typeof v!=='string'||v.length>40)||",
          "           Object.values(state.formulas).some(v=>typeof v!=='string'||v.length>80))throw Error('Saved reference worksheet does not match the exact editor shape.');",
          "      }",
          "      $('scenario').value=s.scenario;$('lesson').value=s.lesson;start(s.mode);",
          "      if(state){",
          "        for(const [a,input] of inputControls)input.value=state.values[a];",
          "        for(const [a,input] of formulaControls)input.value=state.formulas[a];",
          "        if(state.quizChoice!==null)$('options').querySelectorAll('input')[state.quizChoice].checked=true;",
          "        invalidate();",
          "      }",
          "      $('tab-'+s.view).click();",
          "    }",
          "    import('../../platform/learning-records/released-personal-study.mjs').then(m=>m.attachReleasedPersonalStudy({family:'f2',engine:E,scenarios:S,selection,readDraft,restore}))",
          "      .then(value=>{personalReview=value;}).catch(error=>say('Local review unavailable; no durable submission enabled. '+error.message));",
          "  }"
        ]
      }
    ]
  }
};
export async function releasedControllerCandidate(file){
  if(!Object.hasOwn(plan,file))throw Error("Unknown local review controller.");
  const p=plan[file],source=await readFile(new URL("../../../Office_work/Excel_study/"+file,import.meta.url));
  if(digest(source)!==p.source)throw Error("Released controller changed; review and repin the local overlay.");
  const lines=source.toString("utf8").split("\n");
  for(const h of [...p.hunks].reverse()){
    if(JSON.stringify(lines.slice(h.at,h.at+h.before.length))!==JSON.stringify(h.before))throw Error("Local review patch context mismatch.");
    lines.splice(h.at,h.before.length,...h.after);
  }
  const text=lines.join("\n");
  if(digest(text)!==p.review)throw Error("Local review candidate hash mismatch.");
  return text;
}
// Inject only the matching classic script in the explicitly selected
// loopback browser test, keeping the real HTML, engines and editor.
export async function routeReleasedReview(page,file){
  const source=await releasedControllerCandidate(file);
  const script="http://127.0.0.1:4173/Office_work/Excel_study/"+file;
  await page.route(script,async route=>{
    // Do not allow unrelated pages, other origins or ordinary sessions
    // to receive the review controller even inside a test context.
    const frame=route.request().frame();
    const ref=route.request().headers().referer;
    let url;try{url=new URL(ref);}catch{await route.continue();return;}
    const expected=file==="excel-formula-page.js"?"Section_2_Study.html":"Section_3_Study.html";
    if(frame!==page.mainFrame()||url.origin!=="http://127.0.0.1:4173"||
      url.pathname!=="/Office_work/Excel_study/"+expected||url.searchParams.get("r4-review")!=="1"){
      await route.continue();return;
    }
    await route.fulfill({status:200,contentType:"application/javascript; charset=utf-8",body:source});
  });
}
