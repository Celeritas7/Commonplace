// Candidate-only controls. Sync never replaces the live worksheet draft.
export function mountCentralTransport(root,{host,assertActive,onSynced=()=>{}}){
  if(!root||typeof host?.sync!=="function"||!host.signal||typeof assertActive!=="function")
    throw Error("An authorized assigned transport host is required.");
  let disposed=false,busy=false;
  const check=()=>{if(disposed||host.signal.aborted||assertActive()!==true)throw Error("Assigned sync view closed.");};
  const heading=document.createElement("h2");heading.textContent="Saved history sync";
  const status=document.createElement("p");status.dataset.centralSyncStatus="";status.setAttribute("role","status");
  status.textContent="Attempts are saved on this device. Sync while signed in online to share history with another device.";
  const sync=document.createElement("button"),retry=document.createElement("button");
  sync.type=retry.type="button";sync.textContent="Sync saved history";retry.textContent="Retry paused attempts";
  root.replaceChildren(heading,status,sync,retry);
  async function run(retryDenied){
    if(busy)return;
    try{
      check();busy=true;sync.disabled=retry.disabled=true;status.textContent="Syncing saved history…";
      const result=await host.sync({retryDenied});check();
      const text=[`Uploaded ${result.accepted} attempts; confirmed ${result.replayed} previous uploads; downloaded ${result.downloaded} records.`];
      if(!result.discoveryComplete||!result.uploadComplete||!result.downloadComplete)
        text.push("More saved history remains. Choose Sync saved history again to continue.");
      if(result.hasPaused)text.push("Some attempts are paused. Verify online access, then choose Retry paused attempts.");
      if(result.hasCollisions)text.push("Conflicting attempts are retained on this device and need review.");
      if(result.authorizationChanges)text.push("Access changed during sync; the previous history checkpoint was preserved.");
      status.textContent=text.join(" ");
      try{await onSynced(result);check();}catch(error){check();status.textContent+=" Refresh the history view to inspect saved records.";}
    }catch(error){
      if(!disposed&&!host.signal.aborted){check();status.textContent="Sync not completed. Saved attempts and the last complete download remain on this device. "+error.message;}
    }finally{
      busy=false;if(!disposed&&!host.signal.aborted)sync.disabled=retry.disabled=false;
    }
  }
  sync.onclick=()=>void run(false);retry.onclick=()=>void run(true);
  const dispose=()=>{if(disposed)return;disposed=true;host.signal.removeEventListener("abort",dispose);root.replaceChildren();};
  host.signal.addEventListener("abort",dispose,{once:true});
  return Object.freeze({dispose});
}
