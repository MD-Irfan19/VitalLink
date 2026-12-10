"""Stage C tests: E1-E7 runner, CIs, CRN sweeps, baseline snapshot, verify, publish, and n=5."""

from __future__ import annotations

import json
import math
from decimal import Decimal
from pathlib import Path
from typing import Any

import pyarrow as pa
import pyarrow.parquet as pq
import pytest

from vitallink_core.config import ProjectConfig, load_config
from vitallink_core.evaluation.metrics import EfficiencyGapResult, ProfileMetrics
from vitallink_core.game_theory.equilibrium import evaluate_strategic_game
from vitallink_core.mechanisms.access_rules import OpenAccess
from vitallink_core.simulation.experiments import (
    POA_POS_SCHEMA,
    REPEATED_GAME_SCHEMA,
    SUMMARY_SCHEMA,
    ArtifactFileMetadata,
    PublishedBundle,
    _aggregate_bundles,
    _ReplicateMechanismOutcome,
    _SingleReplicateBundle,
    compute_confidence_interval,
    hospital_state_from_config,
    load_manifest,
    publish_run,
    read_parquet_rows,
    run_experiment,
    verify_run,
    write_baseline_snapshot,
    write_deterministic_parquet,
    write_manifest,
)
from vitallink_core.simulation.scenarios import scenario_set_from_config
from vitallink_core.types import Weights

REPO_ROOT = Path(__file__).resolve().parents[3]
BASELINE_YAML = REPO_ROOT / "experiments" / "configs" / "baseline_sample.yaml"


def _small_mc_payload(draws: int = 3) -> dict[str, Any]:
    return {
        "experiment": {
            "name": "mc_small_e1_to_e7",
            "seed": 12345,
            "sharing_levels": [0, 0.5, 1],
            "mechanisms": ["M0", "M1", "M2", "M3-pool", "M3-opt"],
            "experiments": ["E1", "E2", "E3", "E4", "E5", "E6", "E7"],
            "oracle_instances": 4,
            "monte_carlo_draws": draws,
            "sweeps": {
                "reserve_scale": [0.0, 1.0, 2.5],
                "theta": [0.0, 1.0],
                "transport_scale": [0.5, 1.0],
                "surge_scale": [0.5, 1.5],
                "eta_bar": [0.0, 50.0],
                "grid_2d": {
                    "param1": "theta",
                    "values1": [0.0, 0.5],
                    "param2": "transport_scale",
                    "values2": [0.5, 1.0],
                },
            },
        },
        "weights": {
            "lambda_s": 1000,
            "lambda_t": 1,
            "lambda_p": 2,
            "eta_bar": 50,
            "kappa": 1,
            "theta": 0.5,
        },
        "hospitals": [
            {"id": "H1", "inventory": {"O+": 12}, "reserve": {"O+": 4}},
            {"id": "H2", "inventory": {"O+": 4}, "reserve": {"O+": 2}},
            {"id": "H3", "inventory": {"O+": 8}, "reserve": {"O+": 3}},
        ],
        "transport_costs": {
            "H1": {"H1": 0, "H2": 5, "H3": 6},
            "H2": {"H1": 5, "H2": 0, "H3": 4},
            "H3": {"H1": 6, "H2": 4, "H3": 0},
        },
        "scenarios": [
            {
                "id": "normal",
                "probability": 0.6,
                "demand": {"H1": {"O+": 6}, "H2": {"O+": 4}, "H3": {"O+": 5}},
            },
            {
                "id": "surge_h2",
                "probability": 0.4,
                "demand": {"H1": {"O+": 6}, "H2": {"O+": 12}, "H3": {"O+": 5}},
            },
        ],
    }


def test_confidence_interval_formula_n1_and_width_shrinkage() -> None:
    """Verify CI mean, ddof=1 std, N=1 insufficient guard, and N=10 > N=40 width."""
    ci1 = compute_confidence_interval([42.0])
    assert ci1.mean == 42.0
    assert ci1.std is None
    assert ci1.ci_low is None
    assert ci1.ci_high is None
    assert ci1.ci_status == "insufficient_sample_n_lt_2"

    # Hand check: [2, 4, 4, 4, 5, 5, 7, 9] -> mean=5, ddof=1 var=32/7, std=sqrt(32/7)
    obs = [2.0, 4.0, 4.0, 4.0, 5.0, 5.0, 7.0, 9.0]
    ci8 = compute_confidence_interval(obs)
    expected_std = math.sqrt(32.0 / 7.0)
    expected_half = 1.96 * expected_std / math.sqrt(8.0)
    assert ci8.mean == pytest.approx(5.0)
    assert ci8.std == pytest.approx(expected_std)
    assert ci8.ci_low == pytest.approx(5.0 - expected_half)
    assert ci8.ci_high == pytest.approx(5.0 + expected_half)

    # Larger N shrinks width on constant-variance alternating series
    small_n = [1.0, 3.0] * 5  # N=10
    large_n = [1.0, 3.0] * 25  # N=50
    ci_small = compute_confidence_interval(small_n)
    ci_large = compute_confidence_interval(large_n)
    assert ci_small.ci_high is not None and ci_small.ci_low is not None
    assert ci_large.ci_high is not None and ci_large.ci_low is not None
    width_small = ci_small.ci_high - ci_small.ci_low
    width_large = ci_large.ci_high - ci_large.ci_low
    assert width_large < width_small


