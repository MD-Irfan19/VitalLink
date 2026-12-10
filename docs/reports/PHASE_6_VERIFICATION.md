# Phase 6 Verification Report: Monte Carlo, Experiment Runner, Multiprocessing & CLI

**Status:** PASS (Project Frozen — Phases 0–6 Complete)  
**Date:** 2026-12-10  
**Core Module:** `core/src/vitallink_core/simulation/experiments.py`  
**Config Module:** `core/src/vitallink_core/config.py`  
**CLI Package:** `cli/src/vitallink_cli/main.py` (`vitallink-cli`)  
**Phase 6 Test Suites:** `core/tests/unit/test_experiments_reproducibility.py`, `core/tests/unit/test_experiments_e1_to_e7.py`, `core/tests/unit/test_experiments_multiprocessing.py`, `cli/tests/test_cli.py`, `core/tests/unit/test_config.py`

> [!IMPORTANT]
> **Academic Simulation Notice:** All VitalLink results in this report and its generated artifacts use synthetic hospital inventory, reserve, cost, and demand scenario data from `experiments/configs/baseline_sample.yaml`. VitalLink is a mathematical game-theoretic and combinatorial optimization prototype for academic research only; it is **not** a validated clinical transfusion tool and must not be used for real-world clinical inventory or patient-care authorization.

---

## 1. Phase 6 Objectives and Scope

Phase 6 unifies Phases 0–5 into a deterministic, auditable experiment pipeline (`E1`–`E7`) with:
1. Common-random-number (CRN) Monte Carlo demand ensembles alongside deterministic finite-$\Omega$ (`monte_carlo_draws = 0`) evaluation.
2. Byte-deterministic PyArrow Parquet tables, cryptographic SHA-256 manifests (`manifest.json`), baseline drift snapshots (`baseline_snapshot.json`), and compact schema-validated JSON publication (`published.json`).
3. Mathematical integrity verification (`verify_run()`), shortage-first §7.2 preflight validation, and selective `E1`–`E7` dispatch.
4. Windows-compatible `spawn` multiprocessing across replicates, E7 sweep points, and single-replicate strategy profile chunks.
5. A thin, workspace-isolated Typer CLI (`vitallink run`, `vitallink verify`, `vitallink publish`) delegating all domain logic to `vitallink-core`.

Phases 0–5 mathematical modules (`logic/`, `optimization/`, `mechanisms/`, `game_theory/`, `evaluation/`, `demand.py`, `scenarios.py`), `core/tests/golden/worked_example.json`, and `experiments/configs/baseline_sample.yaml` remain unmodified.

---

## 2. Stage A–F Implementation Summary

| Stage | Scope Implemented | Verification Status |
|---|---|---|
| **Stage A** | Repository/architecture inspection, Monte Carlo conditional-ensemble semantics approval, E1–E7 schema & CLI package design | Approved |
| **Stage B / B.2** | `derive_replicate_seed`, `SeedSequence([master_seed, replicate_id])` (`PCG64`), `Decimal(prec=60)` monotonic `poisson_inverse_cdf()`, `ReplicateUniforms` CRN coupling, total-order `write_deterministic_parquet()`, hardened `validate_run_id()`, `RunManifest`, `BaselineSnapshot` | Audited PASS |
| **Stage C / C.2 / C.3 / C.3.1** | `EXPERIMENT_REGISTRY` selective dispatch, `E1`–`E7` runners, `ddof=1` 95% confidence intervals, `n`/`n_total` sample semantics, config-derived `_expected_artifact_filenames()`, mandatory snapshot & full `N<=1` / `N>=2` aggregate reconstruction in `verify_run()`, §7.2 `_validate_shortage_first_preflight()`, `PublishRun` `PublishedBundle` | Audited PASS |
| **Stage D** | Windows `spawn` `ProcessPoolExecutor` helper (`_run_spawn_pool`), top-level workers (`_mp_strategic_replicate_worker`, `_mp_profile_chunk_worker`, `_mp_e7_task_worker`), isolated worker `FutureExposureCache` instances, `FIRST_EXCEPTION` early abort & clean child shutdown | Audited PASS |
| **Stage E / E.1** | Separate `vitallink-cli` uv workspace package (`cli/`), `vitallink run/verify/publish`, overwrite refusal on existing `run_id`/`published.json`/`--out`, consistent `(ValueError, OSError)` error handling, CI locked sync update | Audited PASS |
| **Stage F** | End-to-end serial, repeat, and 2-worker multiprocessing CLI runs; full byte/hash/schema artifact inspection; `PHASE_6_VERIFICATION.md` & project freeze | Complete |

