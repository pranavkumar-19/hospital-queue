// Start both processes with one command. Vite forwards /api (including SSE) to Express.
import { spawn } from "node:child_process";
import "dotenv/config";
const api = spawn(process.execPath, ["--watch", "server/index.js"], {
  stdio: "inherit",
  env: { ...process.env, PORT: "3000" },
});
const ui = spawn(
  process.execPath,
  [
    "node_modules/vite/bin/vite.js",
    "--host",
    "0.0.0.0",
    ...process.argv.slice(2),
  ],
  { stdio: "inherit" },
);
let shuttingDown = false;
function stop(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  api.kill();
  ui.kill();
  process.exit(code);
}
api.on("exit", (code) => stop(code ?? 0));
ui.on("exit", (code) => stop(code ?? 0));
process.on("SIGINT", () => stop());
process.on("SIGTERM", () => stop());
