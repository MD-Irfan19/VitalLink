"""Stage D tests: Windows spawn multiprocessing, CRN & byte parity, cleanup, and n=5."""

from __future__ import annotations

import multiprocessing
import time
from pathlib import Path
from typing import Any

import pytest

from vitallink_core.config import ProjectConfig, load_config
from vitallink_core.simulation.experiments import (
    _run_spawn_pool,
    read_parquet_rows,
    run_experiment,
    verify_run,
)

REPO_ROOT = Path(__file__).resolve().parents[3]
BASELINE_YAML = REPO_ROOT / "experiments" / "configs" / "baseline_sample.yaml"


def _mc_e3_to_e7_payload(draws: int = 4) -> dict[str, Any]:
    return {
        "experiment": {
            "name": "mp_mc_test",
            "seed": 12345,
            "sharing_levels": [0, 0.5, 1],
            "mechanisms": ["M0", "M1", "M2", "M3-pool", "M3-opt"],
            "experiments": ["E3", "E4", "E5", "E6", "E7"],
            "monte_carlo_draws": draws,
            "sweeps": {
                "reserve_scale": [0.0, 1.0],
                "theta": [0.0, 1.0],
                "transport_scale": [0.5, 1.0],
                "surge_scale": [0.5, 1.5],
                "eta_bar": [0.0, 50.0],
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


def _five_hospital_finite_payload() -> dict[str, Any]:
    return {
        "experiment": {
            "name": "mp_n5_finite",
            "seed": 20261207,
            "sharing_levels": [0, 0.5, 1],
            "mechanisms": ["M0", "M1", "M2", "M3-pool", "M3-opt"],
            "experiments": ["E3", "E4", "E5"],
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


def _spawn_test_worker(item: tuple[int, bool]) -> int:
    """Top-level picklable worker used to verify spawn start method & exception propagation."""
    idx, should_fail = item
    assert multiprocessing.get_start_method() == "spawn"
    if should_fail:
        raise ValueError(f"intentional worker failure at index {idx}")
    time.sleep(0.05)
    return idx * 2


def test_execution_parameter_validation_and_spawn_pool_lifecycle() -> None:
    """Validate execution_mode/workers, spawn context, exception propagation, and cleanup."""
    cfg = load_config(BASELINE_YAML)

    with pytest.raises(ValueError, match="execution_mode"):
        run_experiment(cfg, execution_mode="threads")  # type: ignore[arg-type]
    with pytest.raises(ValueError, match="workers must be"):
        run_experiment(cfg, execution_mode="multiprocessing", workers=0)
    with pytest.raises(ValueError, match="workers must be"):
        run_experiment(cfg, execution_mode="multiprocessing", workers=True)
    with pytest.raises(ValueError, match="serial execution requires workers == 1"):
        run_experiment(cfg, execution_mode="serial", workers=2)

    out = _run_spawn_pool(_spawn_test_worker, [(1, False), (2, False), (3, False)], max_workers=2)
    assert out == [2, 4, 6]
    assert multiprocessing.active_children() == []

    with pytest.raises(ValueError, match="intentional worker failure at index 1"):
        _run_spawn_pool(_spawn_test_worker, [(0, False), (1, True), (2, False)], max_workers=2)
    assert multiprocessing.active_children() == []


def test_multiprocessing_byte_identical_across_modes_and_worker_counts(tmp_path: Path) -> None:
    """Serial, 1-worker spawn, and multi-worker spawn emit byte-identical Parquet/snapshots."""
    cfg = ProjectConfig.model_validate(_mc_e3_to_e7_payload(draws=4))

    res_serial = run_experiment(
        cfg, output_root=tmp_path, run_id="mc_serial", execution_mode="serial", workers=1
    )
    res_mp1 = run_experiment(
        cfg, output_root=tmp_path, run_id="mc_mp1", execution_mode="multiprocessing", workers=1
    )
    res_mp2 = run_experiment(
        cfg, output_root=tmp_path, run_id="mc_mp2", execution_mode="multiprocessing", workers=2
    )
    res_mp4 = run_experiment(
        cfg, output_root=tmp_path, run_id="mc_mp4", execution_mode="multiprocessing", workers=4
    )

    assert res_serial.manifest.execution_mode == "serial"
    assert res_serial.manifest.worker_count == 1
    assert res_mp1.manifest.execution_mode == "multiprocessing"
    assert res_mp1.manifest.worker_count == 1
    assert res_mp2.manifest.execution_mode == "multiprocessing"
    assert res_mp2.manifest.worker_count == 2
    assert res_mp4.manifest.execution_mode == "multiprocessing"
    assert res_mp4.manifest.worker_count == 4

    for other in (res_mp1, res_mp2, res_mp4):
        assert other.snapshot_hash == res_serial.snapshot_hash
        assert set(other.manifest.outputs) == set(res_serial.manifest.outputs)
        for fname, meta_ref in res_serial.manifest.outputs.items():
            assert other.manifest.outputs[fname].sha256 == meta_ref.sha256
            assert other.manifest.outputs[fname].row_count == meta_ref.row_count
        assert verify_run(other.run_id, output_root=tmp_path).passed is True

    # Confirm CRN replicate order & digests match exactly
    rep_serial = read_parquet_rows(res_serial.paths.table_path("replicates"))
    rep_mp4 = read_parquet_rows(res_mp4.paths.table_path("replicates"))
    assert rep_serial == rep_mp4
    assert [(r["replicate_id"], r["mechanism"]) for r in rep_mp4] == sorted(
        (r["replicate_id"], r["mechanism"]) for r in rep_mp4
    )
    assert multiprocessing.active_children() == []


def test_finite_omega_n3_and_n5_profile_and_e7_multiprocessing_parity(tmp_path: Path) -> None:
    """Single-replicate N=0 (including n=5 243 profiles and E7 sweeps) matches serial hashes."""
    # n=3 deterministic baseline subset with E3-E7 (exercises profile chunking + E7 spawn pool)
    base_data = load_config(BASELINE_YAML).model_dump(mode="python")
    base_data["experiment"]["experiments"] = ["E3", "E4", "E5", "E6", "E7"]
    cfg_n3 = ProjectConfig.model_validate(base_data)

    r3_ser = run_experiment(
        cfg_n3, output_root=tmp_path, run_id="n3_ser", execution_mode="serial", workers=1
    )
    r3_mp2 = run_experiment(
        cfg_n3, output_root=tmp_path, run_id="n3_mp2", execution_mode="multiprocessing", workers=2
    )
    assert r3_mp2.snapshot_hash == r3_ser.snapshot_hash
    for fname, meta_ref in r3_ser.manifest.outputs.items():
        assert r3_mp2.manifest.outputs[fname].sha256 == meta_ref.sha256
    assert verify_run("n3_mp2", output_root=tmp_path).passed is True

    # n=5 finite-Omega (243 profiles across M1 & M2) profile-chunk parallelism
    cfg_n5 = ProjectConfig.model_validate(_five_hospital_finite_payload())
    r5_ser = run_experiment(
        cfg_n5, output_root=tmp_path, run_id="n5_ser", execution_mode="serial", workers=1
    )
    r5_mp2 = run_experiment(
        cfg_n5, output_root=tmp_path, run_id="n5_mp2", execution_mode="multiprocessing", workers=2
    )
    assert r5_mp2.snapshot_hash == r5_ser.snapshot_hash
    for fname, meta_ref in r5_ser.manifest.outputs.items():
        assert r5_mp2.manifest.outputs[fname].sha256 == meta_ref.sha256
    assert verify_run("n5_mp2", output_root=tmp_path).passed is True
    assert multiprocessing.active_children() == []
