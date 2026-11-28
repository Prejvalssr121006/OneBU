import { spawn } from "node:child_process";
const args = process.argv.slice(2);
const children = [
  spawn(process.execPath, ["--env-file-if-exists=.env", "server/index.mjs"], {
    stdio: "inherit",
  }),
  spawn(
    process.execPath,
    ["node_modules/vite/bin/vite.js", "--host", "0.0.0.0", ...args],
    { stdio: "inherit" },
  ),
];
let closing = false;
function stop(code) {
  if (closing) return;
  closing = true;
  for (const c of children) c.kill("SIGTERM");
  setTimeout(() => process.exit(code), 800).unref();
}
for (const c of children) c.on("exit", (code) => stop(code || 0));
process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));