def test_baseline_n3_end_to_end_reproducibility_verify_and_publish(tmp_path: Path) -> None:
    """Baseline n=3 E1-E7 produces identical Parquet/snapshot hashes, verifies, and publishes."""
    cfg = load_config(BASELINE_YAML)
    res1 = run_experiment(cfg, output_root=tmp_path, run_id="base_a")
    res2 = run_experiment(cfg, output_root=tmp_path, run_id="base_b")

    assert res1.snapshot_hash == res2.snapshot_hash
    expected_tables = {
        "compatibility.parquet": 64,
        "oracle_checks.parquet": 10,
        "summary.parquet": 35,
        "metrics.parquet": 15,
        "poa_pos.parquet": 2,
        "profile_payoffs.parquet": 162,
        "equilibria.parquet": 12,
        "repeated_game.parquet": 72,
        "replicates.parquet": 5,
        "sweeps.parquet": 578,
    }
    assert set(res1.manifest.outputs) == set(expected_tables)
    for fname, expected_rows in expected_tables.items():
        m1 = res1.manifest.outputs[fname]
        m2 = res2.manifest.outputs[fname]
        assert m1.row_count == expected_rows
        assert m1.sha256 == m2.sha256

    # Verify M1 PoA/PoS against independent Phase 4 payoff recomputation on baseline_sample.yaml
    state = hospital_state_from_config(cfg)
    omega = scenario_set_from_config(cfg)
    weights = Weights(
        lambda_t=cfg.weights.lambda_t,
        lambda_p=cfg.weights.lambda_p,
        lambda_s=cfg.weights.lambda_s,
        eta_bar=cfg.weights.eta_bar,
        kappa=cfg.weights.kappa,
        theta=cfg.weights.theta,
    )
    game_eval = evaluate_strategic_game(state, omega, OpenAccess(), weights)
    poa_rows = {r["mechanism"]: r for r in read_parquet_rows(res1.paths.table_path("poa_pos"))}
    assert poa_rows["M1"]["poa"] == pytest.approx(15465.0 / 8593.2)
    assert poa_rows["M1"]["n_equilibria"] == 6.0

    # Spot check profile_payoffs against Phase 4 PayoffTable at (0,0,0) and (1,1,1)
    pay_rows = {
        (r["mechanism"], r["profile"], r["hospital"]): r["expected_utility"]
        for r in read_parquet_rows(res1.paths.table_path("profile_payoffs"))
    }
    assert pay_rows[("M1", "0,0,0", "H1")] == float(
        game_eval.payoff_table.payoff((Decimal("0"), Decimal("0"), Decimal("0")), "H1")
    )
    assert pay_rows[("M1", "1,1,1", "H2")] == float(
        game_eval.payoff_table.payoff((Decimal("1"), Decimal("1"), Decimal("1")), "H2")
    )

    # Verification passes
    ver = verify_run("base_a", output_root=tmp_path)
    assert ver.passed is True
    assert ver.checks["recompute_E1"] is True
    assert ver.checks["recompute_replicate_0"] is True

    # Publishing produces schema-valid compact JSON matching summaries (no replicates rows)
    pub_path = publish_run("base_a", output_root=tmp_path)
    bundle = PublishedBundle.model_validate(json.loads(pub_path.read_text(encoding="utf-8")))
    assert bundle.schema_version == "1.0.0"
    assert bundle.compatibility_summary == {"total_pairs": 64, "compatible_pairs": 27}
    assert bundle.oracle_summary["max_abs_gap"] == 0
    assert len(bundle.summary) == 35
    assert "replicates" not in bundle.model_dump()

    # Corrupting a Parquet output causes verify_run to detect hash & recompute mismatch
    bad_rows = read_parquet_rows(res1.paths.table_path("summary"))
    bad_rows[0]["mean"] = bad_rows[0]["mean"] + 999.0
    write_deterministic_parquet(
        bad_rows,
        pa.schema(
            [
                ("mechanism", pa.string()),
                ("metric", pa.string()),
                ("mean", pa.float64()),
                ("std", pa.float64()),
                ("ci_low", pa.float64()),
                ("ci_high", pa.float64()),
                ("n", pa.int64()),
                ("ci_status", pa.string()),
            ]
        ),
        res1.paths.table_path("summary"),
        sort_by=("mechanism", "metric"),
    )
    ver_corrupted = verify_run("base_a", output_root=tmp_path)
    assert ver_corrupted.passed is False
    assert ver_corrupted.checks["file:summary.parquet"] is False


def test_monte_carlo_crn_reserve_scaling_and_e7_sweeps(tmp_path: Path) -> None:
    """MC replicates share CRN across mechanisms & E7 sweeps; reserve scaling keeps I fixed."""
    cfg = ProjectConfig.model_validate(_small_mc_payload(draws=3))

    # Decision 4 check: reserve_scale=2.5 exceeds H2/H3 inventory without clamping or modifying I
    scaled_state = hospital_state_from_config(cfg, reserve_scale=2.5)
    assert scaled_state.inventory == {("H1", "O+"): 12, ("H2", "O+"): 4, ("H3", "O+"): 8}
    assert scaled_state.reserve == {("H1", "O+"): 10, ("H2", "O+"): 5, ("H3", "O+"): 8}

    res = run_experiment(cfg, output_root=tmp_path, run_id="mc_run")
    rep_rows = read_parquet_rows(res.paths.table_path("replicates"))
    assert len(rep_rows) == 15  # 3 replicates * 5 mechanisms

    # Verify every mechanism in each replicate shares identical crn_draw_digest & omega_set_id
    for rep_id in range(3):
        sub = [r for r in rep_rows if r["replicate_id"] == rep_id]
        assert len({r["crn_draw_digest"] for r in sub}) == 1
        assert len({r["omega_set_id"] for r in sub}) == 1

    # CIs are estimated (n=3 >= 2)
    sum_rows = read_parquet_rows(res.paths.table_path("summary"))
    assert all(r["n"] == 3 and r["ci_status"] == "estimated" for r in sum_rows)

    # E7 includes all 5 OAT parameters and 2D grid rows with identical shared CRN digest
    sweep_rows = read_parquet_rows(res.paths.table_path("sweeps"))
    oat_params = {r["parameter"] for r in sweep_rows if r["param2"] is None}
    assert oat_params == {"reserve_scale", "theta", "transport_scale", "surge_scale", "eta_bar"}
    grid_rows = [r for r in sweep_rows if r["param2"] == "transport_scale"]
    assert len({(r["value"], r["value2"]) for r in grid_rows}) == 4
    assert len({r["crn_digest"] for r in sweep_rows}) == 1

    ver = verify_run("mc_run", output_root=tmp_path)
    assert ver.passed is True
    assert ver.checks["recompute_replicate_0"] is True


