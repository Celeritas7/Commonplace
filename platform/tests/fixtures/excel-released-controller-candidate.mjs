import {releasedControllerCandidate} from "../../excel-release/released-controller-overlays.mjs";
export {releasedControllerCandidate};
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
