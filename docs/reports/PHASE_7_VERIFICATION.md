# Phase 7 Verification Report: FastAPI Backend, Process Isolation, CORS & TypeScript Contracts

**Status:** PASS (Phase 7 Stages A–F Complete; Ready for Phase 8 Frontend)  
**Date:** 2026-12-13  
**API Package:** `api/` (`vitallink-api` wrapping `vitallink-core==0.1.0`)  
**TypeScript Client Contract Package:** `api-client/` (`vitallink-api-client==0.1.0`)  
**API Documentation:** [`docs/API_CLIENT.md`](../API_CLIENT.md)  
**Test Suites:** `api/tests/` (`121 passed, 1 skipped`), `core/tests/` + `cli/tests/` (`195 passed`)

> [!IMPORTANT]
> **Academic & Synthetic-Data Notice:** VitalLink (`vitallink-core` and its FastAPI wrapper) evaluates mathematical game-theoretic and combinatorial optimization models strictly on synthetic PRBC inventories, reserves, transport costs, and Poisson-sampled or finite demand scenarios. Generated outputs and clearing results are research/simulation artifacts only—never demand forecasts, clinical recommendations, or patient-care authorization tools.

---

## 1. Phase 7 Objectives, Scope, and Architectural Decisions

Phase 7 exposes the frozen mathematical engine (`vitallink-core`, Phases 0–6) over a thin, strictly typed FastAPI HTTP boundary and generates deterministic TypeScript contracts for the upcoming Phase 8 React + Vite frontend.

Key architectural decisions established and preserved through Stages A–F:
1. **Strict Separation (`core` vs `api` vs `api-client`):** `vitallink_core` and `vitallink_cli` source, tests, mathematical engines, and golden/published fixtures have zero Phase 7 modifications; `vitallink_core` remains completely independent of FastAPI, Pydantic HTTP envelopes, CORS middleware, and Node tooling. All mathematical logic resides strictly in `vitallink_core`; `api/` converts request models, enforces limits/isolation, invokes core functions, and serializes typed responses containing `core_version`. Shared workspace/CI files (`pyproject.toml`, `uv.lock`, `api/pyproject.toml`, `.github/workflows/ci.yml`, and `.gitignore`) were updated solely to wire in `vitallink-api` and `api-client` checks.
2. **Process-Isolated Execution (`multiprocessing` `spawn`):** CPU-bound clearing, strategic-game, repeated-game, and scenario-generation routes execute inside per-request spawned child processes via `LiveExecutionCoordinator` (not `ThreadPoolExecutor` or `ProcessPoolExecutor`) so individual timed-out computations can be forcefully terminated and reaped without blocking FastAPI's asyncio event loop.
3. **Mutually Exclusive `/api/repeated` Input Modes:** `RepeatedRequest` accepts either caller-supplied payoff data (`supplied_payoffs`) or a finite game configuration (`game`), rejecting requests supplying neither or both.
4. **Unified Seeded Synthetic Scenario Generation (`/api/scenarios/generate`):** Reuses core `build_standard_scenario_set()`, `sample_poisson_demand()`, and `ScenarioSet` composed with `numpy.random.SeedSequence(seed).spawn(4)` (approved in Stage A) while preserving configured scenario probabilities without silent normalization.
5. **Typed OpenAPI / TypeScript Codegen Boundary:** All response schemas return JSON-compatible typed records (avoiding tuple-keyed dictionaries, raw NumPy values, and untyped `Any` payloads) and drive `api-client/openapi.json` and `api-client/src/generated/openapi.d.ts`.

---

## 2. Stage-by-Stage Implementation Summary

