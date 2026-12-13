import { createLearnerContext } from "../lib/learner-context.mjs";
import { createSavedOwner } from "./saved-owner.mjs";
export function createOfflineSession({
  store,
  storage,
  namespace,
  loadClient,
  packs,
  online = () => navigator.onLine,
  notify = () => {},
}) {
  const savedOwner = createSavedOwner(storage, namespace);
  let client,
    clientPromise,
    identity,
    subscription,
    current = null,
    generation = 0,
    disposed = false,
    offlineMode = false,
    expiry,
    pendingVerification;
  const marker = savedOwner.read;
  let observedSelection = savedOwner.stamp();
  const lock = () => {
    try {
      savedOwner.lock();
    } finally {
      observedSelection = savedOwner.stamp();
      offlineMode = false;
      invalidate();
      notify();
    }
  };
  function invalidate() {
    generation++;
    clearTimeout(expiry);
    current = null;
    if (identity) identity.invalidate();
    else store.switchAccount(null);
  }
  function observeSelection() {
    const next = savedOwner.stamp();
    if (next === observedSelection) return;
    observedSelection = next;
    offlineMode = false;
    invalidate();
    notify();
  }
  function check(c) {
    observeSelection();
    if (disposed || !current || current.ticket.signal !== c.ticket.signal ||
        c.ticket.signal.aborted || marker()?.owner !== c.userId)
      throw Error("Account changed");
    const ticket = store.ticket();
    if (ticket.signal !== c.ticket.signal || ticket.owner !== c.userId)
      throw Error("Account changed");
  }
  async function getClient() {
    if (!clientPromise)
      clientPromise = (async () => {
        client = await loadClient();
        if (disposed) throw Error("Workspace closed");
        identity = createLearnerContext({ enabled: true, client, store });
        subscription = client.auth.onAuthStateChange((event, session) => {
          const next = session?.user?.id;
          if (event === "SIGNED_OUT") lock();
          else if (next && marker()?.owner && marker().owner !== next) {
            const verification = pendingVerification;
            if (event === "INITIAL_SESSION" && !current &&
                verification?.request === generation &&
                verification.selection === savedOwner.stamp()) {
              // Only the matching initial verification may retire its old
              // selector and continue, with a fresh shared lock generation.
              try {
                savedOwner.lock();
                verification.lockId = savedOwner.lockId();
                verification.selection = savedOwner.stamp();
                observedSelection = verification.selection;
                offlineMode = false;
                notify();
              } catch {
                invalidate();
                notify();
              }
            } else lock();
          }
        }).data.subscription;
      })().catch((error) => {
        clientPromise = null;
        throw error;
      });
    await clientPromise;
    return client;
  }
  async function refresh() {
    observeSelection();
    invalidate();
    const request = generation;
    // A saved-study selection (or a missed online event after backgrounding)
    // must never suppress fresh authorization while the browser is online.
    if (offlineMode && !online()) {
      const m = marker(), selection = savedOwner.stamp();
      if (!m) throw Error("Sign in online before opening saved study.");
      const lease = await packs.resume(m.owner);
      observeSelection();
      if (disposed || generation !== request || savedOwner.stamp() !== selection ||
          marker()?.owner !== m.owner)
        throw Error("Account changed");
      store.switchAccount(m.owner);
      const c = {
        userId: m.owner,
        role: "learner",
        displayName: lease.display_name,
        offline: true,
        expiresAt: lease.expires_at,
        sections: [
          {
            id: lease.section,
            title: "Excel Study",
            kind: "section",
            parent_id: null,
          },
        ],
        landingSection: lease.section,
        ticket: store.ticket(),
      };
      c.client = packs.clientFor(c, lease);
      current = c;
      expiry = setTimeout(
        () => {
          invalidate();
          notify();
        },
        Math.max(0, lease.expires_at - Date.now()),
      );
      return c;
    }
    if (!online())
      throw Error(
        "Choose Resume saved study to open your downloaded materials.",
      );
    const verification = {
      request, lockId: savedOwner.lockId(), selection: savedOwner.stamp(),
    };
    pendingVerification = verification;
    try {
      const source = await getClient();
      if (disposed || request !== generation) throw Error("Account changed");
      const c = await identity.refresh();
      if (disposed || request !== generation || c.ticket.signal.aborted)
        throw Error("Account changed");
      observedSelection = savedOwner.select(
        c.userId, verification.lockId, verification.selection,
      );
      c.client = source;
      c.offline = false;
      current = c;
      return c;
    } catch (e) {
      if (
        request === generation &&
        online() &&
        verification.selection === savedOwner.stamp()
      ) {
        const m = marker();
        try {
          lock();
        } finally {
          if (m) await packs.block(m.owner);
        }
      }
      observeSelection();
      throw e;
    } finally {
      if (pendingVerification === verification) pendingVerification = null;
    }
  }
  function changed(event) {
    if (event.key === savedOwner.key || event.key === savedOwner.lockKey ||
        event.key === null)
      observeSelection();
  }
  window.addEventListener("storage", changed);
  return {
    refresh,
    invalidate,
    check,
    marker,
    lock,
    canResumeOffline: () => offlineMode,
    resume() {
      observeSelection();
      if (!marker()) throw Error("Sign in online to prepare offline study.");
      offlineMode = true;
    },
    connect() {
      offlineMode = false;
    },
    transitionOffline() {
      observeSelection();
      if (current && marker()?.owner === current.userId) offlineMode = true;
    },
    async deny() {
      const m = marker();
      try {
        lock();
      } finally {
        if (m) await packs.block(m.owner).catch(() => {});
      }
    },
    dispose() {
      disposed = true;
      invalidate();
      identity?.dispose();
      subscription?.unsubscribe();
      window.removeEventListener("storage", changed);
    },
  };
}
