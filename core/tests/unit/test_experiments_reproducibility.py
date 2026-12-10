"""Stage B tests: RNG derivation, CRN inverse-CDF coupling, Parquet determinism, and artifacts."""

from __future__ import annotations

from datetime import UTC, datetime
from pathlib import Path

import numpy as np
import pyarrow as pa
import pytest
from scipy.stats import poisson

from vitallink_core.config import load_config
from vitallink_core.simulation.experiments import (
    ARTIFACT_SCHEMA_VERSION,
    BaselineSnapshot,
    RunManifest,
    build_run_paths,
    canonical_config_hash,
    collect_dependency_versions,
    create_run_directory,
    derive_replicate_seed,
    draw_replicate_uniforms,
    load_manifest,
    make_replicate_rng,
    make_run_id,
    poisson_inverse_cdf,
    prepare_mc_replicates,
    read_parquet_rows,
    sample_replicate_scenario_set,
    write_baseline_snapshot,
    write_deterministic_parquet,
    write_manifest,
)

REPO_ROOT = Path(__file__).resolve().parents[3]
BASELINE_YAML = REPO_ROOT / "experiments" / "configs" / "baseline_sample.yaml"


def test_seed_derivation_and_rng_order_independence() -> None:
    """Replicate RNG streams depend strictly on (master_seed, replicate_id), not call order."""
    rng_a0 = make_replicate_rng(20261207, 0)
    rng_b3 = make_replicate_rng(20261207, 3)
    rng_a3 = make_replicate_rng(20261207, 3)
    rng_b0 = make_replicate_rng(20261207, 0)

    assert np.array_equal(rng_a0.random(8), rng_b0.random(8))
    assert np.array_equal(rng_b3.random(8), rng_a3.random(8))
    assert not np.array_equal(
        make_replicate_rng(20261207, 0).random(8),
        make_replicate_rng(20261207, 1).random(8),
    )

    for bad in (-1, True, False, "2026"):
        with pytest.raises(ValueError):
            derive_replicate_seed(bad, 0)  # type: ignore[arg-type]
        with pytest.raises(ValueError):
            derive_replicate_seed(0, bad)  # type: ignore[arg-type]


def test_poisson_inverse_cdf_matches_scipy_and_preserves_monotone_coupling() -> None:
    """Inverse-CDF matches scipy CDF intervals and preserves monotone rate coupling."""
    assert poisson_inverse_cdf(0.0, 0.0) == 0
    assert poisson_inverse_cdf(0.9999, 0.0) == 0
    assert poisson_inverse_cdf(0.0, 5.0) == 0

    for rate in (0.1, 0.5, 1.0, 10.0, 50.0, 200.0, 200.1, 699.0, 700.0, 701.0, 1000.0, 10000.0):
        for u in (
            0.0,
            1e-300,
            1e-12,
            0.001,
            0.25,
            0.5,
            0.75,
            0.99,
            1.0 - 1e-12,
            1.0 - 1e-15,
            float(np.nextafter(1.0, 0.0)),
        ):
            got = poisson_inverse_cdf(u, rate)
            if u == 0.0:
                assert got == 0
                continue
            expected_cdf = float(poisson.cdf(got, rate))
            prev_cdf = 0.0 if got == 0 else float(poisson.cdf(got - 1, rate))
            # Exact Decimal quantile satisfies prev_cdf <= u < cdf (allowing float64 cdf roundoff)
            assert prev_cdf <= u + 1e-15
            assert u < expected_cdf or expected_cdf >= 1.0 - 1e-15

    # Explicit 700/701 boundary checks and rate monotonicity under extreme tails
    boundary_rates = (0.0, 0.1, 1.0, 10.0, 100.0, 200.0, 200.1, 699.0, 700.0, 700.1, 701.0, 1000.0)
    extreme_us = (
        0.0,
        1e-300,
        1e-45,
        1e-12,
        0.5,
        1.0 - 1e-12,
        1.0 - 1e-15,
        float(np.nextafter(1.0, 0.0)),
    )
    for u in extreme_us:
        vals = [poisson_inverse_cdf(float(u), r) for r in boundary_rates]
        assert all(vals[i] <= vals[i + 1] for i in range(len(vals) - 1))

    for r in boundary_rates:
        u_vals = [poisson_inverse_cdf(float(u), r) for u in extreme_us]
        assert all(u_vals[i] <= u_vals[i + 1] for i in range(len(u_vals) - 1))

    for bad_u in (-0.01, 1.0, 1.5, float("nan"), True):
        with pytest.raises(ValueError):
            poisson_inverse_cdf(bad_u, 5.0)


