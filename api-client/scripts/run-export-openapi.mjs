import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..", "..");
const extraArgs = process.argv.slice(2);

const result = spawnSync(
  "uv",
  ["run", "python", "api-client/scripts/export_openapi.py", ...extraArgs],
  {
    cwd: repoRoot,
    stdio: "inherit",
  },
);

if (result.error) {
  console.error("Failed to invoke uv for OpenAPI export:", result.error.message);
  process.exit(1);
}
process.exit(result.status ?? 1);