---

## 3. Monte Carlo and Common Random Numbers (CRN) Methodology

1. **Modeling Assumption for Poisson Rates (`monte_carlo_draws >= 1`):** `ProjectConfig.scenarios` specifies integer demand matrices $q_{ig}(\omega)$ without separate rate parameters. In Monte Carlo mode, each configured demand $q_{ig}(\omega)$ is treated as the conditional Poisson mean $\lambda_{ig}(\omega)$ within each named scenario $\omega \in \Omega$, while keeping all configured scenario identifiers and probabilities $P(\omega)$ fixed (`monte_carlo_draws = 0` evaluates the deterministic finite $\Omega$ directly without Poisson sampling). Future exposure $F_i(L_i)$ continues to evaluate against the fixed reference `ScenarioSet` from Phase 3.
2. **Order-Independent Seed & Stream Derivation:** For replicate index $r \in \{0, \dots, N-1\}$, `derive_replicate_seed(master_seed, r)` builds `numpy.random.SeedSequence([master_seed, r])` (`PCG64`), yielding canonical uniform vectors $U^{(r)} \in [0, 1)^{|\Omega| \times |H| \times 8}$ sorted strictly by `(scenario_id, hospital_id, blood_group)`. Execution order and worker scheduling cannot alter any draw.
3. **Exact Monotonic Inverse-CDF Coupling (`poisson_inverse_cdf`):** Uniforms are transformed via 60-digit `Decimal` recurrence (direct recurrence for $\lambda \le 200$; mode-anchored ratio recurrence with `< 1e-65` relative tail cutoff and subnormal-safe left guard for $\lambda > 200$), guaranteeing cellwise monotonicity in both $u$ and $\lambda$ without float64 cumulative absorption.
4. **CRN Across Mechanisms, Profiles, and E7 Sweeps:** Each replicate samples `ScenarioSet` once and shares it identically across all mechanisms (`M0`, `M1`, `M2`, `M3-pool`, `M3-opt`) and strategy profiles. Under E7 `surge_scale` sweeps, `_apply_sweep_parameters()` reuses each replicate's exact `ReplicateUniforms`, guaranteeing monotone rate coupling across sweep points.
5. **Shortage-First Preflight (`_validate_shortage_first_preflight`):** Before creating a run directory or launching workers, the runner validates `prepare_scaled_costs()` across all replicates and E7 sweep points (`OpenAccess` when transfer mechanisms exist; `NoSharingAccess` when `mechanisms=["M0"]`). Underweighted configurations fail fast without clamping or weakening $\lambda_s$.
6. **Sample-Count & CI Semantics:** Replicate-level metrics (including nonlinear ratios `poa` and `pos`) are computed per replicate before computing sample means, unbiased sample standard deviations (`ddof=1`), and normal 95% confidence intervals ($\bar{x} \pm 1.96\,s/\sqrt{n}$). For `N < 2` or conditional-`None` metrics, `std`, `ci_low`, `ci_high` are `None` with `ci_status="insufficient_sample_n_lt_2"`, while `poa_pos.parquet` and `repeated_game.parquet` track `n` (defined observations) separately from `n_total` (total occurrences/replicates).

---

## 4. Reproducibility and Verification Guarantees

