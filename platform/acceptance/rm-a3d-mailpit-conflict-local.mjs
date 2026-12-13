// Exercise the real owner-inventory fixture while the former Mailpit web port
// is occupied. The imported runner retains every local-target and cleanup guard.
import { createServer } from "node:net";

if (process.argv.length !== 2)
  throw Error("This regression accepts no arguments; disposable RM-A3D only.");

const blocker = createServer((socket) => socket.destroy());
try {
  await new Promise((resolve, reject) => {
    blocker.once("error", (error) => {
      // An existing conflict also covers this prerequisite. Never stop or
      // reconfigure the process that already owns the former port.
      if (error.code === "EADDRINUSE") resolve();
      else reject(error);
    });
    blocker.listen({ host: "127.0.0.1", port: 54324, exclusive: true }, resolve);
  });
  console.log(blocker.listening
    ? "PASS regression holds former Mailpit port 54324"
    : "PASS former Mailpit port 54324 is already occupied");
  process.argv.push("--rm-a3d-fixture");
  await import("./full-stack.mjs");
} finally {
  if (blocker.listening) {
    await new Promise((resolve, reject) => {
      blocker.close((error) => error ? reject(error) : resolve());
    });
  }
}
