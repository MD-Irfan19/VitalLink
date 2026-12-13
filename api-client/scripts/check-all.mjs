import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientRoot = path.resolve(__dirname, "..");

const steps = [
  ["check:openapi"],
  ["check:types"],
  ["typecheck"],
];

const npmBin = process.platform === "win32" ? "npm.cmd" : "npm";
for (const args of steps) {
  const res = spawnSync(npmBin, ["run", ...args], {
    cwd: clientRoot,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
}