def test_five_hospital_finite_omega_completes_cleanly(tmp_path: Path) -> None:
    """Five-hospital configuration (3^5=243 profiles) executes E1,E3-E5 on finite Omega cleanly."""
    payload = {
        "experiment": {
            "name": "n5_smoke",
            "seed": 20261207,
            "sharing_levels": [0, 0.5, 1],
            "mechanisms": ["M0", "M1", "M2", "M3-pool", "M3-opt"],
            "experiments": ["E1", "E3", "E4", "E5"],
            "monte_carlo_draws": 0,
        },
        "weights": {
            "lambda_s": 1000,
            "lambda_t": 1,
            "lambda_p": 2,
            "eta_bar": 50,
            "kappa": 1,
            "theta": 0.5,
        },
        "hospitals": [
            {"id": f"H{i}", "inventory": {"O+": 12}, "reserve": {"O+": 4}} for i in range(1, 6)
        ],
        "transport_costs": {
            f"H{i}": {f"H{j}": (0 if i == j else 2) for j in range(1, 6)} for i in range(1, 6)
        },
        "scenarios": [
            {
                "id": "normal",
                "probability": 0.7,
                "demand": {f"H{i}": {"O+": 8} for i in range(1, 6)},
            },
            {
                "id": "surge_h2",
                "probability": 0.3,
                "demand": {
                    **{f"H{i}": {"O+": 8} for i in range(1, 6)},
                    "H2": {"O+": 16},
                },
            },
        ],
    }
    cfg5 = ProjectConfig.model_validate(payload)
    res5 = run_experiment(cfg5, output_root=tmp_path, run_id="n5_smoke")
    assert len(res5.manifest.strategy_profiles) == 243
    poa5 = {r["mechanism"]: r for r in read_parquet_rows(res5.paths.table_path("poa_pos"))}
    assert poa5["M1"]["poa"] >= poa5["M1"]["pos"] >= 1.0
    assert verify_run("n5_smoke", output_root=tmp_path).passed is True

    # Independent brute-force Nash check from saved profile_payoffs.parquet (243 profiles)
    payoff_rows = [
        r
        for r in read_parquet_rows(res5.paths.table_path("profile_payoffs"))
        if r["mechanism"] == "M1"
    ]
    payoffs_map: dict[tuple[str, ...], list[float]] = {}
    hospitals5 = ["H1", "H2", "H3", "H4", "H5"]
    temp_map: dict[str, dict[str, float]] = {}
    for row in payoff_rows:
        temp_map.setdefault(row["profile"], {})[row["hospital"]] = float(row["expected_utility"])
    for prof_str, h_dict in temp_map.items():
        payoffs_map[tuple(prof_str.split(","))] = [h_dict[h] for h in hospitals5]
    assert len(payoffs_map) == 243

    levels5 = ("0", "0.5", "1")
    brute_eqs: dict[str, bool] = {}
    for prof_tuple, vec in payoffs_map.items():
        is_eq = True
        is_strict = True
        for i in range(5):
            u_cur = vec[i]
            for alt in levels5:
                if alt == prof_tuple[i]:
                    continue
                alt_prof = tuple(alt if j == i else prof_tuple[j] for j in range(5))
                u_alt = payoffs_map[alt_prof][i]
                if u_alt > u_cur + 1e-9:
                    is_eq = False
                    is_strict = False
                    break
                if u_alt >= u_cur - 1e-9:
                    is_strict = False
            if not is_eq:
                break
        if is_eq:
            brute_eqs[",".join(prof_tuple)] = is_strict

    eq_rows5 = [
        r for r in read_parquet_rows(res5.paths.table_path("equilibria")) if r["mechanism"] == "M1"
    ]
    reported_eq5 = {
        r["profile"]: bool(r["strict_frequency"] == 1.0)
        for r in eq_rows5
        if r["equilibrium_frequency"] == 1.0
    }
    assert reported_eq5 == brute_eqs
    assert len(reported_eq5) >= 1