`verify_run(run_id, output_root=...)` enforces config-derived integrity independent of potentially modified manifests:
- **Config-Derived Artifact Set (`N >= 0`):** `_expected_artifact_filenames(config)` derives required Parquet filenames strictly from `ProjectConfig`; `verify_run()` rejects missing manifest entries, missing files on disk, extra manifest keys, and stray `.parquet` files.
- **Mandatory Snapshot & Hash Validation (`N >= 0`):** Rejects null `baseline_snapshot_hash`, missing `baseline_snapshot.json`, SHA-256 mismatches across all artifacts, and manifest-config mismatches (`experiments`, `master_seed`, `monte_carlo_draws`, `mechanisms`).
- **Full Mathematical Recomputation (`monte_carlo_draws <= 1`):** Re-executes `_execute_experiment_suite(config)` and `_build_baseline_snapshot()` in full and compares every Parquet row/column and snapshot field (`rel_tol=1e-9`, `abs_tol=1e-9`). Any hash-consistent mathematical tampering in any table or snapshot is detected.
- **Partial Recomputation Boundary (`monte_carlo_draws >= 2`):** Recomputes from scratch: `compatibility.parquet` (`E1`), `oracle_checks.parquet` (`E2`), and `replicates.parquet[replicate_id=0]` across all 18 columns. Reconstructs **all** `summary.parquet` (6 value columns) and `poa_pos.parquet` (all 19 value columns) statistics plus `(replicate_id, mechanism)` key completeness directly from `replicates.parquet`, and validates `baseline_snapshot.json` against recomputed `E1`/`E2` summaries and table summaries. Replicates `1..N-1` plus `metrics.parquet`, `profile_payoffs.parquet`, `equilibria.parquet`, `repeated_game.parquet`, and `sweeps.parquet` are **hash-verified only** and explicitly reported as such in `RunVerificationResult.verified_scope` and `recomputed_artifacts`.

---

## 5. Multiprocessing Architecture and Benchmarks

Because domain types (`HospitalState`, `Scenario`, `Allocation`) freeze mappings via `MappingProxyType` (unpicklable across Python 3.12 `spawn` IPC), parallel execution operates through `multiprocessing.get_context("spawn")` (`_run_spawn_pool`) passing validated configuration dictionaries, replicate IDs, sweep coordinates, and profile chunks to top-level picklable workers with worker-local `FutureExposureCache` instances.

Measured Stage D benchmarks on Windows (`CPU_COUNT=12`, Python 3.12.3, `spawn` start method), verifying `snap_match=True`, `pq_match=True` (all Parquet SHA-256 digests identical to `serial`), and `verify_run().passed == True` on every row:

| Workload | Mode | Workers | Runtime (s) | Speedup vs Serial | Aggregate Cache Hit Rate | Byte-Level Parity vs Serial |
|---|---|---:|---:|---:|---:|---|
| 3-hospital Baseline (`N = 0`, E1–E7) | `serial` | 1 | 6.905s | 1.00x | 0.9975 | Reference |
| 3-hospital Baseline (`N = 0`, E1–E7) | `multiprocessing` | 1 | 8.397s | 0.82x | 0.9882 | Exact match |
| 3-hospital Baseline (`N = 0`, E1–E7) | `multiprocessing` | 2 | 5.089s | 1.36x | 0.9842 | Exact match |
| 3-hospital Baseline (`N = 0`, E1–E7) | `multiprocessing` | 4 | 4.419s | 1.56x | 0.9815 | Exact match |
| 3-hospital MC (`N = 8`, E3–E7, $\lambda_s=3000$) | `serial` | 1 | 47.660s | 1.00x | 0.9948 | Reference |
| 3-hospital MC (`N = 8`, E3–E7, $\lambda_s=3000$) | `multiprocessing` | 1 | 50.663s | 0.94x | 0.9773 | Exact match |
| 3-hospital MC (`N = 8`, E3–E7, $\lambda_s=3000$) | `multiprocessing` | 2 | 29.543s | 1.61x | 0.9773 | Exact match |
| 3-hospital MC (`N = 8`, E3–E7, $\lambda_s=3000$) | `multiprocessing` | 4 | 20.122s | 2.37x | 0.9773 | Exact match |
| 5-hospital Finite-$\Omega$ (`N = 0`, E3–E5, 243 profiles) | `serial` | 1 | 3.933s | 1.00x | 0.9994 | Reference |
| 5-hospital Finite-$\Omega$ (`N = 0`, E3–E5, 243 profiles) | `multiprocessing` | 1 | 4.618s | 0.85x | 0.9994 | Exact match |
| 5-hospital Finite-$\Omega$ (`N = 0`, E3–E5, 243 profiles) | `multiprocessing` | 2 | 2.966s | 1.33x | 0.9946 | Exact match |
| 5-hospital Finite-$\Omega$ (`N = 0`, E3–E5, 243 profiles) | `multiprocessing` | 4 | 2.340s | 1.68x | 0.9897 | Exact match |

