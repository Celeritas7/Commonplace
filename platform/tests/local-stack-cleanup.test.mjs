import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { EventEmitter } from "node:events";
import { randomUUID } from "node:crypto";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setImmediate as nextTurn } from "node:timers/promises";
import { prepareLocalServerShutdown } from "../acceptance/local-stack-cleanup.mjs";

const posix = { skip: process.platform === "win32", timeout: 10000 };
function fixture(source, args = [], options = {}) {
  const child = spawn(process.execPath, ["-e", source, ...args], {
    stdio: ["ignore", "pipe", "pipe", "ipc"],
  });
  const shutdown = prepareLocalServerShutdown(child, {
    graceMs: 2000,
    forceMs: 1000,
    ...options,
  });
  const signals = [], messages = [];
  const kill = child.kill.bind(child);
  child.kill = (signal) => { signals.push(signal); return kill(signal); };
  const closed = new Promise((resolve) => child.once("close", resolve));
  const exited = new Promise((resolve) => child.once("exit", resolve));
  let output = "";
  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (text) => { output += text; });
  child.stderr.resume();
  child.on("message", (message) => messages.push(message));
  const ready = new Promise((resolve, reject) => {
    child.once("message", resolve);
    child.once("error", reject);
  });
  const cleanup = async () => {
    if (child.exitCode === null && child.signalCode === null) kill("SIGKILL");
    await closed;
  };
  return { child, shutdown, ready, closed, exited, cleanup, signals, messages, output: () => output };
}

test("local Edge shutdown waits for the child's cooperative cleanup before continuing", posix, async () => {
  const f = fixture(`
    process.on('SIGTERM', () => setTimeout(() => {
      process.stdout.write('cleanup complete\\n', () => process.exit(0));
    }, 40));
    process.send('ready');
    setInterval(() => {}, 1000);
  `);
  try {
    await f.ready;
    await f.shutdown();
    assert.match(f.output(), /cleanup complete/);
    assert.equal(f.child.exitCode, 0);
    assert.deepEqual(f.signals, ["SIGTERM"]);
    assert.equal(f.child.listenerCount("close"), 0);
  } finally { await f.cleanup(); }
});

test("local Edge shutdown remembers an already closed child and remains repeatable", { timeout: 10000 }, async () => {
  const f = fixture("process.send('ready', () => process.exit(0));");
  try {
    await f.ready;
    await f.closed;
    await f.shutdown();
    await f.shutdown();
    assert.deepEqual(f.signals, []);
    assert.equal(f.child.listenerCount("close"), 0);
  } finally { await f.cleanup(); }
});

test("local Edge shutdown completes after a child fails to spawn", { timeout: 10000 }, async () => {
  const child = spawn(join(tmpdir(), "cp-missing-executable-" + randomUUID()), [], { stdio: "ignore" });
  const shutdown = prepareLocalServerShutdown(child, { graceMs: 1000, forceMs: 1000 });
  const failures = [], signals = [];
  const kill = child.kill.bind(child);
  child.kill = (signal) => { signals.push(signal); return kill(signal); };
  const onError = (error) => { failures.push(error); };
  child.on("error", onError);
  try {
    await shutdown();
    assert.deepEqual(failures.map(error => error.code), ["ENOENT"]);
    assert.deepEqual(signals, [], "No signal may be sent to a failed spawn");
    assert.equal(child.pid, undefined);
    assert.equal(child.listenerCount("close"), 0);
  } finally { child.off("error", onError); }
});

test("local Edge shutdown does not signal a PID-less child or mistake its error for close", { timeout: 10000 }, async () => {
  const child = new EventEmitter();
  child.pid = undefined;
  child.exitCode = null;
  child.signalCode = null;
  const signals = [];
  child.kill = (signal) => { signals.push(signal); return false; };
  const shutdown = prepareLocalServerShutdown(child, { graceMs: 2000, forceMs: 1000 });
  const failures = [];
  child.on("error", error => failures.push(error.code));
  let completed = false;
  const stopping = shutdown().then(() => { completed = true; });
  try {
    child.emit("error", Object.assign(new Error("Synthetic failed spawn"), { code: "ENOENT" }));
    await nextTurn();
    assert.equal(completed, false, "Error is not the close event");
    assert.deepEqual(signals, []);
    assert.deepEqual(failures, ["ENOENT"]);
  } finally {
    child.emit("close");
    await stopping;
  }
  await shutdown();
  assert.deepEqual(signals, []);
  assert.equal(child.listenerCount("close"), 0);
});

test("local Edge shutdown forcibly closes a child that ignores SIGTERM", posix, async () => {
  const f = fixture(`
    process.on('SIGTERM', () => process.send('ignored SIGTERM'));
    process.send('ready');
    setInterval(() => {}, 1000);
  `, [], { graceMs: 150 });
  try {
    await f.ready;
    await f.shutdown();
    assert.deepEqual(f.signals, ["SIGTERM", "SIGKILL"]);
    assert.ok(f.messages.includes("ignored SIGTERM"));
    assert.equal(f.child.signalCode, "SIGKILL");
    assert.equal(f.child.listenerCount("close"), 0);
  } finally { await f.cleanup(); }
});

test("local Edge shutdown waits for inherited stdio to close after process exit", posix, async () => {
  const dir = await mkdtemp(join(tmpdir(), "cp-edge-close-"));
  const gate = join(dir, "release");
  const grandchild = `
    const fs = require('node:fs');
    process.stdout.write('descendant ready\\n');
    const poll = setInterval(() => {
      if (fs.existsSync(process.argv[1])) {
        clearInterval(poll);
        process.stdout.write('descendant cleanup complete\\n', () => process.exit(0));
      }
    }, 10);
    setTimeout(() => process.exit(9), 5000);
  `;
  const f = fixture(`
    require('node:child_process').spawn(process.execPath, ['-e', ${JSON.stringify(grandchild)}, process.argv[1]], {
      stdio: ['ignore', process.stdout, 'ignore'],
    });
    process.send('ready', () => process.exit(0));
  `, [gate]);
  try {
    await f.ready;
    await f.exited;
    let completed = false;
    const stopping = f.shutdown().then(() => { completed = true; });
    await nextTurn();
    assert.equal(completed, false, "An exited child still has open inherited stdio");
    await writeFile(gate, "release");
    await stopping;
    assert.match(f.output(), /descendant cleanup complete/);
    assert.deepEqual(f.signals, [], "An exited process must not be signaled again");
  } finally {
    await writeFile(gate, "release");
    await f.cleanup();
    await rm(dir, { recursive: true, force: true });
  }
});

test("local Edge shutdown reports a bounded failure when close never arrives", async () => {
  const child = new EventEmitter();
  child.pid = 12345; // synthetic process identity; kill below is a stub
  child.exitCode = null;
  child.signalCode = null;
  const signals = [];
  child.kill = (signal) => { signals.push(signal); return true; };
  const shutdown = prepareLocalServerShutdown(child, { graceMs: 15, forceMs: 15 });
  try {
    await assert.rejects(shutdown(), /Local Edge server did not close after shutdown/);
    assert.deepEqual(signals, ["SIGTERM", "SIGKILL"]);
  } finally { child.emit("close"); }
});