def test_verify_run_catches_tampered_poa_and_snapshot_with_rewritten_hashes(
    tmp_path: Path,
) -> None:
    """verify_run detects math tampering even when Parquet and manifest hashes are updated."""
    cfg = load_config(BASELINE_YAML)
    res = run_experiment(cfg, output_root=tmp_path, run_id="tamper_n0")

    ver_clean = verify_run("tamper_n0", output_root=tmp_path)
    assert ver_clean.passed is True
    assert ver_clean.checks["recompute:poa_pos"] is True
    assert ver_clean.checks["recompute:snapshot"] is True
    assert set(ver_clean.hash_verified_artifacts) == set(res.manifest.outputs) | {
        "baseline_snapshot.json"
    }
    assert set(ver_clean.recomputed_artifacts) == set(res.manifest.outputs) | {
        "baseline_snapshot.json"
    }
    assert "full mathematical recomputation" in ver_clean.verified_scope

    # Tamper poa_pos.parquet AND rewrite manifest SHA-256 hash & row_count consistently
    poa_rows = read_parquet_rows(res.paths.table_path("poa_pos"))
    poa_rows[0]["poa"] = 999.0
    new_digest = write_deterministic_parquet(
        poa_rows, POA_POS_SCHEMA, res.paths.table_path("poa_pos"), sort_by=("mechanism",)
    )
    manifest = load_manifest(res.paths.manifest_path)
    manifest.outputs["poa_pos.parquet"].sha256 = new_digest
    manifest.outputs["poa_pos.parquet"].row_count = len(poa_rows)
    write_manifest(manifest, res.paths.manifest_path)

    ver_tampered = verify_run("tamper_n0", output_root=tmp_path)
    assert ver_tampered.passed is False
    assert ver_tampered.checks["file:poa_pos.parquet"] is True
    assert ver_tampered.checks["recompute:poa_pos"] is False
    assert any("poa_pos.parquet" in f and "999.0" in f for f in ver_tampered.failures)

    # Also test baseline_snapshot.json tampering with matching rewritten manifest snapshot hash
    res_snap = run_experiment(cfg, output_root=tmp_path, run_id="tamper_snap")
    snap = res_snap.snapshot.model_copy(deep=True)
    snap.summary_metrics["M1"]["unmet_demand"] = 999.0
    snap_digest = write_baseline_snapshot(snap, res_snap.paths.snapshot_path)
    manifest2 = load_manifest(res_snap.paths.manifest_path)
    manifest2.baseline_snapshot_hash = snap_digest
    write_manifest(manifest2, res_snap.paths.manifest_path)

    ver_snap = verify_run("tamper_snap", output_root=tmp_path)
    assert ver_snap.passed is False
    assert ver_snap.checks["snapshot_hash"] is True
    assert ver_snap.checks["recompute:snapshot"] is False


def test_verify_run_n1_and_n_ge_2_verification_scopes_and_cIs(tmp_path: Path) -> None:
    """N=1 produces insufficient CIs & full recompute; N>=2 reports honest partial scope."""
    cfg1 = ProjectConfig.model_validate(_small_mc_payload(draws=1))
    res1 = run_experiment(cfg1, output_root=tmp_path, run_id="mc_n1")
    sum1 = read_parquet_rows(res1.paths.table_path("summary"))
    assert all(
        r["n"] == 1
        and r["std"] is None
        and r["ci_low"] is None
        and r["ci_high"] is None
        and r["ci_status"] == "insufficient_sample_n_lt_2"
        for r in sum1
    )
    poa1 = read_parquet_rows(res1.paths.table_path("poa_pos"))
    assert all(r["ci_status"] == "insufficient_sample_n_lt_2" and r["n_total"] == 1 for r in poa1)

    ver1 = verify_run("mc_n1", output_root=tmp_path)
    assert ver1.passed is True
    assert "N=1 sampled CRN" in ver1.verified_scope
    assert "sweeps.parquet" in ver1.recomputed_artifacts

    # N=3 explicit subset verification scope (must NOT claim sweeps or replicates 1..2 recomputed)
    cfg3 = ProjectConfig.model_validate(_small_mc_payload(draws=3))
    run_experiment(cfg3, output_root=tmp_path, run_id="mc_n3")
    ver3 = verify_run("mc_n3", output_root=tmp_path)
    assert ver3.passed is True
    assert ver3.checks["recompute:compatibility"] is True
    assert ver3.checks["recompute:oracle_checks"] is True
    assert ver3.checks["recompute_replicate_0"] is True
    assert ver3.checks["consistency:replicate_aggregates"] is True
    assert ver3.checks["consistency:snapshot"] is True
    assert "replicates.parquet rows 1..2" in ver3.verified_scope
    assert "hash-verified only" in ver3.verified_scope
    assert "sweeps.parquet" not in ver3.recomputed_artifacts
    assert "sweeps.parquet" in ver3.hash_verified_artifacts


def test_selective_experiment_execution_scoping(tmp_path: Path) -> None:
    """Selecting specific experiments emits strictly the requested outputs & mechanisms."""
    base = load_config(BASELINE_YAML).model_dump(mode="python")

    # E1-only
    p_e1 = {**base, "experiment": {**base["experiment"], "experiments": ["E1"]}}
    r_e1 = run_experiment(ProjectConfig.model_validate(p_e1), output_root=tmp_path, run_id="sel_e1")
    assert set(r_e1.manifest.outputs) == {"compatibility.parquet"}
    assert r_e1.snapshot.mechanisms == []
    assert verify_run("sel_e1", output_root=tmp_path).passed is True

    # E3-only: strictly M1, NO M0/M2/M3 and NO poa_pos/E4/E6/E7 leakage
    p_e3 = {**base, "experiment": {**base["experiment"], "experiments": ["E3"]}}
    r_e3 = run_experiment(ProjectConfig.model_validate(p_e3), output_root=tmp_path, run_id="sel_e3")
    assert set(r_e3.manifest.outputs) == {
        "summary.parquet",
        "metrics.parquet",
        "replicates.parquet",
        "profile_payoffs.parquet",
        "equilibria.parquet",
    }
    assert r_e3.snapshot.mechanisms == ["M1"]
    for tname in ("summary", "metrics", "replicates", "profile_payoffs", "equilibria"):
        rows = read_parquet_rows(r_e3.paths.table_path(tname))
        assert {r["mechanism"] for r in rows} == {"M1"}
    assert verify_run("sel_e3", output_root=tmp_path).passed is True

    # E3 + E5: M1 only plus poa_pos (M1 only)
    p_e35 = {**base, "experiment": {**base["experiment"], "experiments": ["E3", "E5"]}}
    r_e35 = run_experiment(
        ProjectConfig.model_validate(p_e35), output_root=tmp_path, run_id="sel_e35"
    )
    assert set(r_e35.manifest.outputs) == {
        "summary.parquet",
        "metrics.parquet",
        "replicates.parquet",
        "profile_payoffs.parquet",
        "equilibria.parquet",
        "poa_pos.parquet",
    }
    poa35 = read_parquet_rows(r_e35.paths.table_path("poa_pos"))
    assert [r["mechanism"] for r in poa35] == ["M1"]
    assert verify_run("sel_e35", output_root=tmp_path).passed is True

    # Combined E1 + E3 + E4 + E5: full configured mechanisms, excludes oracle/RG/sweeps
    p_comb = {
        **base,
        "experiment": {**base["experiment"], "experiments": ["E1", "E3", "E4", "E5"]},
    }
    r_comb = run_experiment(
        ProjectConfig.model_validate(p_comb), output_root=tmp_path, run_id="sel_comb"
    )
    assert set(r_comb.manifest.outputs) == {
        "compatibility.parquet",
        "summary.parquet",
        "metrics.parquet",
        "replicates.parquet",
        "profile_payoffs.parquet",
        "equilibria.parquet",
        "poa_pos.parquet",
    }
    assert verify_run("sel_comb", output_root=tmp_path).passed is True


