import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientRoot = path.resolve(__dirname, "..");
const openapiPath = path.join(clientRoot, "openapi.json");
const outputPath = path.join(clientRoot, "src", "generated", "openapi.d.ts");

const mode = process.argv.includes("--write") ? "write" : "check";
if (!existsSync(openapiPath)) {
  console.error(`ERROR: Missing OpenAPI snapshot at ${openapiPath}`);
  process.exit(1);
}

const binName = process.platform === "win32" ? "openapi-typescript.cmd" : "openapi-typescript";
const localBin = path.join(clientRoot, "node_modules", ".bin", binName);
if (!existsSync(localBin)) {
  console.error(`ERROR: Missing local openapi-typescript binary at ${localBin}. Run 'npm ci' first.`);
  process.exit(1);
}

const tempDir = mkdtempSync(path.join(os.tmpdir(), "vitallink-openapi-"));
const tempOut = path.join(tempDir, "openapi.d.ts");

try {
  const result = spawnSync(localBin, [openapiPath, "-o", tempOut], {
    cwd: clientRoot,
    encoding: "utf-8",
    shell: process.platform === "win32",
  });

  if (result.status !== 0) {
    if (result.stdout) process.stdout.write(result.stdout);
    if (result.stderr) process.stderr.write(result.stderr);
    process.exit(result.status ?? 1);
  }

  const generatedNormalized = readFileSync(tempOut, "utf-8").replace(/\r\n/g, "\n");

  if (mode === "write") {
    mkdirSync(path.dirname(outputPath), { recursive: true });
    writeFileSync(outputPath, generatedNormalized, "utf-8");
    console.log(`Generated TypeScript definitions at ${outputPath}.`);
    process.exit(0);
  }

  if (!existsSync(outputPath)) {
    console.error(`ERROR: Generated types file not found at ${outputPath}. Run 'npm run generate:types'.`);
    process.exit(1);
  }

  const currentNormalized = readFileSync(outputPath, "utf-8").replace(/\r\n/g, "\n");
  if (currentNormalized !== generatedNormalized) {
    console.error(
      "ERROR: api-client/src/generated/openapi.d.ts is stale relative to api-client/openapi.json. " +
        "Run 'npm run generate:types' inside api-client/.",
    );
    process.exit(1);
  }

  console.log("OK: api-client/src/generated/openapi.d.ts is up to date.");
} finally {
  rmSync(tempDir, { recursive: true, force: true });
}