Because `workers=1` `spawn` incurs ~0.7–1.5s process startup overhead (`0.82x–0.94x`), `execution_mode="serial"` remains the default.

---

## 6. CLI Commands and Usage Examples

Exposed via the `vitallink-cli` console entry point (`vitallink`) and `python -m vitallink_cli` (both safe under Windows `spawn`):

```powershell
# 1. Execute baseline simulation (serial default, auto-generated run ID)
uv run --no-sync vitallink run experiments/configs/baseline_sample.yaml

# 2. Execute with explicit run ID and 2 spawn workers
uv run --no-sync vitallink run experiments/configs/baseline_sample.yaml --run-id baseline_stage_f_mp2 --mode multiprocessing --workers 2

# 3. Verify artifact SHA-256 hashes, snapshot, and mathematical recomputation
uv run --no-sync vitallink verify 2026-12-10T11-57-37Z_baseline_n3_sample_fb6d6e47

# 4. Publish schema-validated JSON bundle (refuses to overwrite existing targets)
uv run --no-sync vitallink publish 2026-12-10T11-57-37Z_baseline_n3_sample_fb6d6e47
```

---

## 7. Stage F End-to-End CLI Execution Summary

Executed live against `experiments/configs/baseline_sample.yaml` (`monte_carlo_draws = 0`, `seed = 20261207`, configuration SHA-256 `fb6d6e47008fc72aa13a26c12313c3a3606ddb9da81e66fc0c5c7621df57fc2b`, Git commit `e1e60cc015ad23c4fc3ccdcc0abec21f47b88380`):

| Run Role | Run ID | Output Directory | Mode / Workers | Runtime | `verify` Status | `published.json` Size | Baseline Snapshot SHA-256 |
|---|---|---|---|---:|---|---:|---|
| **Primary Serial Run** | `2026-12-10T11-57-37Z_baseline_n3_sample_fb6d6e47` | `experiments/results/2026-12-10T11-57-37Z_baseline_n3_sample_fb6d6e47` | `serial` (`1`) | 6.091s | PASSED (11/11) | 215,558 bytes | `682d81075ba914e4b7ec47e129197185b87b424bb51c0ef09ea655881371bb9e` |
| **Repeat Serial Run** | `baseline_stage_f_repeat` | `experiments/results/baseline_stage_f_repeat` | `serial` (`1`) | 6.164s | PASSED (11/11) | *(not published)* | `682d81075ba914e4b7ec47e129197185b87b424bb51c0ef09ea655881371bb9e` |
| **Multiprocessing Smoke Run** | `baseline_stage_f_mp2` | `experiments/results/baseline_stage_f_mp2` | `multiprocessing` (`2`) | 6.133s | PASSED (11/11) | 215,530 bytes | `682d81075ba914e4b7ec47e129197185b87b424bb51c0ef09ea655881371bb9e` |