def test_baseline_e7_point_and_weighted_scenario_metrics_match_summary(tmp_path: Path) -> None:
    """E7 baseline sweep points and weighted scenario metrics match summary & poa_pos."""
    cfg = load_config(BASELINE_YAML)
    res = run_experiment(cfg, output_root=tmp_path, run_id="parity_check")

    summary_map = {
        (r["mechanism"], r["metric"]): r["mean"]
        for r in read_parquet_rows(res.paths.table_path("summary"))
    }
    poa_map = {r["mechanism"]: r for r in read_parquet_rows(res.paths.table_path("poa_pos"))}
    sweep_rows = [
        r for r in read_parquet_rows(res.paths.table_path("sweeps")) if r["param2"] is None
    ]

    baseline_points = [
        ("reserve_scale", 1.0),
        ("theta", 0.5),
        ("transport_scale", 1.0),
        ("surge_scale", 1.0),
        ("eta_bar", 50.0),
    ]
    for param, base_val in baseline_points:
        p_rows = [r for r in sweep_rows if r["parameter"] == param and r["value"] == base_val]
        assert len(p_rows) > 0
        for row in p_rows:
            mech = row["mechanism"]
            metric = row["metric"]
            if metric in ("poa", "pos"):
                assert row["mean"] == pytest.approx(poa_map[mech][metric], rel=1e-12, abs=1e-12)
            else:
                assert row["mean"] == pytest.approx(
                    summary_map[(mech, metric)], rel=1e-12, abs=1e-12
                )

    # Check weighted scenario metrics sum to summary metrics:
    # additive quantities use probability weights P(omega); DFR uses P(omega) * demand(omega).
    prob_by_scen = {s.id: s.probability for s in cfg.scenarios}
    demand_by_scen = {
        s.id: sum(qty for gmap in s.demand.values() for qty in gmap.values()) for s in cfg.scenarios
    }
    expected_total_demand = sum(prob_by_scen[sid] * demand_by_scen[sid] for sid in prob_by_scen)
    metrics_rows = read_parquet_rows(res.paths.table_path("metrics"))
    additive_cols = (
        ("unmet", "unmet_demand"),
        ("tc", "transport_cost"),
        ("sc", "substitution_cost"),
        ("retained", "retained_inventory"),
        ("future_exposure", "future_exposure"),
        ("social_cost", "social_cost"),
    )
    for mech in cfg.experiment.mechanisms:
        m_scen = [r for r in metrics_rows if r["mechanism"] == mech]
        for s_col, sum_col in additive_cols:
            weighted_sum = sum(prob_by_scen[r["scenario_id"]] * r[s_col] for r in m_scen)
            assert weighted_sum == pytest.approx(summary_map[(mech, sum_col)], rel=1e-9, abs=1e-9)
        demand_weighted_dfr = (
            sum(
                prob_by_scen[r["scenario_id"]] * demand_by_scen[r["scenario_id"]] * r["dfr"]
                for r in m_scen
            )
            / expected_total_demand
        )
        assert demand_weighted_dfr == pytest.approx(
            summary_map[(mech, "demand_fulfillment_rate")], rel=1e-9, abs=1e-9
        )


