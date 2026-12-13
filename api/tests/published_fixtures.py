"""Deterministic synthetic fixtures for published offline experiment metadata."""

from __future__ import annotations

import json
from pathlib import Path

from app.schemas import PublishedBundle, RunManifest
from vitallink_core import __version__ as CORE_VERSION
from vitallink_core.simulation.experiments import (
    ARTIFACT_SCHEMA_VERSION,
    PUBLISHED_SCHEMA_VERSION,
    RNG_ALGORITHM,
    SEED_DERIVATION_STRATEGY,
    ArtifactFileMetadata,
)

_CONFIG_HASH = "a" * 64
_SUMMARY_HASH = "b" * 64
_SNAPSHOT_HASH = "c" * 64


def build_sample_manifest(
    run_id: str,
    *,
    n_hospitals: int = 3,
    n_scenarios: int = 4,
) -> RunManifest:
    """Build a minimal schema-valid ``RunManifest`` without reading repository artifacts."""
    return RunManifest(
        schema_version=ARTIFACT_SCHEMA_VERSION,
        run_id=run_id,
        experiments=["E1", "E3"],
        config={
            "experiment": {"seed": 42, "monte_carlo_draws": 0, "experiments": ["E1", "E3"]},
        },
        config_hash=_CONFIG_HASH,
        master_seed=42,
        rng_algorithm=RNG_ALGORITHM,
        seed_derivation=SEED_DERIVATION_STRATEGY,
        monte_carlo_draws=0,
        n_hospitals=n_hospitals,
        n_scenarios=n_scenarios,
        mechanisms=["M1", "M2"],
        strategy_profiles=[[0.0, 0.0, 0.0], [1.0, 1.0, 1.0]],
        execution_mode="serial",
        worker_count=1,
        started_at="2026-12-10T11:57:37Z",
        completed_at="2026-12-10T11:57:38Z",
        runtime_seconds=1.25,
        python_version="3.12.3",
        core_version=CORE_VERSION,
        dependency_versions={"vitallink-core": CORE_VERSION},
        git_commit=None,
        outputs={
            "summary": ArtifactFileMetadata(
                filename="summary.parquet",
                sha256=_SUMMARY_HASH,
                row_count=2,
            )
        },
        baseline_snapshot_hash=_SNAPSHOT_HASH,
    )


def build_sample_published_bundle(
    run_id: str,
    *,
    n_hospitals: int = 3,
    n_scenarios: int = 4,
) -> PublishedBundle:
    """Build a minimal schema-valid ``PublishedBundle`` without reading repository artifacts."""
    return PublishedBundle(
        schema_version=PUBLISHED_SCHEMA_VERSION,
        core_version=CORE_VERSION,
        run_id=run_id,
        experiments=["E1", "E3"],
        config_hash=_CONFIG_HASH,
        master_seed=42,
        monte_carlo_draws=0,
        n_hospitals=n_hospitals,
        n_scenarios=n_scenarios,
        mechanisms=["M1", "M2"],
        compatibility_summary={"total_pairs": 64, "compatible_pairs": 27},
        oracle_summary={},
        summary=[{"mechanism": "M1", "mean_social_cost": 100.0}],
        poa_pos=[],
        equilibria=[],
        metrics=[],
        repeated_game=[],
        sweeps=[],
    )


def write_sample_manifest(
    run_dir: Path,
    run_id: str,
    *,
    n_hospitals: int = 3,
    n_scenarios: int = 4,
) -> Path:
    """Write a deterministic ``manifest.json`` into ``run_dir`` and return its path."""
    run_dir.mkdir(parents=True, exist_ok=True)
    manifest = build_sample_manifest(run_id, n_hospitals=n_hospitals, n_scenarios=n_scenarios)
    path = run_dir / "manifest.json"
    path.write_text(json.dumps(manifest.model_dump(mode="json"), indent=2) + "\n", encoding="utf-8")
    return path


def write_sample_published_bundle(
    run_dir: Path,
    run_id: str,
    *,
    n_hospitals: int = 3,
    n_scenarios: int = 4,
) -> Path:
    """Write a deterministic ``published.json`` into ``run_dir`` and return its path."""
    run_dir.mkdir(parents=True, exist_ok=True)
    bundle = build_sample_published_bundle(
        run_id,
        n_hospitals=n_hospitals,
        n_scenarios=n_scenarios,
    )
    path = run_dir / "published.json"
    path.write_text(json.dumps(bundle.model_dump(mode="json"), indent=2) + "\n", encoding="utf-8")
    return path


def write_sample_published_run(
    results_root: Path,
    run_id: str,
    *,
    n_hospitals: int = 3,
    n_scenarios: int = 4,
    include_published: bool = True,
) -> Path:
    """Create a deterministic run directory under ``results_root`` and return its path."""
    run_dir = results_root / run_id
    write_sample_manifest(run_dir, run_id, n_hospitals=n_hospitals, n_scenarios=n_scenarios)
    if include_published:
        write_sample_published_bundle(
            run_dir,
            run_id,
            n_hospitals=n_hospitals,
            n_scenarios=n_scenarios,
        )
    return run_dir