| Stage | Scope Implemented | Key Deliverables | Status |
|---|---|---|---|
| **Stage A** | Architecture mapping, §10 contract alignment, timeout & seeded scenario decisions | Approved process-isolated timeout design, `SeedSequence(seed).spawn(4)` Poisson spec, mutually exclusive `/api/repeated` contract | Approved |
| **Stage B** | FastAPI app factory, `lifespan`, `/health`, `/docs`, `/openapi.json`, structured error handlers | `api/app/main.py`, `api/pyproject.toml`, `pyproject.toml`, `.github/workflows/ci.yml`, `api/tests/test_app_stage_b.py` | Complete |
| **Stage C** | Pydantic HTTP request/response contracts, typed records, `Decimal` response coercion, `ValidationErrorDetail` | `api/app/schemas.py`, `api/tests/test_schemas_stage_c.py` | Complete |
| **Stage D** | Core-integrated routers and top-level picklable workers; symlink & M2 parity remediation | `api/app/workers.py`, `api/app/routers/{compat,clear,game,repeated,experiments}.py`, `api/tests/test_routers_stage_d.py` | Complete |
| **Stage E1** | Synchronous pre-execution live cardinality limits (`MAX_LIVE_HOSPITALS=3`, `MAX_LIVE_SCENARIOS=10`) | `api/app/limits.py`, `api/tests/test_limits_stage_e1.py` | Complete |
| **Stage E2** | Spawn-process isolation, bounded concurrency (`2`), single monotonic deadline (`10.0s`), AnyIO/repeated-cancellation cleanup hardening | `api/app/limits.py`, `api/tests/spawn_doubles.py`, `api/tests/test_process_isolation_stage_e2.py` | Approved |
| **Stage E3** | `POST /api/scenarios/generate` router, worker, API DoS bounds (`<=20` hospitals, `seed <= 2^63-1`), edge-case hardening | `api/app/routers/scenarios.py`, `api/app/workers.py`, `api/tests/test_scenarios_stage_e3.py` | Approved |
| **Error Serialization Fix** | RFC-compliant recursive sanitization of non-finite floats (`NaN`/`±Infinity`) in `RequestValidationError` responses | `_sanitize_non_finite_json_values()` in `api/app/main.py`, `test_app_stage_b.py`, `test_scenarios_stage_e3.py` | Complete |
| **Stage F** *(uncommitted)* | Explicit CORS middleware validation, `api-client/` OpenAPI + `openapi-typescript` toolchain, CI contract checks, documentation | `api/app/main.py`, `api-client/`, `.github/workflows/ci.yml`, `.gitignore`, `docs/API_CLIENT.md`, `test_cors_stage_f.py`, `test_openapi_contract_stage_f.py` | Complete |

> **Commit Boundary:** Stages A–E3 (including the validation error serialization fix) are committed in `5708451` (`Implement Backend API and Contracts`). Stage F is currently uncommitted pending final review and commit.

---

## 3. Complete API Endpoint Inventory

All 9 application routes share centralized `ErrorResponse` (`detail: str | list[ValidationErrorDetail]`, `core_version: str`) error handling (`422` validation/domain/limit errors, `500` internal errors, and `404` for missing/unpublished experiment runs or unknown routes). FastAPI attaches `422`, `500`, and `504` (`ErrorResponse`) globally in OpenAPI (`api-client/openapi.json` SHA-256: `2ce0192bd1c4116db845c84fe461db228f1135a284ab4c4f442b0bda96f1cf85`, `48` component schemas); at **runtime**, HTTP `504` timeout responses apply **only** to the four process-isolated computational `POST` endpoints (`/api/clear`, `/api/game/solve`, `/api/repeated`, `/api/scenarios/generate`), whereas the five in-process `GET` endpoints do not invoke `LiveExecutionCoordinator` and cannot return `504`.