def test_defined_sample_count_semantics_with_conditional_none_metrics(tmp_path: Path) -> None:
    """poa_pos.n and repeated_game.n count defined observations; n_total tracks total count."""
    cfg = load_config(BASELINE_YAML)
    res = run_experiment(cfg, output_root=tmp_path, run_id="rg_counts")
    rg_rows = read_parquet_rows(res.paths.table_path("repeated_game"))
    for row in rg_rows:
        assert row["n_total"] == 1
        if row["delta_star"] is None:
            assert row["n"] == 0
            assert row["ci_status"] == "insufficient_sample_n_lt_2"
        else:
            assert row["n"] == 1
            assert row["ci_status"] == "insufficient_sample_n_lt_2"

    # Synthetic 3-replicate aggregation with 2 defined PoA draws and 1 no-NE (None) draw
    base_metrics = ProfileMetrics(
        total_demand=Decimal("25"),
        demand_fulfillment_rate=Decimal("0.8"),
        unmet_demand=Decimal("5"),
        transport_cost=Decimal("10"),
        substitution_cost=Decimal("0"),
        retained_inventory=Decimal("3"),
        future_exposure=Decimal("2"),
        social_cost=Decimal("5110"),
    )
    eff_defined = EfficiencyGapResult(
        poa=Decimal("1.5"),
        pos=Decimal("1.2"),
        poa_gap=Decimal("1000"),
        pos_gap=Decimal("500"),
        metric_kind="ratio",
        has_pure_equilibrium=True,
        worst_equilibrium_profile=(Decimal("0"),),
        best_equilibrium_profile=(Decimal("0"),),
        social_optimum_profile=(Decimal("1"),),
        worst_equilibrium_cost=Decimal("3000"),
        best_equilibrium_cost=Decimal("2400"),
        social_optimum_cost=Decimal("2000"),
    )
    eff_none = EfficiencyGapResult(
        poa=None,
        pos=None,
        poa_gap=None,
        pos_gap=None,
        metric_kind="epsilon_fallback_ratio",
        has_pure_equilibrium=False,
        worst_equilibrium_profile=None,
        best_equilibrium_profile=None,
        social_optimum_profile=(Decimal("1"),),
        worst_equilibrium_cost=None,
        best_equilibrium_cost=None,
        social_optimum_cost=Decimal("2000"),
    )
    bundles = [
        _SingleReplicateBundle(
            replicate_id=idx,
            crn_draw_digest=f"d{idx}",
            omega_set_id="om",
            mechanism_outcomes={
                "M1": _ReplicateMechanismOutcome(
                    mechanism="M1",
                    headline_profile=(Decimal("0"),),
                    headline_metrics=base_metrics,
                    scenario_metrics={"normal": base_metrics},
                    efficiency=eff_none if idx == 1 else eff_defined,
                    cooperation_efficiency=None,
                    n_equilibria=0 if idx == 1 else 1,
                    strict_equilibria=0,
                    weak_equilibria=0 if idx == 1 else 1,
                )
            },
            profile_payoffs={},
            equilibrium_records={},
            repeated_game_rows=[],
            cache_hits=0,
            cache_misses=0,
        )
        for idx in range(3)
    ]
    agg_mixed = _aggregate_bundles(bundles, ("M1",))
    poa_mixed = agg_mixed["poa_pos"][0]
    assert poa_mixed["n"] == 2
    assert poa_mixed["n_total"] == 3
    assert poa_mixed["ci_status"] == "estimated"

    # All-None case -> n=0, n_total=2, insufficient_sample_n_lt_2
    bundles_all_none = [bundles[1], bundles[1]]
    agg_none = _aggregate_bundles(bundles_all_none, ("M1",))
    assert agg_none["poa_pos"][0]["n"] == 0
    assert agg_none["poa_pos"][0]["n_total"] == 2
    assert agg_none["poa_pos"][0]["ci_status"] == "insufficient_sample_n_lt_2"


def test_verify_run_mandatory_artifact_set_and_snapshot_integrity_across_n(
    tmp_path: Path,
) -> None:
    """Missing/extra outputs and missing/null/tampered snapshots fail for N=0, N=1, and N>=2."""
    # N=0 missing & null baseline_snapshot_hash
    cfg0 = load_config(BASELINE_YAML)
    res0 = run_experiment(cfg0, output_root=tmp_path, run_id="c3_n0")
    m0 = load_manifest(res0.paths.manifest_path)
    m0.baseline_snapshot_hash = None
    write_manifest(m0, res0.paths.manifest_path)
    v_null = verify_run("c3_n0", output_root=tmp_path)
    assert v_null.passed is False
    assert v_null.checks["snapshot_hash"] is False

    res0_del = run_experiment(cfg0, output_root=tmp_path, run_id="c3_n0_del")
    res0_del.paths.snapshot_path.unlink()
    v_snap_miss = verify_run("c3_n0_del", output_root=tmp_path)
    assert v_snap_miss.passed is False
    assert v_snap_miss.checks["snapshot_hash"] is False
    assert v_snap_miss.checks["recompute:snapshot"] is False

    # N=0 extra unexpected file on disk + manifest
    cfg_e1 = ProjectConfig.model_validate(
        {
            **cfg0.model_dump(mode="python"),
            "experiment": {**cfg0.model_dump(mode="python")["experiment"], "experiments": ["E1"]},
        }
    )
    res_e1 = run_experiment(cfg_e1, output_root=tmp_path, run_id="c3_n0_extra")
    extra_digest = write_deterministic_parquet(
        [
            {
                "mechanism": "M1",
                "metric": "x",
                "mean": 1.0,
                "std": None,
                "ci_low": None,
                "ci_high": None,
                "n": 1,
                "ci_status": "insufficient_sample_n_lt_2",
            }
        ],
        SUMMARY_SCHEMA,
        res_e1.paths.table_path("summary"),
        sort_by=("mechanism", "metric"),
    )
    m_ex = load_manifest(res_e1.paths.manifest_path)
    m_ex.outputs["summary.parquet"] = ArtifactFileMetadata(
        filename="summary.parquet", sha256=extra_digest, row_count=1
    )
    write_manifest(m_ex, res_e1.paths.manifest_path)
    v_ex = verify_run("c3_n0_extra", output_root=tmp_path)
    assert v_ex.passed is False
    assert v_ex.checks["unexpected_outputs"] is False

    # N=1 delete required table from both disk and manifest
    cfg1 = ProjectConfig.model_validate(_small_mc_payload(draws=1))
    res1 = run_experiment(cfg1, output_root=tmp_path, run_id="c3_n1_miss")
    m1 = load_manifest(res1.paths.manifest_path)
    m1.outputs.pop("poa_pos.parquet")
    res1.paths.table_path("poa_pos").unlink()
    write_manifest(m1, res1.paths.manifest_path)
    v1_miss = verify_run("c3_n1_miss", output_root=tmp_path)
    assert v1_miss.passed is False
    assert v1_miss.checks["missing_outputs"] is False

    # N=2 delete required outputs from BOTH disk and manifest + null snapshot hash + stray disk file
    cfg2 = ProjectConfig.model_validate(_small_mc_payload(draws=2))
    res2 = run_experiment(cfg2, output_root=tmp_path, run_id="c3_n2_miss")
    m2 = load_manifest(res2.paths.manifest_path)
    for fn in ("replicates.parquet", "poa_pos.parquet", "compatibility.parquet"):
        m2.outputs.pop(fn)
        (res2.paths.run_dir / fn).unlink()
    m2.baseline_snapshot_hash = None
    write_manifest(m2, res2.paths.manifest_path)
    v2_miss = verify_run("c3_n2_miss", output_root=tmp_path)
    assert v2_miss.passed is False
    assert v2_miss.checks["missing_outputs"] is False
    assert v2_miss.checks["snapshot_hash"] is False

    res2_extra = run_experiment(cfg2, output_root=tmp_path, run_id="c3_n2_extra")
    write_deterministic_parquet(
        [],
        SUMMARY_SCHEMA,
        res2_extra.paths.run_dir / "bogus.parquet",
        sort_by=("mechanism", "metric"),
    )
    v2_extra = verify_run("c3_n2_extra", output_root=tmp_path)
    assert v2_extra.passed is False
    assert v2_extra.checks["unexpected_outputs"] is False


