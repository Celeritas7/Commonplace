import { projectNamespace } from "./configuration.mjs";
import { createSavedOwner } from "../offline/saved-owner.mjs";
const callbackKeys = [
  "code",
  "sb_flow_id",
  "error",
  "error_code",
  "error_description",
];
// Process the callback once, before any routing or URL cleanup. Never use a
// return-to query, email or user-editable role claim as the destination/authority.
export async function finishLogin(client, { href, replace, savedOwner, onlineOnly=false }) {
  const url = new URL(href),
    code = url.searchParams.get("code");
  const fragment = new URLSearchParams(url.hash.slice(1));
  const callback =
    callbackKeys.some((k) => url.searchParams.has(k)) ||
    ["access_token", "refresh_token", "error"].some((k) => fragment.has(k));
  if (callback) savedOwner?.lock();
  await client.auth.initialize();
  if (callback) {
    try {
      if (
        url.searchParams.has("error") ||
        fragment.has("error") ||
        fragment.has("access_token") ||
        fragment.has("refresh_token") ||
        !code ||
        url.searchParams.getAll("code").length !== 1
      )
        throw Error("Callback rejected");
      const flowId = url.searchParams.get("sb_flow_id");
      const result = await client.auth.exchangeCodeForSession(
        code,
        flowId ? { flowId } : undefined,
      );
      if (result.error) throw Error("Callback exchange failed");
    } catch {
      throw Error(
        "Sign-in could not finish. Try Continue with Google again in this same browser or installed app.",
      );
    } finally {
      callbackKeys.forEach((k) => url.searchParams.delete(k));
      if (
        ["access_token", "refresh_token", "error"].some((k) => fragment.has(k))
      )
        url.hash = "";
      replace(url.pathname + url.search + url.hash);
    }
  }
  const session = await client.auth.getSession();
  if (session.error)
    throw Error("Your sign-in could not be checked. Reconnect and retry.");
  if (!session.data?.session) {
    savedOwner?.lock();
    return { state: "signed-out" };
  }
  const verified = await client.auth.getUser();
  if (verified.error || !verified.data?.user?.id)
    throw Error("Your sign-in could not be verified. Reconnect and retry.");
  const userId = verified.data.user.id;
  if (savedOwner && savedOwner.read()?.owner !== userId) savedOwner?.lock();
  if (onlineOnly) {
    const result=await client.rpc("cp_ea_access");
    if(result.error)throw Error("Your access could not be checked. Reconnect and retry.");
    const access=result.data;
    if(access?.state==="unassigned")return {state:"unassigned"};
    if(access?.state!=="ready"||access.user_id!==userId||access.section!=="office.excel"||
       !["administrator","learner"].includes(access.role))
      throw Error("Your authorized workspace could not be verified.");
    return {state:"ready",path:access.role==="administrator"?"/platform/admin/index.html":"/excel/index.html"};
  }
  const member = await client
    .from("cp_memberships")
    .select("role,status")
    .eq("user_id", userId)
    .maybeSingle();
  if (member.error)
    throw Error("Your access could not be checked. Reconnect and retry.");
  if (member.data?.status === "active" && member.data.role === "learner")
    return { state: "ready", path: "/platform/learn/index.html" };
  savedOwner?.lock();
  if (member.data?.status !== "active") return { state: "unassigned" };
  if (member.data.role === "administrator")
    return { state: "ready", path: "/platform/admin/index.html" };
  return { state: "unassigned" };
}
export async function lockAndSignOut(client, config, storage) {
  // Lock before the network request. Keep all saved lessons, notes and queues.
  if(config.environment!=="excel-online")createSavedOwner(storage, projectNamespace(config)).lock();
  const result = await client.auth.signOut({ scope: "local" });
  if (result.error)
    throw Error(config.environment==="excel-online"?"Reconnect to finish signing out.":"Saved study is locked. Reconnect to finish signing out.");
}
export async function mountLogin(
  root,
  {
    client,
    config,
    location,
    history,
    storage,
    online = () => navigator.onLine,
    gateway = null,
  },
) {
  const onlineOnly=config.environment==="excel-online";
  const savedOwner = onlineOnly ? null : createSavedOwner(storage, projectNamespace(config));
  root.innerHTML =
    '<main class="disabled-state panel"><p class="eyebrow">COMMONPLACE · STAGING</p><h1>Sign in to Commonplace</h1><p id="login-status" role="status">Checking your sign-in…</p><p><button id="google-login" type="button">Continue with Google</button> <button id="sign-out" type="button">Sign out</button></p><p><a id="open-workspace" hidden>Continue to your workspace</a></p><p><a id="open-saved-study" href="../learn/index.html" hidden>Open saved study</a></p><p>Prepare offline study in the same browser or Home Screen app you will use later.</p></main>';
  const status = root.querySelector("#login-status"),
    google = root.querySelector("#google-login"),
    out = root.querySelector("#sign-out"),
    savedStudy = root.querySelector("#open-saved-study");
  if(onlineOnly){
    root.querySelector(".eyebrow").textContent="COMMONPLACE · EXCEL STUDY";
    savedStudy.closest("p").remove();
    root.querySelector("main").lastElementChild.textContent="Connect to the internet and use your approved Google account.";
  }
  const hideSavedStudy=()=>{savedStudy.hidden=true;};
  const offerSavedStudy=()=>{savedStudy.hidden=onlineOnly||!savedOwner?.read();};
  google.disabled = true;
  out.disabled = true;
  google.onclick = async () => {
    google.disabled = true;
    try {
      if (!online())
        throw Error(
          onlineOnly?"Connect to the internet to sign in.":"You are offline. Open saved study to continue downloaded lessons.",
        );
      hideSavedStudy();
      savedOwner?.lock();
      if(onlineOnly&&gateway)await gateway.close();
      status.textContent = "Opening Google…";
      const result = await client.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: config.origin + "/platform/auth/index.html",
          queryParams: { prompt: "select_account" },
        },
      });
      if (result.error)
        throw Error("Google sign-in could not start. Reconnect and retry.");
    } catch (error) {
      status.textContent = error.message;
      google.disabled = false;
    }
  };
  out.onclick = async () => {
    out.disabled = true;
    hideSavedStudy();
    try {
      if(onlineOnly&&gateway){
        // Revoke the delivery session even if the Auth network request fails.
        // Also try Auth sign-out when delivery-session invalidation fails.
        const results=await Promise.allSettled([gateway.close(),lockAndSignOut(client,config,storage)]);
        if(results.some(r=>r.status==='rejected'))throw Error('Sign-out could not be fully verified. Reconnect and retry.');
      }else await lockAndSignOut(client, config, storage);
      root.querySelector("#open-workspace").hidden = true;
      status.textContent = "Signed out. Your saved work has been kept.";
    } catch (error) {
      status.textContent = error.message;
      out.disabled = false;
    }
  };
  try {
    if (!online()) {
      offerSavedStudy();
      status.textContent = onlineOnly ? "Excel Study requires an internet connection." : savedStudy.hidden
        ? "Reconnect to verify your account before opening saved study."
        : "You are offline. Open saved study to continue downloaded lessons.";
      return;
    }
    client.auth.onAuthStateChange((event, session) => {
      if(onlineOnly&&gateway)gateway.observe(event,session);
      const previous = savedOwner?.read();
      if (
        event === "SIGNED_OUT" ||
        (previous && session?.user?.id && previous.owner !== session.user.id)
      ) {
        hideSavedStudy();
        savedOwner?.lock();
      }
    });
    const result = await finishLogin(client, {
      savedOwner,
      onlineOnly,
      href: location.href,
      replace: (path) => history.replaceState(null, "", path),
    });
    if (result.state === "ready") {
      if(onlineOnly&&gateway)await gateway.open(result.path);
      offerSavedStudy();
      if (!new URL(location.href).searchParams.has("account")) {
        location.replace(config.origin + result.path);
        return;
      }
      const link = root.querySelector("#open-workspace");
      link.href = config.origin + result.path;
      link.hidden = false;
      status.textContent = "You are signed in to your authorized workspace.";
      out.disabled = false;
      return;
    }
    if(onlineOnly&&gateway)await gateway.close();
    status.textContent =
      result.state === "unassigned"
        ? "You are signed in. Your administrator needs to activate your learning access."
        : "Use your authorized Google account to continue.";
    out.disabled = result.state !== "unassigned";
  } catch (error) {
    savedOwner?.lock();
    if(onlineOnly&&gateway)await gateway.close().catch(()=>{});
    status.textContent = error.message;
    out.disabled = false;
  } finally {
    google.disabled = !online();
  }
}