| Method & Path | Purpose | Execution Mode | Request Model | Response Model | Applicable Limits / Rules |
|---|---|---|---|---|---|
| `GET /health` | Liveness probe and active `core_version` | In-process | — | `HealthResponse` | Static check |
| `GET /api/compat` | ABO/Rh compatibility matrix, antigens, 64 derivations, theorems `T1`–`T7` | In-process | — | `CompatResponse` | Static/cached core lookup |
| `GET /api/presets` | Three synthetic Lab presets (deep-copied per request) | In-process | — | `PresetsResponse` | Returns independent deep copies |
| `POST /api/clear` | Clear one scenario via local-first + min-cost flow + cost attribution | Spawned child (`LiveExecutionCoordinator`) | `ClearRequest` | `ClearResponse` | `hospitals <= 3`; `M3-opt` excluded; per-hospital weight overrides rejected |
| `POST /api/game/solve` | Full payoff table, strict/weak NE, ε-fallback, social cost, M3 benchmarks, PoA/PoS | Spawned child (`LiveExecutionCoordinator`) | `GameSolveRequest` | `GameSolveResponse` | `hospitals <= 3`, `scenarios <= 10`; heterogeneous hospital weights forwarded only to strategic game |
| `POST /api/repeated` | Model 4 Grim Trigger $\delta^*$ thresholds, sucker/security payoffs, PD validity checks | Spawned child (`LiveExecutionCoordinator`) | `RepeatedRequest` | `RepeatedResponse` | Mutually exclusive `supplied_payoffs` vs `game`; players/hospitals `<= 3`, `scenarios <= 10` |
| `POST /api/scenarios/generate` | Seeded synthetic 4-scenario Poisson demand set + `omega_set_id` | Spawned child (`LiveExecutionCoordinator`) | `ScenarioGenerateRequest` | `ScenarioGenerateResponse` | `2 <= hospitals <= 20`, `0 <= seed <= 2^63-1`, non-colliding canonical IDs, probabilities sum to `1 ± 1e-6` |
| `GET /api/experiments` | List valid published offline experiment summaries | In-process | — | `ExperimentListResponse` | Published runs only; exempt from live limits; rejects directory/file symlinks |
| `GET /api/experiments/{run_id}` | Retrieve full `RunManifest` and `PublishedBundle` for one published run | In-process | Path `run_id` | `ExperimentDetailResponse` | Safe `run_id` regex + reserved Windows name check + containment + symlink check (`404` if missing, `422` if unsafe/malformed) |

---

## 4. Core Integration and Worker Architecture

Top-level picklable worker adapters in [`api/app/workers.py`](../../api/app/workers.py) keep routers thin and preserve mathematical parity:

- **`compat_worker()`:** Invokes `run_e1_compatibility()`, `compat_matrix()`, `antigens()`, `derivation()`, and `substitution_penalty()`.
- **`presets_worker()`:** Caches baseline presets (`worked_example`, `baseline_normal`, `baseline_surge_h2`) from `worked_example.json` and `experiments/configs/baseline_sample.yaml` and returns `preset.model_copy(deep=True)` to prevent cross-request shared-state mutation.
- **`clear_worker(request)`:** Translates request models via `_to_hospital_state()`, `_to_scenario()`, `_to_weights()`, invokes `clear()` and `compute_cost_attribution()`, and encodes tuple-keyed results into sorted `HospitalGroupQty`, `LocalSubRecord`, `TransferRecord`, and `HospitalClearAttributionRecord` lists.
- **`game_solve_worker(request)`:** Calls `evaluate_strategic_game()`, `evaluate_social_costs_and_benchmarks()`, `social_cost()`, `analyze_equilibria()`, `check_weak_dominance()`, `compute_profile_metrics()`, `cooperation_efficiency()`, and core's `_build_efficiency_gap_result()` (preserving M2 benchmark parity against M1's social optimum). Preserves separation between heterogeneous `HospitalConfig.weights` (forwarded to hospital utility) and common `WeightsConfig` (used for M3 benchmarks, PoA, PoS, and social cost).
- **`repeated_worker(request)`:** Supports `supplied_payoffs` (via `PayoffTable.from_mapping()`) and computed `game` mode (`_solve_strategic_core()`), invoking `repeated_game_report()` with Phase 5's documented sucker payoff ($u_i^{\text{sucker}} = EU_i(1, (0,\dots,0)_{-i})$) and independent `u_security` diagnostics.
- **`scenarios_generate_worker(request)`:** Validates surge config via `build_standard_scenario_set()`, spawns 4 child RNG streams via `np.random.SeedSequence(request.seed).spawn(4)`, calls `sample_poisson_demand()` per scenario with exact isolated multipliers (`hospital_multipliers` or `group_multipliers`), and validates/hashes realized scenarios via core `ScenarioSet` (`compute_omega_set_id()`).
- **`list_experiments_worker()` & `get_experiment_worker()`:** Enforce `validate_run_id()`, `build_run_paths()`, symlink rejection on run directory and `manifest.json`/`published.json`, resolved root/run containment checks, and run-ID consistency between directory name, manifest, and bundle.