def test_verify_run_n_ge_2_complete_aggregate_snapshot_and_scope_reporting(
    tmp_path: Path,
) -> None:
    """N>=2 rejects tampered CI/n/E1/E2/snapshot fields and reports full hash-only scope."""
    cfg3 = ProjectConfig.model_validate(_small_mc_payload(draws=3))

    # Clean N=3 scope explicitly lists replicate rows 1..2 and every hash-verified derived table
    run_experiment(cfg3, output_root=tmp_path, run_id="c3_n3_clean")
    v_clean = verify_run("c3_n3_clean", output_root=tmp_path)
    assert v_clean.passed is True
    for expected_token in (
        "replicates.parquet rows 1..2",
        "metrics.parquet",
        "profile_payoffs.parquet",
        "equilibria.parquet",
        "repeated_game.parquet",
        "sweeps.parquet",
    ):
        assert expected_token in v_clean.verified_scope
    assert set(v_clean.recomputed_artifacts) == {
        "compatibility.parquet",
        "oracle_checks.parquet",
        "replicates.parquet[replicate_id=0]",
    }

    # Tamper poa_pos std / ci_low / n / absolute_gap with updated manifest hash
    res_p = run_experiment(cfg3, output_root=tmp_path, run_id="c3_n3_poa")
    poa_rows = read_parquet_rows(res_p.paths.table_path("poa_pos"))
    poa_rows[0]["poa_std"] = 999.0
    poa_rows[0]["poa_ci_low"] = -999.0
    poa_rows[0]["n"] = 999
    poa_rows[0]["absolute_gap"] = 999.0
    poa_digest = write_deterministic_parquet(
        poa_rows, POA_POS_SCHEMA, res_p.paths.table_path("poa_pos"), sort_by=("mechanism",)
    )
    mp = load_manifest(res_p.paths.manifest_path)
    mp.outputs["poa_pos.parquet"].sha256 = poa_digest
    write_manifest(mp, res_p.paths.manifest_path)
    vp = verify_run("c3_n3_poa", output_root=tmp_path)
    assert vp.passed is False
    assert vp.checks["consistency:replicate_aggregates"] is False

    # Tamper summary std / ci_low / ci_status with updated manifest hash
    res_s = run_experiment(cfg3, output_root=tmp_path, run_id="c3_n3_sum")
    sum_rows = read_parquet_rows(res_s.paths.table_path("summary"))
    sum_rows[0]["std"] = 999.0
    sum_rows[0]["ci_low"] = -999.0
    sum_rows[0]["ci_status"] = "insufficient_sample_n_lt_2"
    sum_digest = write_deterministic_parquet(
        sum_rows, SUMMARY_SCHEMA, res_s.paths.table_path("summary"), sort_by=("mechanism", "metric")
    )
    ms = load_manifest(res_s.paths.manifest_path)
    ms.outputs["summary.parquet"].sha256 = sum_digest
    write_manifest(ms, res_s.paths.manifest_path)
    vs = verify_run("c3_n3_sum", output_root=tmp_path)
    assert vs.passed is False
    assert vs.checks["consistency:replicate_aggregates"] is False

    # Tamper snapshot E1, E2, and mechanisms with updated manifest snapshot hash
    res_e = run_experiment(cfg3, output_root=tmp_path, run_id="c3_n3_snap")
    bad_snap = res_e.snapshot.model_copy(deep=True)
    bad_snap.summary_metrics["E1"]["true_pair_count"] = 64
    bad_snap.summary_metrics["E2"]["max_abs_gap"] = 1
    bad_snap.mechanisms = ["M1"]
    bad_digest = write_baseline_snapshot(bad_snap, res_e.paths.snapshot_path)
    me = load_manifest(res_e.paths.manifest_path)
    me.baseline_snapshot_hash = bad_digest
    write_manifest(me, res_e.paths.manifest_path)
    ve = verify_run("c3_n3_snap", output_root=tmp_path)
    assert ve.passed is False
    assert ve.checks["consistency:snapshot"] is False


