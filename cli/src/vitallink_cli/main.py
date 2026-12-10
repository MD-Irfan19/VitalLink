"""Thin Typer CLI exposing run, verify, and publish over vitallink_core."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Annotated, Literal, cast

import typer

from vitallink_core.config import load_config
from vitallink_core.simulation.experiments import (
    DEFAULT_RESULTS_DIR,
    ExecutionMode,
    PublishedBundle,
    build_run_paths,
    publish_run,
    run_experiment,
    verify_run,
)

app = typer.Typer(
    name="vitallink",
    help="VitalLink blood inventory sharing simulation and verification CLI.",
    no_args_is_help=True,
)


def _fail(message: str, code: int = 1) -> typer.Exit:
    typer.echo(f"Error: {message}", err=True)
    return typer.Exit(code=code)


@app.command()
def run(
    config_path: Annotated[
        Path,
        typer.Argument(help="Path to the YAML experiment configuration file."),
    ],
    run_id: Annotated[
        str | None,
        typer.Option(
            "--run-id", help="Optional unique run identifier (auto-generated if omitted)."
        ),
    ] = None,
    output_dir: Annotated[
        Path,
        typer.Option("--output-dir", help="Root directory where <run_id> artifacts are stored."),
    ] = DEFAULT_RESULTS_DIR,
    mode: Annotated[
        str,
        typer.Option("--mode", help="Execution mode: 'serial' (default) or 'multiprocessing'."),
    ] = "serial",
    workers: Annotated[
        int,
        typer.Option("--workers", help="Worker process count (1 for serial, >=1 otherwise)."),
    ] = 1,
) -> None:
    """Validate configuration and execute configured E1-E7 experiments."""
    if mode not in ("serial", "multiprocessing"):
        raise _fail(f"Invalid --mode {mode!r}; expected 'serial' or 'multiprocessing'.")
    exec_mode: ExecutionMode = cast(Literal["serial", "multiprocessing"], mode)

    try:
        if not config_path.exists():
            raise _fail(f"Configuration file not found: {config_path}")
        config = load_config(config_path)
    except typer.Exit:
        raise
    except Exception as exc:
        raise _fail(f"Invalid YAML/configuration ({config_path}): {exc}") from exc

    try:
        result = run_experiment(
            config,
            output_root=output_dir,
            run_id=run_id,
            workers=workers,
            execution_mode=exec_mode,
        )
    except (ValueError, OSError) as exc:
        raise _fail(str(exc)) from exc

    m = result.manifest
    typer.echo(f"Run ID: {result.run_id}")
    typer.echo(f"Output directory: {result.paths.run_dir}")
    typer.echo(f"Execution mode: {m.execution_mode} (workers={m.worker_count})")
    typer.echo(f"Experiments: {', '.join(m.experiments)}")
    typer.echo(f"Mechanisms: {', '.join(m.mechanisms)}")
    typer.echo(f"Monte Carlo draws: {m.monte_carlo_draws}")
    typer.echo(
        f"Artifacts: {len(m.outputs)} Parquet table(s), manifest.json, baseline_snapshot.json"
    )
    typer.echo(f"Runtime: {m.runtime_seconds:.3f}s")
    typer.echo(f"Baseline snapshot SHA-256: {result.snapshot_hash}")


@app.command()
def verify(
    run_id: Annotated[
        str,
        typer.Argument(help="Existing run identifier to verify."),
    ],
    output_dir: Annotated[
        Path,
        typer.Option("--output-dir", help="Root directory containing <run_id> artifacts."),
    ] = DEFAULT_RESULTS_DIR,
) -> None:
    """Verify artifact hashes, snapshot integrity, and recomputed outputs."""
    try:
        paths = build_run_paths(output_dir, run_id)
        if not paths.run_dir.exists():
            raise _fail(f"Run directory not found for run_id={run_id!r}: {paths.run_dir}")
        result = verify_run(run_id, output_root=output_dir)
    except typer.Exit:
        raise
    except (ValueError, OSError) as exc:
        raise _fail(str(exc)) from exc

    status_label = "PASSED" if result.passed else "FAILED"
    typer.echo(f"Verification: {status_label}")
    typer.echo(f"Run ID: {result.run_id}")
    typer.echo(f"Run directory: {paths.run_dir}")
    typer.echo(f"Verified scope: {result.verified_scope}")
    typer.echo(f"Hash-verified artifacts: {len(result.hash_verified_artifacts)}")
    typer.echo(f"Recomputed artifacts: {len(result.recomputed_artifacts)}")

    if not result.passed:
        for failure in result.failures:
            typer.echo(f"- {failure}", err=True)
        raise typer.Exit(code=1)


@app.command()
def publish(
    run_id: Annotated[
        str,
        typer.Argument(help="Verified run identifier to export as published.json."),
    ],
    output_dir: Annotated[
        Path,
        typer.Option("--output-dir", help="Root directory containing <run_id> artifacts."),
    ] = DEFAULT_RESULTS_DIR,
    out: Annotated[
        Path | None,
        typer.Option(
            "--out",
            help="Optional destination JSON path (defaults to <run_dir>/published.json).",
        ),
    ] = None,
) -> None:
    """Verify a run and publish a compact JSON bundle without overwriting."""
    try:
        paths = build_run_paths(output_dir, run_id)
        if not paths.run_dir.exists():
            raise _fail(f"Run directory not found for run_id={run_id!r}: {paths.run_dir}")
        target = paths.published_path if out is None else out
        if target.exists():
            raise _fail(f"Published artifact already exists at {target}; refusing to overwrite.")
        written = publish_run(run_id, output_root=output_dir, out_path=out)
        bundle = PublishedBundle.model_validate(json.loads(written.read_text(encoding="utf-8")))
        bundle_size = written.stat().st_size
    except typer.Exit:
        raise
    except (ValueError, OSError) as exc:
        raise _fail(str(exc)) from exc

    typer.echo(f"Published bundle: {written}")
    typer.echo(f"Run ID: {bundle.run_id}")
    typer.echo(f"Schema version: {bundle.schema_version}")
    typer.echo(f"Core version: {bundle.core_version}")
    typer.echo(f"Experiments: {', '.join(bundle.experiments)}")
    typer.echo(f"Config SHA-256: {bundle.config_hash}")
    typer.echo(f"Size bytes: {bundle_size}")


def main() -> None:
    """CLI entry point supporting Windows spawn and ``vitallink`` console script."""
    app()


if __name__ == "__main__":
    main()