- **Exact Byte-Level Parity:** All 10 `.parquet` files and `baseline_snapshot.json` (1,578 bytes) are **byte-for-byte identical** across all three runs.
- **Intentional Run-Specific Differences:**
  - `manifest.json` between Primary Serial and Repeat Serial differs only in `['completed_at', 'run_id', 'runtime_seconds', 'started_at']`.
  - `manifest.json` between Primary Serial and `baseline_stage_f_mp2` differs only in `['completed_at', 'execution_mode', 'run_id', 'runtime_seconds', 'started_at', 'worker_count']`.
  - `published.json` between Primary Serial (215,558 bytes) and `baseline_stage_f_mp2` (215,530 bytes) matches identically across every field when excluding `run_id` (whose 28-character length difference explains the 28-byte difference).
- **Recorded Runtime Dependencies (`manifest.json`):** `vitallink-core==0.1.0`, `numpy==2.5.5`, `ortools==9.15.6755`, `pandas==3.1.2`, `pyarrow==22.0.0`, `pydantic==2.14.4`, `PyYAML==6.0.4`, `scipy==1.18.1`.

---

## 8. Artifact Inventory and Schemas

Every artifact inside `experiments/results/2026-12-10T11-57-37Z_baseline_n3_sample_fb6d6e47/`:

| Artifact File | Rows | Bytes | Cols | SHA-256 Digest | Schema Columns (Types) |
|---|---:|---:|---:|---|---|
| `compatibility.parquet` | 64 | 1,661 | 5 | `4ea4e772499c19945d240c4433c6fcbff22f3a2bfa6aa0d69baac170dc6ab5e8` | `donor` (str), `recipient` (str), `compatible` (bool), `penalty_kappa_1` (int64), `missing_antigens` (str) |
| `oracle_checks.parquet` | 10 | 2,704 | 8 | `d43b7787d7999a93d8c3573a90dc5fbba8d6520b0b7190266923a2c07a1435f8` | `instance_id` (int64), `mechanism` (str), `n_hospitals` (int64), `n_groups` (int64), `flow_objective` (int64), `milp_objective` (int64), `abs_gap` (int64), `matched` (bool) |
| `summary.parquet` | 35 | 2,500 | 8 | `e5211ed73a586cbefacd56a59feefc11cd7b5f1655fd1e9158719c73d8086960` | `mechanism` (str), `metric` (str), `mean` (float64), `std` (float64), `ci_low` (float64), `ci_high` (float64), `n` (int64), `ci_status` (str) |
| `metrics.parquet` | 15 | 5,241 | 19 | `2e4dfc499762f9ebf1b67e86814a1c6a7c72da9c5919507eca051adac26aa865` | `mechanism`, `scenario_id` (str), `dfr`, `dfr_ci_low`, `dfr_ci_high`, `unmet`, `unmet_ci_low`, `unmet_ci_high`, `tc`, `tc_ci_low`, `tc_ci_high`, `sc`, `retained`, `future_exposure`, `social_cost`, `social_cost_ci_low`, `social_cost_ci_high` (float64), `n` (int64), `ci_status` (str) |
| `poa_pos.parquet` | 2 | 5,487 | 20 | `1ae4111b9dbfe70eb61eeb838390beace557b2cc6d0109a510fedc85b79a65ba` | `mechanism`, `metric_kind` (str), `poa`, `poa_std`, `poa_ci_low`, `poa_ci_high`, `pos`, `pos_std`, `pos_ci_low`, `pos_ci_high`, `absolute_gap`, `pos_gap`, `cooperation_efficiency`, `cooperation_efficiency_ci_low`, `cooperation_efficiency_ci_high`, `n_equilibria`, `pure_equilibrium_rate` (float64), `n` (int64), `n_total` (int64), `ci_status` (str) |
| `profile_payoffs.parquet` | 162 | 2,918 | 9 | `5d439d22c596681983bf12a219ab4081490fd0c23560211f1a0b4b1f2617a80b` | `mechanism`, `profile`, `hospital` (str), `expected_utility`, `std`, `ci_low`, `ci_high` (float64), `n` (int64), `ci_status` (str) |
| `equilibria.parquet` | 12 | 3,078 | 10 | `df5e53b37f535a5f75099e83132cc206dd886335beac6e8c588f22c16dea2618` | `mechanism`, `profile` (str), `equilibrium_frequency`, `strict_frequency`, `fallback_frequency`, `social_cost`, `social_cost_ci_low`, `social_cost_ci_high`, `max_regret_mean` (float64), `n` (int64) |
| `repeated_game.parquet` | 72 | 6,207 | 20 | `ea9695c4056b98a9a84c8c2a14f7d9ce1c998d8830e229a4ac5c903b2bbbb8b96` | `mechanism`, `target_choice`, `punishment_profile`, `hospital` (str), `u_T`, `u_C`, `u_P`, `u_sucker`, `u_security`, `delta_star`, `delta_star_ci_low`, `delta_star_ci_high`, `system_threshold` (float64), `valid` (bool), `pd_valid_rate`, `threshold_defined_rate`, `occurrence_rate` (float64), `n` (int64), `n_total` (int64), `ci_status` (str) |
| `replicates.parquet` | 5 | 6,247 | 18 | `7ec8c13c8242831359a5f296cf5a3e5154b50917a26bd3eae3af9de0f8c70c43` | `replicate_id` (int64), `mechanism`, `crn_draw_digest`, `omega_set_id` (str), `unmet_demand`, `demand_fulfillment_rate`, `transport_cost`, `substitution_cost`, `retained_inventory`, `future_exposure`, `social_cost` (float64), `metric_kind` (str), `poa`, `pos`, `poa_gap`, `pos_gap`, `cooperation_efficiency` (float64), `n_equilibria` (int64) |
| `sweeps.parquet` | 578 | 4,802 | 13 | `ccb35c3e669a7385a970194ecee676adb9ba22ae9ef3c44b37c578440abbe8c7` | `parameter` (str), `value` (float64), `param2` (str), `value2` (float64), `mechanism`, `metric` (str), `mean`, `std`, `ci_low`, `ci_high` (float64), `n` (int64), `ci_status`, `crn_digest` (str) |
| `baseline_snapshot.json` | — | 1,578 | — | `682d81075ba914e4b7ec47e129197185b87b424bb51c0ef09ea655881371bb9e` | Canonical JSON drift snapshot (`config_hash`, `master_seed`, `monte_carlo_draws`, `mechanisms`, `summary_metrics`, `profile_payoffs_summary`) |
| `manifest.json` | — | — | — | *(self metadata)* | Run config, SHA-256 outputs map, seed derivation metadata, dependency versions, Git commit |
| `published.json` | — | 215,558 | — | *(validated)* | `PublishedBundle` (`schema_version=1.0.0`, `core_version=0.1.0`, synthetic/clinical disclaimers, summaries; excludes raw `replicates`) |