---

## 5. Validation, Security, Process Isolation, and Error Handling

- **Stage E1 Synchronous Limits (`api/app/limits.py`):** `validate_clear_limits()`, `validate_game_limits()`, `validate_repeated_limits()`, and `validate_scenario_generation_limits()` execute synchronously in route handlers prior to semaphore acquisition or child process creation, rejecting invalid/oversized requests with HTTP `422` (`ErrorResponse`).
- **Stage E2 Spawn Isolation & Concurrency (`LiveExecutionCoordinator`):**
  - Bounds live computation concurrency to `MAX_CONCURRENT_LIVE_TASKS = 2` (per running event loop via `WeakKeyDictionary[AbstractEventLoop, asyncio.Semaphore]`) and enforces a single monotonic `LIVE_EXECUTION_TIMEOUT_SECONDS = 10.0` deadline covering semaphore wait, `spawn` startup, worker execution, and IPC receipt (never reset after slot acquisition).
  - Unidirectional `ctx.Pipe(duplex=False)` pairs handle worker results and immediate abort wakeups (`abort_w` / `abort_r`). Parent closes its copy of `w_conn` immediately after `proc.start()` so child crashes/`os._exit()` reliably yield `EOFError` -> HTTP `500`.
  - `_await_child_message` runs with `anyio.to_thread.run_sync(..., abandon_on_cancel=True)` so AnyIO `CancelScope` / client disconnects unwind immediately rather than blocking until the 10 s deadline.
  - `_reap_uninterruptibly()` coordinates `abort_event`, closes `abort_w`, escalates `join(1.0)` -> `terminate()` -> `kill()`, unregisters the PID, waits boundedly (`0.5s`) for `ipc_done` before closing `(r_conn, w_conn, abort_r)`, and shields `loop.run_in_executor` cleanup inside `while not reap_future.done()` with `anyio.CancelScope(shield=True)` + `asyncio.shield(reap_future)`. Semaphore release occurs strictly after reaping finishes, even under repeated raw `asyncio.Task.cancel()` calls.
  - Application `_lifespan` calls `await coordinator.shutdown()` to reap any tracked active children on shutdown.
- **Error Classification & Sanitization:**
  - Inside `_spawn_worker_entrypoint()`, `pydantic.ValidationError` (response invariant failures) maps to `"internal_error"` -> HTTP `500` `"Internal server error."`; expected domain/solver errors (`ValueError`, `OverflowError`) map to `"domain_error"` -> HTTP `422`; unexpected exceptions send only `type(exc).__name__` and return `"Internal server error."` without tracebacks.
  - `_validation_exception_handler()` applies `_sanitize_non_finite_json_values()` recursively to `jsonable_encoder(exc.errors())`, safely rendering bare `NaN`/`Infinity`/`-Infinity` tokens inside diagnostic `ValidationErrorDetail` entries as strings while keeping strict `JSONResponse` (`allow_nan=False`) intact.

---

## 6. CORS Configuration and OpenAPI / TypeScript Contract Workflow

- **CORS Policy (`api/app/main.py`):**
  - Configured inside `create_app()` using `load_cors_origins()` reading `VITALLINK_CORS_ORIGINS`.
  - Default origin is `http://localhost:5173` when `VITALLINK_CORS_ORIGINS` is unset or empty (`""`).
  - Unconfigured origins (including non-`5173` localhost ports such as `http://localhost:3000` under default settings) receive no `Access-Control-Allow-Origin` header and preflight `OPTIONS` requests receive `400`.
  - Explicit comma-separated entries in `VITALLINK_CORS_ORIGINS` are whitespace-trimmed and strictly validated: valid explicit `http://` or `https://` origins (including custom localhost or remote ports in `1..65535`) are permitted, while `*` wildcards, whitespace-only/empty entries, non-HTTP(S) schemes, paths (including trailing `/`), queries (`?`), fragments (`#`), embedded credentials (`@`), and invalid ports raise `ValueError` rather than falling back silently.
  - `CORSMiddleware` enforces `allow_credentials=False`, `allow_methods=["GET", "POST", "OPTIONS"]`, and `allow_headers=["Content-Type", "Accept"]`.
