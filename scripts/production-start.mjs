import "./check-production-env.mjs";
import { spawn } from "node:child_process";
const server = spawn(process.execPath, ["server.js"], {
  stdio: "inherit",
  env: process.env,
});
for (const signal of ["SIGTERM", "SIGINT"])
  process.on(signal, () => server.kill(signal));
server.on("error", () => {
  console.error("Server tidak dapat dijalankan.");
  process.exit(1);
});
server.on("exit", (code) => process.exit(code ?? 1));