def test_e7_shortage_first_preflight_rejects_underweighted_config_without_clamping(
    tmp_path: Path,
) -> None:
    """Shortage-first violations under E7 + MC fail fast without clamping lambda_s."""
    base_data = load_config(BASELINE_YAML).model_dump(mode="python")

    # Under baseline_sample.yaml lambda_s=1000 + monte_carlo_draws=2 + E7, transport_scale=2.0
    # and surge_scale=1.5 legitimately exceed lambda_s=1000 and must reject pre-execution.
    bad_cfg = ProjectConfig.model_validate(
        {
            **base_data,
            "experiment": {**base_data["experiment"], "monte_carlo_draws": 2},
        }
    )
    with pytest.raises(ValueError, match="shortage-first bound"):
        run_experiment(bad_cfg, output_root=tmp_path, run_id="e7_preflight_fail")
    assert not (tmp_path / "e7_preflight_fail").exists()

    # Raising weights.lambda_s cleanly above the bound resolves the sweep without clamping.
    ok_cfg = ProjectConfig.model_validate(
        {
            **base_data,
            "experiment": {
                **base_data["experiment"],
                "experiments": ["E7"],
                "monte_carlo_draws": 2,
            },
            "weights": {**base_data["weights"], "lambda_s": 2500},
        }
    )
    res_ok = run_experiment(ok_cfg, output_root=tmp_path, run_id="e7_preflight_ok")
    assert verify_run("e7_preflight_ok", output_root=tmp_path).passed is True
    assert len(read_parquet_rows(res_ok.paths.table_path("sweeps"))) > 0


def test_e6_no_pure_equilibria_emits_empty_repeated_game_parquet_and_verifies(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """When E6 finds no pure equilibria, repeated_game.parquet is emitted empty and verifies."""
    monkeypatch.setattr(
        "vitallink_core.game_theory.equilibrium.find_pure_nash",
        lambda *args, **kwargs: (),
    )
    monkeypatch.setattr(
        "vitallink_core.game_theory.repeated_game.find_pure_nash",
        lambda *args, **kwargs: (),
    )

    for draws, run_name in ((0, "e6_empty_n0"), (2, "e6_empty_n2")):
        payload = {
            **_small_mc_payload(draws=draws),
            "experiment": {
                "name": f"e6_empty_{draws}",
                "seed": 123,
                "sharing_levels": [0, 0.5, 1],
                "mechanisms": ["M1"],
                "experiments": ["E6"],
                "monte_carlo_draws": draws,
            },
        }
        cfg = ProjectConfig.model_validate(payload)
        res = run_experiment(cfg, output_root=tmp_path, run_id=run_name)

        rg_path = res.paths.table_path("repeated_game")
        assert rg_path.exists()
        assert "repeated_game.parquet" in res.manifest.outputs
        assert res.manifest.outputs["repeated_game.parquet"].row_count == 0
        assert read_parquet_rows(rg_path) == []
        assert pq.read_schema(rg_path) == REPEATED_GAME_SCHEMA

        ver = verify_run(run_name, output_root=tmp_path)
        assert ver.passed is True


def test_e7_m0_only_shortage_first_preflight_rejects_before_creating_run_dir(
    tmp_path: Path,
) -> None:
    """E7 with mechanisms=['M0'] enforces NoSharing shortage-first preflight before mkdir."""
    payload: dict[str, Any] = {
        "experiment": {
            "name": "m0_e7_preflight",
            "seed": 42,
            "sharing_levels": [0, 0.5, 1],
            "mechanisms": ["M0"],
            "experiments": ["E7"],
            "monte_carlo_draws": 0,
            "sweeps": {
                "reserve_scale": [1.0],
                "theta": [0.5],
                "transport_scale": [1.0],
                "surge_scale": [1.5],
                "eta_bar": [0.0],
            },
        },
        "weights": {
            "lambda_s": 10,
            "lambda_t": 1,
            "lambda_p": 5,
            "eta_bar": 0,
            "kappa": 2,
            "theta": 0.5,
        },
        "hospitals": [
            {"id": "H1", "inventory": {"O-": 2}, "reserve": {"O-": 0}},
            {"id": "H2", "inventory": {"O+": 2}, "reserve": {"O+": 0}},
            {"id": "H3", "inventory": {"O+": 2}, "reserve": {"O+": 0}},
        ],
        "transport_costs": {
            "H1": {"H1": 0, "H2": 5, "H3": 5},
            "H2": {"H1": 5, "H2": 0, "H3": 5},
            "H3": {"H1": 5, "H2": 5, "H3": 0},
        },
        "scenarios": [
            {
                "id": "normal",
                "probability": 1.0,
                # Local residual demand = 4 -> M0 bound: 4 * (5 * 6) + 1 = 121 > 10
                "demand": {"H1": {"AB+": 6}},
            }
        ],
    }

    bad_cfg = ProjectConfig.model_validate(payload)
    with pytest.raises(ValueError, match="shortage-first bound"):
        run_experiment(bad_cfg, output_root=tmp_path, run_id="m0_e7_fail")
    assert not (tmp_path / "m0_e7_fail").exists()

    # Sufficient lambda_s succeeds without clamping
    ok_payload = {
        **payload,
        "weights": {**payload["weights"], "lambda_s": 500},
    }
    ok_cfg = ProjectConfig.model_validate(ok_payload)
    res_ok = run_experiment(ok_cfg, output_root=tmp_path, run_id="m0_e7_ok")
    assert verify_run("m0_e7_ok", output_root=tmp_path).passed is True
    assert len(read_parquet_rows(res_ok.paths.table_path("sweeps"))) > 0
