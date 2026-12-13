// Track this process immediately after spawn, before it can emit close.
// functions serve removes its own Edge container during shutdown. The caller
// must await this stopper before asking Supabase to stop the remaining stack.
export function prepareLocalServerShutdown(
  server,
  { graceMs = 10000, forceMs = 5000 } = {},
) {
  let closed = false;
  const completed = new Promise((resolve) => {
    server.once("close", () => {
      closed = true;
      resolve();
    });
  });
  // A failed spawn can have null exit/signal codes but no OS process.
  // Never signal that child; wait for its original error/close lifecycle.
  const running = () => Number.isInteger(server.pid) && server.pid > 0 &&
    server.exitCode === null && server.signalCode === null;
  const waitForClose = async (timeoutMs) => {
    if (closed) return true;
    let timer;
    try {
      return await Promise.race([
        completed.then(() => true),
        new Promise((resolve) => {
          timer = setTimeout(() => resolve(false), timeoutMs);
        }),
      ]);
    } finally {
      clearTimeout(timer);
    }
  };
  return async () => {
    if (closed) return;
    if (running()) server.kill("SIGTERM");
    if (await waitForClose(graceMs)) return;
    if (running()) server.kill("SIGKILL");
    if (!(await waitForClose(forceMs)))
      throw Error("Local Edge server did not close after shutdown");
  };
}