---

## 9. Baseline Mathematical Consistency Evidence

Observed directly from `experiments/configs/baseline_sample.yaml` artifacts (`N = 0`):

- **E1 (Compatibility Matrix):** `64` donor–recipient pairs with `27` compatible pairs; all theorems `T1`–`T7` verified `True`.
- **E2 (Flow vs MILP Oracle):** `10` deterministic randomized instances across `M0`, `M1`, `M2`, `M3-pool`; `max_abs_gap = 0`, `all_matched = True`.
- **E3 / E4 / E5 (Mechanism Outcomes & Efficiency):**
  - `M0`, `M1` (headline NE), and `M2` (headline NE): `demand_fulfillment_rate = 91.29151291512915%`, `unmet_demand = 11.8`, `transport_cost = 0.0`, `substitution_cost = 0.0`, `retained_inventory = 64.3`, `future_exposure = 73.3`, `social_cost = 15465.0`.
  - `M3-pool` ($a = (1,1,1)$) and `M3-opt` ($a = (1,0,1)$): `demand_fulfillment_rate = 96.60516605166052%`, `unmet_demand = 4.6`, `transport_cost = 29.7`, `substitution_cost = 0.0`, `retained_inventory = 57.1`, `future_exposure = 79.27`, `social_cost = 8593.2`.
  - Both `M1` and `M2` admit 6 weak pure Nash equilibria (`(0,0,0)`, `(0,0,0.5)`, `(0,0.5,0)`, `(0,0.5,0.5)`, `(0,1,0)`, `(0,1,0.5)`), giving:
    $$\mathrm{PoA} = \mathrm{PoS} = \frac{15465.0}{8593.2} = \mathbf{1.799678815807848}, \qquad \text{absolute\_gap} = \text{pos\_gap} = \mathbf{6871.8}$$
    and `cooperation_efficiency = 0.0` (`n = 1`, `n_total = 1`, `ci_status = "insufficient_sample_n_lt_2"`).