- **OpenAPI Snapshot & TypeScript Declarations (`api-client/`):**
  - Toolchain: `typescript@5.9.3` and `openapi-typescript@7.13.0` (`node v22.19.0`, `npm 11.15.0`).
  - `api-client/scripts/export_openapi.py` exports deterministic sorted JSON (`api-client/openapi.json`, SHA-256 `2ce0192bd1c4116db845c84fe461db228f1135a284ab4c4f442b0bda96f1cf85`) from `create_app().openapi()` and verifies snapshot drift via `--check`.
  - `api-client/scripts/verify-types.mjs` generates `api-client/src/generated/openapi.d.ts` via local `openapi-typescript` and verifies normalized exact equality via `--check`.
  - `api-client/src/contract-smoke.ts` statically verifies generated types for all 9 routes, all `core_version` envelopes, mechanism literal subsets, nullable/optional fields, record structures, and `ErrorResponse` (`422`/`500`/`504`) under strict `tsc --noEmit`.
- **CI Integration (`.github/workflows/ci.yml`):** Preserves existing `core-checks` (`uv sync --locked`, `ruff`, `mypy`, `pytest`) and adds `api-client-checks` (`actions/setup-node@v4` Node 22, `npm ci`, `npm run check:openapi`, `npm run check:types`, `npm run typecheck`). See [`docs/API_CLIENT.md`](../API_CLIENT.md).

---

## 7. Complete Verification Results

| Verification Check / Measurement | Command / Evidence | Result | Classification |
|---|---|---|---|
| Dependency Lock Check | `uv lock --check` | **PASSED** (`Resolved 59 packages`) | Verified in final run |
| Ruff Lint | `uv run ruff check .` | **PASSED** (`All checks passed!`) | Verified in final run |
| Ruff Formatting | `uv run ruff format --check .` | **PASSED** (`73 files already formatted`) | Verified in final run |
| Strict Mypy | `uv run mypy` | **PASSED** (`Success: no issues found in 71 source files`) | Verified in final run |
| Clean Node Install | `npm --prefix api-client ci` | **PASSED** (`added 33 packages`, `0 vulnerabilities`) | Verified in final run |
| OpenAPI Snapshot Freshness | `npm --prefix api-client run check:openapi` | **PASSED** (`api-client/openapi.json` parity; drift exit `1` also verified in tests) | Verified in final run |
| TypeScript Declaration Freshness | `npm --prefix api-client run check:types` | **PASSED** (`api-client/src/generated/openapi.d.ts` matches current snapshot) | Verified in final run |
| Stale Declaration Failure Path | `api-client/scripts/verify-types.mjs` (`--check` normalization comparison) | Expected exit `1` on mismatch confirmed by inspection | Inspected (not negatively triggered) |
| TypeScript Strict Compile | `npm --prefix api-client run typecheck` | **PASSED** (`tsc --noEmit`, `0` errors) | Verified in final run |
| Complete API Suite *(Windows host, `BypassSandbox: true`)* | `uv run pytest api/tests -v` | **PASSED** (`121 passed, 1 skipped` in `80.77 s`, incl. Stage F CORS & OpenAPI tests) | Verified in final run |
| Real OS Symlink Rejection Test | `test_experiments_real_os_symlinks_rejected` | `[WinError 1314]` OS privilege unavailable locally on Windows *(mocked symlink test passed)* | Skipped due to Windows symlink privileges |
| Phase 0–6 Regression Suite *(sandboxed)* | `uv run pytest core/tests cli/tests -q` | **PASSED** (`195 passed` in `305.01 s`) | Verified in final run |
| Local `/api/clear` 3-Hospital Latency Benchmark | Stage E2 post-remediation benchmark (`p50=767.76 ms`, `p95=871.46 ms`) | **PASSED** (`< 1000 ms` local target) | Verified in earlier stage (Stage E2; not rerun in Stage F) |
| Remote GitHub Actions CI (`core-checks`, `api-client-checks`) | `.github/workflows/ci.yml` validated locally for YAML & equivalent commands | Triggers on push / PR to `main` | Pending remote GitHub Actions execution |