def test_shared_uniform_crn_across_rate_sweeps_and_zero_draws_mode() -> None:
    """Shared replicate uniforms couple surge sweeps monotonically and draws=0 uses finite Omega."""
    cfg_zero = load_config(BASELINE_YAML)
    reps_zero = prepare_mc_replicates(cfg_zero)
    assert len(reps_zero) == 1
    assert reps_zero[0].is_sampled is False
    assert reps_zero[0].uniforms is None
    assert [ns.id for ns in reps_zero[0].scenario_set.scenarios] == [
        "normal",
        "surge_h2",
        "surge_o_neg",
    ]

    mc_data = cfg_zero.model_dump(mode="python")
    mc_data["experiment"]["monte_carlo_draws"] = 4
    cfg_mc = cfg_zero.model_validate(mc_data)
    reps_mc_1 = prepare_mc_replicates(cfg_mc)
    reps_mc_2 = prepare_mc_replicates(cfg_mc)
    assert len(reps_mc_1) == 4
    assert all(r.is_sampled for r in reps_mc_1)
    assert [r.scenario_set.omega_set_id for r in reps_mc_1] == [
        r.scenario_set.omega_set_id for r in reps_mc_2
    ]

    # Compare two E7 surge multiplier values using identical ReplicateUniforms (CRN)
    u0 = draw_replicate_uniforms(cfg_mc, 0)
    low_surge = sample_replicate_scenario_set(cfg_mc, u0, scenario_multipliers={"surge_h2": 1.0})
    high_surge = sample_replicate_scenario_set(cfg_mc, u0, scenario_multipliers={"surge_h2": 2.0})

    low_by_id = low_surge.by_id()
    high_by_id = high_surge.by_id()

    # Unaffected scenarios remain bit-for-bit identical under common uniforms
    assert low_by_id["normal"].scenario.demand == high_by_id["normal"].scenario.demand
    assert low_by_id["surge_o_neg"].scenario.demand == high_by_id["surge_o_neg"].scenario.demand

    # Swept scenario preserves ID/probability and satisfies cellwise monotone coupling
    assert low_by_id["surge_h2"].scenario.probability == high_by_id["surge_h2"].scenario.probability
    all_keys = set(low_by_id["surge_h2"].scenario.demand) | set(
        high_by_id["surge_h2"].scenario.demand
    )
    for key in all_keys:
        assert low_by_id["surge_h2"].scenario.demand.get(key, 0) <= high_by_id[
            "surge_h2"
        ].scenario.demand.get(key, 0)