- **E6 (Repeated Game):** `72` rows covering 2 mechanisms (`M1`, `M2`) × 2 targets (`full_sharing`, `social_optimum`) × 6 punishment equilibria × 3 hospitals; preserves exact Phase 5 sucker/security separations and undefined `H1`/`H3` zero-denominator flags (`n = 0`, `n_total = 1`).
- **E7 (Sensitivity Sweeps):** `578` one-at-a-time sweep rows covering `reserve_scale`, `theta`, `transport_scale`, `surge_scale`, and `eta_bar`, with baseline sweep points matching `summary.parquet` and `poa_pos.parquet` exactly.
- **Regression Continuity:** Matches all previously frozen values in Phases 1–5 verification reports and `core/tests/golden/worked_example.json`.

---

## 10. Quality Gates and Lock Checks

Executed after all edits across both workspace packages (`vitallink-core` and `vitallink-cli`):
- `uv lock --check` -> Passed (`Resolved 48 packages`)
- `uv sync --locked --package vitallink-core --package vitallink-cli --dev --offline --check` -> Passed (`Would make no changes`)
- `uv run --no-sync ruff check .` -> `All checks passed!`
- `uv run --no-sync ruff format --check .` -> All Python source and test files formatted
- `uv run --no-sync mypy` -> Strict mypy passed (`Success: no issues found`)
- `uv run --no-sync pytest -q` -> Complete core + CLI suite passed (`195 passed`)

---

## 11. Known Limitations and Assumptions

1. **Poisson Rate Assumption in MC Mode:** Configured scenario integer demands serve directly as Poisson means when `monte_carlo_draws >= 1`; real-world empirical demand fitting is intentionally excluded.
2. **`N >= 2` Partial-Recomputation Boundary:** Under `monte_carlo_draws >= 2`, `verify_run()` recomputes `E1`, `E2`, and `replicate 0` from scratch and reconstructs all `summary`/`poa_pos` statistics from `replicates.parquet`, while verifying replicates `1..N-1` and `metrics`/`profile_payoffs`/`equilibria`/`repeated_game`/`sweeps` via cryptographic SHA-256 hashes.
3. **Baseline $\lambda_s$ Tightness Under Stochastic Surges:** `baseline_sample.yaml` sets `lambda_s = 1000`; deterministic finite-$\Omega$ sweeps (`N = 0`) satisfy Model 2's shortage-first bound, whereas stochastic Poisson surges (`monte_carlo_draws >= 1` + `E7`) legitimately exceed $\lambda_s = 1000$ unless `weights.lambda_s` is raised (enforced by `_validate_shortage_first_preflight()` without clamping).
4. **Windows `spawn` Process Startup Cost & Entry Point:** Small single-replicate multiprocessing (`workers=1`) runs slightly slower (`0.82x–0.94x`) than `serial` due to ~0.7–1.5s child spawn initialization and per-worker cold caches, so `serial` remains the default; callers on Windows must use importable entry points (`vitallink`, `python -m vitallink_cli`, or `if __name__ == "__main__":`).
5. **Phase Scope Freeze:** Downstream FastAPI endpoints (`api/`, Phase 7) and frontend visualization (`frontend/`, Phase 8) are out of scope for Phase 6.
