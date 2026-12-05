// Presentation changes for the generated personal-study package only. Native
// controller nodes stay available, but their bypassed in-memory counters must
// not compete with the confirmed journal summaries and progress dashboard.
const retained="Confirmed submissions stay on this device. Save the worksheet before changing or resetting it.";
const footer="Save worksheets explicitly to continue later. Confirmed practice and quiz results stay on this device.";
const panel=heading=>'<section class="panel" aria-labelledby="'+heading+'">';
const plan=[
  {page:"Section_1_Study.html",hide:['<div data-assessment-history class="excel-assessment-history" hidden>'],replace:[
    ["Applies to all four views. Changes the sample data, guide, independent assignments and quiz; retains reading progress and submitted attempts for this session. This preview does not change a learner profile or assignment.",
      "Applies to all four views. Changing the example resets the sample data, guide, independent assignment and quiz. Confirmed reading marks and submissions stay on this device; save the worksheet before changing examples."],
    ["Starting or restarting a guide resets this sample worksheet, not your reading progress. Guided progress lasts for this session.",
      "Starting or restarting a guide resets this sample worksheet. Save the worksheet to resume an unfinished guide later. A completed guide is recorded after a saved receipt."],
    ["Starting resets only the sample worksheet and exits any active guide. Results are retained in this page session only. Resetting the worksheet or starting a guide cancels an unfinished assessment. This is open-book practice, not a certified exam.",
      "Starting resets the sample worksheet and exits any active guide. Save an unfinished assessment before leaving. Resetting the worksheet or starting a guide cancels an unfinished assessment. Confirmed results stay on this device. This is open-book practice, not a certified exam."]
  ]},
  {page:"Section_2_Study.html",hide:['<section class="panel f1-session-progress" aria-labelledby="f1-progress-title">'],replace:[
    ["Submitted results remain for this page session.",retained,2],
    ["Focus mode hides lesson setup, the Excel reference guide and session progress. Select again to restore them.","Focus mode hides lesson setup and the Excel reference guide. Select again to restore them."],
    ["Use Submit task to record a session score.","Use Submit task to save an assessed result, then wait for the saved receipt."]
  ]},
  {page:"Section_3_Study.html",hide:[panel("f2-progress-title")],replace:[
    ["Submitted results remain for this page session.",retained,2],
    ["Applying previews the result; submitting records a task score for this session.","Applying previews the result. Use Submit task and wait for the saved receipt to retain an assessment."]
  ]},
  {page:"Section_4_Study.html",hide:[panel("f3-progress-title")],replace:[["Submitted results remain for this page session.",retained,2]]},
  {page:"Section_5_Study.html",hide:[panel("f4a-history-title")],replace:[
    ["Changing example or mode resets the current worksheet, not previous session submissions.","Changing the example or mode resets the current worksheet. "+retained]
  ]},
  {page:"Section_5_Conditional_Formatting.html",hide:[panel("f4b-history-title")]},
  {page:"Section_5_Lookups.html",hide:[panel("f4c-history-title")]},
  {page:"Section_6_Study.html",hide:[panel("f5a-history-title")]},
  {page:"Section_6_PivotTables.html",hide:[panel("f5b-history-title")]},
  {page:"Section_6_Charts.html",hide:[panel("f5c-history-title")]},
  {page:"Section_7_Study.html",hide:[panel("f6a-history-title")],replace:[
    ["Earlier submissions stay in this session.",retained],
    ["Each page starts its own practice session.","Each lesson has its own worksheet. Use saved drafts to continue earlier work."],
    ["Source data, previews and results on this page are session-only.",footer]
  ]},
  {page:"Section_7_Transform.html",hide:[panel("f6b-history-title")],replace:[
    ["Earlier submissions stay in this session.",retained],
    ["Source text, transformations and results are session-only.",footer]
  ]},
  {page:"Section_7_Combine.html",hide:[panel("f6c-history-title")],replace:[
    ["Earlier submissions stay in this session.",retained],
    ["Source text, combinations and results are session-only.",footer]
  ]},
  {page:"Section_7_Refresh.html",hide:[
    '<details><summary>Session practice history</summary>',
    '<details><summary>Export practice history</summary>'
  ],replace:[
    ["Earlier submitted practice attempts remain in this session.",retained],
    ["Query instructions, results and practice history are session-only.","Save the query worksheet to continue later. Confirmed practice and quiz results stay on this device."]
  ]}
];
export const PERSONAL_STUDY_PAGES=Object.freeze(plan.map(item=>item.page));
function exact(text,before,after,count=1){
  if(text.split(before).length!==count+1)throw Error("Personal-study presentation context changed: "+before.slice(0,100));
  return text.replaceAll(before,()=>after);
}
export function applyPersonalStudyExperience(assets,appPath){
  for(const item of plan){
    const path=appPath+item.page,bytes=assets.get(path);
    if(!bytes)throw Error("Missing personal-study lesson: "+item.page);
    let text=bytes.toString("utf8");
    for(const opening of item.hide){
      const end=opening.indexOf(">"),tag=opening.slice(0,end);
      const marked=tag+(/\shidden(?:\s|$)/.test(tag)?"":" hidden")+' data-personal-session-only aria-hidden="true">'+opening.slice(end+1);
      text=exact(text,opening,marked);
    }
    for(const [before,after,count] of item.replace??[])text=exact(text,before,after,count);
    // Native view/focus code can change `hidden`; this marker keeps only the
    // obsolete counters hidden without removing nodes that controllers use.
    const layout=item.page==="Section_2_Study.html"?
      "body.excel-ux-pilot:not(.f1-focus-mode) #practice{grid-template-columns:minmax(0,1fr)}":"";
    text=exact(text,"</head>",'<style id="personal-study-session-display">[data-personal-session-only]{display:none!important}'+layout+'</style>\n</head>');
    assets.set(path,Buffer.from(text));
  }
}
