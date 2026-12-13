# VitalLink API Client & CORS Contract Guide

> [!NOTE]
> **Current Project Status:** Phase 7 delivers the FastAPI backend API (`api/`), CORS policy, deterministic OpenAPI snapshot (`api-client/openapi.json`), and generated TypeScript declarations (`api-client/src/generated/openapi.d.ts`). **No React frontend application has been implemented yet** (deferred to Phase 8).

---

## 1. Development Origins and CORS Policy

- **Typical local backend origin:** `http://localhost:8000` (e.g., `uv run uvicorn app.main:app --app-dir api --reload`)
- **Expected default Vite frontend origin:** `http://localhost:5173`

FastAPI's `CORSMiddleware` is configured inside `create_app()` in [`api/app/main.py`](../api/app/main.py) with:

- `allow_origins`: loaded and strictly validated from `VITALLINK_CORS_ORIGINS` (defaults to `["http://localhost:5173"]` when unset or empty string `""`).
- `allow_credentials=False` (no cookie/authentication support).
- `allow_methods=["GET", "POST", "OPTIONS"]`.
- `allow_headers=["Content-Type", "Accept"]`.

### Configuring Explicit Origins

Provide a comma-separated list of explicit `http://` or `https://` origins (which may specify custom localhost or remote ports such as `3000` or `8443`):

```powershell
$env:VITALLINK_CORS_ORIGINS = "http://localhost:5173,http://localhost:3000,https://vitallink.example.org:8443"
```

Surrounding whitespace is trimmed automatically. Under default settings (`VITALLINK_CORS_ORIGINS` unset or `""`), unconfigured origins—including other localhost ports such as `http://localhost:3000`—are rejected by `CORSMiddleware` without an `Access-Control-Allow-Origin` header. Invalid configurations raise `ValueError` at application startup rather than silently falling back to the development origin.

### Why Wildcards and Arbitrary Entries Are Forbidden

Per `docs/TECH_STACK_AND_ARCHITECTURE.md` §10, CORS is restricted strictly to explicitly configured frontend origins (defaulting only to `http://localhost:5173`). Allowing `*` (or unvalidated schemes, paths, queries, fragments, embedded credentials, unconfigured localhost ports under defaults, or empty list items) would broaden browser cross-origin access beyond intended frontend origins; `load_cors_origins()` rejects invalid entries explicitly while `CORSMiddleware` blocks unconfigured origins.

---

## 2. Generated OpenAPI & TypeScript Package (`api-client/`)

```text
api-client/
├── package.json
├── package-lock.json
├── tsconfig.json
├── openapi.json
├── scripts/
│   ├── export_openapi.py
│   ├── run-export-openapi.mjs
│   ├── verify-types.mjs
│   └── check-all.mjs
└── src/
    ├── contract-smoke.ts
    └── generated/
        └── openapi.d.ts
```

- `api-client/openapi.json` is exported deterministically from `app.main.create_app().openapi()` with sorted keys.
- `api-client/src/generated/openapi.d.ts` is generated exclusively by `openapi-typescript` from `api-client/openapi.json` without hand-written duplicate TypeScript API interfaces.
- `api-client/src/contract-smoke.ts` verifies generated route and schema shapes under strict TypeScript (`tsconfig.json`).

---

## 3. Regenerating & Verifying Contracts Locally

From `api-client/` (with Node.js 22 and project Python dependencies installed via `uv sync`):

```powershell
# Install pinned Node contract toolchain (first time or in CI)
npm ci

# 1. Regenerate deterministic OpenAPI snapshot after changing backend schemas/routes
npm run generate:openapi

# 2. Regenerate TypeScript declarations from openapi.json
npm run generate:types

# 3. Verify snapshot freshness, declaration freshness, and TypeScript compilation
npm run check
```

Equivalent individual checks:

- `npm run check:openapi` — verifies `api-client/openapi.json` matches `create_app().openapi()`.
- `npm run check:types` — regenerates declarations into a temporary directory via `openapi-typescript` and asserts normalized exact equality with `api-client/src/generated/openapi.d.ts`.
- `npm run typecheck` — runs `tsc --noEmit` over `api-client/src/`.

Python tests (`uv run pytest api/tests -v`) also verify `api-client/openapi.json` and `api-client/src/generated/openapi.d.ts` freshness in `api/tests/test_openapi_contract_stage_f.py`.

---

## 4. CI Drift Detection

[`.github/workflows/ci.yml`](../.github/workflows/ci.yml) runs two complementary jobs on pushes and pull requests targeting `main`:

1. **`core-checks`:** Runs `uv sync --locked`, Ruff lint & format checks, strict `mypy`, and the complete `pytest` suite (including `test_openapi_contract_stage_f.py`).
2. **`api-client-checks`:** Sets up Python/`uv` and Node.js 22, installs `vitallink-core` + `vitallink-api` and `npm ci`, and runs `check:openapi`, `check:types`, and `typecheck`.

CI fails automatically if a backend Pydantic model or route changes without regenerating `api-client/openapi.json`, if `api-client/openapi.json` is updated without regenerating `api-client/src/generated/openapi.d.ts`, or if generated declarations fail `tsc --noEmit`.