def test_deterministic_parquet_hashes_and_artifact_conventions(tmp_path: Path) -> None:
    """Permuted row order writes identical Parquet SHA-256; run dir prevents silent overwrite."""
    schema = pa.schema(
        [
            ("mechanism", pa.string()),
            ("replicate_id", pa.int64()),
            ("mean", pa.float64()),
            ("valid", pa.bool_()),
        ]
    )
    rows_order_1 = [
        {"mechanism": "M1", "replicate_id": 1, "mean": 12.5, "valid": True},
        {"mechanism": "M0", "replicate_id": 0, "mean": 15.0, "valid": False},
        {"mechanism": "M1", "replicate_id": 0, "mean": 10.0, "valid": True},
    ]
    rows_order_2 = [rows_order_1[2], rows_order_1[0], rows_order_1[1]]

    p1 = tmp_path / "run1.parquet"
    p2 = tmp_path / "run2.parquet"
    h1 = write_deterministic_parquet(
        rows_order_1, schema, p1, sort_by=("mechanism", "replicate_id")
    )
    h2 = write_deterministic_parquet(
        rows_order_2, schema, p2, sort_by=("mechanism", "replicate_id")
    )
    assert h1 == h2

    loaded = read_parquet_rows(p1)
    assert [r["mechanism"] for r in loaded] == ["M0", "M1", "M1"]
    assert [r["replicate_id"] for r in loaded] == [0, 0, 1]

    cfg = load_config(BASELINE_YAML)
    cfg_hash = canonical_config_hash(cfg)
    assert len(cfg_hash) == 64

    run_id = make_run_id(
        cfg, config_hash=cfg_hash, timestamp=datetime(2026, 12, 9, 12, 0, tzinfo=UTC)
    )
    paths = create_run_directory(tmp_path / "results", run_id)
    assert paths.run_dir.is_dir()

    with pytest.raises(FileExistsError):
        create_run_directory(tmp_path / "results", run_id)

    snap = BaselineSnapshot(
        config_hash=cfg_hash,
        master_seed=cfg.experiment.seed,
        monte_carlo_draws=cfg.experiment.monte_carlo_draws,
        mechanisms=cfg.experiment.mechanisms,
        summary_metrics={"M1": {"unmet": 11.8}},
        profile_payoffs_summary={"zero_ne": [-365.0, -13640.0, -1460.0]},
    )
    snap_hash = write_baseline_snapshot(snap, paths.snapshot_path)
    assert len(snap_hash) == 64

    manifest = RunManifest(
        schema_version=ARTIFACT_SCHEMA_VERSION,
        run_id=run_id,
        experiments=["E1"],
        config=cfg.model_dump(mode="json"),
        config_hash=cfg_hash,
        master_seed=cfg.experiment.seed,
        monte_carlo_draws=cfg.experiment.monte_carlo_draws,
        n_hospitals=len(cfg.hospitals),
        n_scenarios=len(cfg.scenarios),
        mechanisms=cfg.experiment.mechanisms,
        execution_mode="serial",
        worker_count=1,
        started_at="2026-12-09T12:00:00Z",
        completed_at="2026-12-09T12:00:01Z",
        runtime_seconds=1.0,
        core_version=collect_dependency_versions().get("vitallink-core", "0.1.0"),
        dependency_versions=collect_dependency_versions(),
        outputs={},
        baseline_snapshot_hash=snap_hash,
    )
    write_manifest(manifest, paths.manifest_path)
    loaded_manifest = load_manifest(paths.manifest_path)
    assert loaded_manifest.config_hash == cfg_hash
    assert loaded_manifest.baseline_snapshot_hash == snap_hash


def test_deterministic_parquet_duplicate_keys_and_run_id_hardening(tmp_path: Path) -> None:
    """Duplicate primary keys resolve deterministically; unsafe run_ids are rejected cleanly."""
    schema = pa.schema(
        [
            ("mechanism", pa.string()),
            ("replicate_id", pa.int64()),
            ("mean", pa.float64()),
            ("valid", pa.bool_()),
        ]
    )
    dup_order_1 = [
        {"mechanism": "M1", "replicate_id": 0, "mean": 12.5, "valid": True},
        {"mechanism": "M1", "replicate_id": 0, "mean": 10.0, "valid": False},
        {"mechanism": "M1", "replicate_id": 0, "mean": 10.0, "valid": True},
    ]
    dup_order_2 = [dup_order_1[2], dup_order_1[0], dup_order_1[1]]

    d1 = write_deterministic_parquet(
        dup_order_1, schema, tmp_path / "dup1.parquet", sort_by=("mechanism", "replicate_id")
    )
    d2 = write_deterministic_parquet(
        dup_order_2, schema, tmp_path / "dup2.parquet", sort_by=("mechanism", "replicate_id")
    )
    assert d1 == d2

    with pytest.raises(ValueError, match="not in schema"):
        write_deterministic_parquet(
            dup_order_1, schema, tmp_path / "bad.parquet", sort_by=("nonexistent",)
        )

    bad_run_ids = [
        "",
        "   ",
        " leading",
        "trailing ",
        "../escape",
        "sub/dir",
        "sub\\dir",
        "C:foo",
        "foo:bar",
        "bad name",
        "CON",
        "con",
        "con.txt",
        "PRN",
        "AUX",
        "NUL",
        "COM1",
        "COM9",
        "LPT1",
        "LPT9",
    ]
    for bad_id in bad_run_ids:
        with pytest.raises(ValueError, match="Invalid run_id"):
            build_run_paths(tmp_path, bad_id)

    for good_id in ("2026-12-09T12-00-00Z_baseline_abcd1234", "run_v1.0"):
        paths = build_run_paths(tmp_path, good_id)
        assert paths.run_dir == tmp_path / good_id

    deps = collect_dependency_versions()
    assert "vitallink-core" in deps
    assert "pyarrow" in deps
    assert "scipy" in deps