**Execution Environment Notes:**
- `uv run pytest api/tests -v` was executed outside the Windows sandbox (`BypassSandbox: true`) because the Windows sandbox blocks `socket.socketpair()` inside `asyncio.ProactorEventLoop._make_self_pipe()` required by Starlette `TestClient`.
- Remote GitHub Actions execution (`core-checks` and `api-client-checks`) remains unexecuted until changes are pushed/opened in a PR.

---

## 8. Benchmarks & Performance Measurements (Earlier Stage E2 Benchmark)

Local Windows `spawn` latency benchmark for `POST /api/clear` (`baseline_normal`, 3 hospitals across 8 blood groups, `TestClient(app)`, 3 warm-up runs + 25 measured requests on `Windows-11-10.0.26200-SP0`, Python `3.12.3`), recorded after Stage E2 remediation (`2026-12-11` and **not rerun during Stage F**, as clearing worker and process-isolation behavior did not change in Stages E3 or F):

| Metric | Measured Latency (ms) | Stage A Target |
|---|---:|---:|
| `min` | 740.92 | — |
| `p50` | 767.76 | < 1000.0 |
| `p95` | 871.46 | < 1000.0 |
| `max` | 924.12 | — |

Both `p50` (`767.76 ms`) and `p95` (`871.46 ms`) satisfy the `< 1.0 s` local latency target, including Windows `spawn` child process startup and full `vitallink_core` initialization per request.

---

## 9. Known Limitations, Accepted Trade-Offs, and Excluded Features

1. **Frozen Core Plain-`ValueError` Classification Boundary:** `vitallink_core` (Phases 0–6, frozen) raises `ValueError` for both invalid domain/policy rules (e.g., `lambda_s` shortage-first check) and internal post-allocation sanity assertions (`utility.py`, `metrics.py`). Without refactoring frozen core exception hierarchies, only Pydantic `ValidationError` and non-`(ValueError, OverflowError)` exceptions map to `500` inside `_spawn_worker_entrypoint()`.
2. **Bounded `ipc_done.wait(0.5)` Trade-Off in `_terminate_and_reap_process`:** To guarantee bounded cleanup without deadlocking, `_terminate_and_reap_process` waits up to `0.5 s` for the abandoned IPC wait thread after closing `abort_w` and reaping the child process; under extreme CPU starvation (> `0.5 s` post-abort delay) pipe closure proceeds rather than hanging cleanup.
3. **API Composition for Seeded Poisson Generation:** Core `build_standard_scenario_set()` uses deterministic rounding without accepting a seed natively; `scenarios_generate_worker()` composes `build_standard_scenario_set()`, `SeedSequence(seed).spawn(4)`, `sample_poisson_demand()`, and `ScenarioSet` without altering frozen core algorithms.
4. **Loop-Scoped Semaphore Keying (`WeakKeyDictionary`):** `LiveExecutionCoordinator` bounds concurrency to `2` per running event loop (shared globally across all requests in a single Uvicorn ASGI worker process; separate event loops in distinct threads/test clients get separate semaphores).
5. **Intentionally Excluded Features (Deferred Beyond Phase 7):** React/Vite/Tailwind frontend UI components (`frontend/` remains placeholder-only for Phase 8), database persistence, authentication/cookies, background task queues, WebSockets, real patient/clinical data, and deployment manifests.

---

## 10. Phase 7 Completion Assessment

Phase 7 (`api/` and `api-client/`) exposes all Phase 0–6 mathematical, combinatorial, game-theoretic, scenario-generation, and published-artifact capabilities through typed, bounded, process-isolated, CORS-hardened HTTP contracts verified by `121` passing API tests (`1` Windows symlink skip), `195` passing core/CLI regression tests, strict Python typing/linting, and deterministic TypeScript OpenAPI generation. All `core/` and `cli/` source, tests, mathematical engines, and golden/published fixtures remain untouched across Phase 7 (`5708451` and uncommitted Stage F), while shared workspace/CI files (`pyproject.toml`, `uv.lock`, `api/pyproject.toml`, `.github/workflows/ci.yml`, `.gitignore`) were updated solely to integrate `vitallink-api` and `api-client` tooling.

**Phase 7 Verdict: COMPLETE — Ready for Final Commit and Phase 8 (`frontend/`).**
