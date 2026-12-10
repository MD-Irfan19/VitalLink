"""Stage E tests: thin Typer CLI (run, verify, publish) and Windows spawn entry points."""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path
from typing import Any

import yaml
from typer.testing import CliRunner

from vitallink_cli.main import app
from vitallink_core.simulation.experiments import (
    POA_POS_SCHEMA,
    PublishedBundle,
    load_manifest,
    read_parquet_rows,
    write_deterministic_parquet,
    write_manifest,
)

REPO_ROOT = Path(__file__).resolve().parents[2]
BASELINE_YAML = REPO_ROOT / "experiments" / "configs" / "baseline_sample.yaml"

runner = CliRunner()


def _write_small_yaml(path: Path, *, draws: int = 0) -> Path:
    payload: dict[str, Any] = {
        "experiment": {
            "name": "cli_smoke",
            "seed": 12345,
            "sharing_levels": [0, 0.5, 1],
            "mechanisms": ["M0", "M1", "M2", "M3-pool", "M3-opt"],
            "experiments": ["E1", "E3", "E5"],
            "monte_carlo_draws": draws,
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
    path.write_text(yaml.safe_dump(payload, sort_keys=False), encoding="utf-8")
    return path


def test_cli_run_verify_publish_happy_paths_and_auto_run_id(tmp_path: Path) -> None:
    """run, verify, and publish succeed cleanly and protect existing runs/bundles."""
    cfg_path = _write_small_yaml(tmp_path / "smoke.yaml", draws=0)
    results_dir = tmp_path / "results"

    # Explicit run_id (serial default)
    res_run = runner.invoke(
        app,
        ["run", str(cfg_path), "--run-id", "cli_run_1", "--output-dir", str(results_dir)],
    )
    assert res_run.exit_code == 0, res_run.output
    assert "Run ID: cli_run_1" in res_run.output
    assert "Execution mode: serial (workers=1)" in res_run.output
    assert (results_dir / "cli_run_1" / "manifest.json").exists()
    assert (results_dir / "cli_run_1" / "baseline_snapshot.json").exists()

    # Refuses to silently overwrite an existing run_id
    res_dup = runner.invoke(
        app,
        ["run", str(cfg_path), "--run-id", "cli_run_1", "--output-dir", str(results_dir)],
    )
    assert res_dup.exit_code != 0
    assert "already exists" in res_dup.output

    # Optional auto-generated run_id works when --run-id is omitted
    res_auto = runner.invoke(
        app,
        ["run", str(cfg_path), "--output-dir", str(results_dir)],
    )
    assert res_auto.exit_code == 0, res_auto.output
    assert "Run ID:" in res_auto.output

    # Verify passes
    res_ver = runner.invoke(
        app,
        ["verify", "cli_run_1", "--output-dir", str(results_dir)],
    )
    assert res_ver.exit_code == 0, res_ver.output
    assert "Verification: PASSED" in res_ver.output
    assert "Verified scope:" in res_ver.output

    # Publish succeeds cleanly
    res_pub = runner.invoke(
        app,
        ["publish", "cli_run_1", "--output-dir", str(results_dir)],
    )
    assert res_pub.exit_code == 0, res_pub.output
    pub_file = results_dir / "cli_run_1" / "published.json"
    assert pub_file.exists()
    bundle = PublishedBundle.model_validate(json.loads(pub_file.read_text(encoding="utf-8")))
    assert bundle.run_id == "cli_run_1"
    assert bundle.experiments == ["E1", "E3", "E5"]

    # Calling publish again refuses to silently overwrite existing published.json
    orig_bytes = pub_file.read_bytes()
    res_pub_dup = runner.invoke(
        app,
        ["publish", "cli_run_1", "--output-dir", str(results_dir)],
    )
    assert res_pub_dup.exit_code != 0
    assert "refusing to overwrite" in res_pub_dup.output
    assert pub_file.read_bytes() == orig_bytes

    # Custom --out target is also protected against silent overwrite
    custom_out = tmp_path / "frontend_bundle.json"
    res_pub_custom = runner.invoke(
        app,
        ["publish", "cli_run_1", "--output-dir", str(results_dir), "--out", str(custom_out)],
    )
    assert res_pub_custom.exit_code == 0, res_pub_custom.output
    assert custom_out.exists()
    res_pub_custom_dup = runner.invoke(
        app,
        ["publish", "cli_run_1", "--output-dir", str(results_dir), "--out", str(custom_out)],
    )
    assert res_pub_custom_dup.exit_code != 0
    assert "refusing to overwrite" in res_pub_custom_dup.output


def test_cli_validation_missing_files_bad_yaml_and_verify_failure(tmp_path: Path) -> None:
    """Invalid configs, missing paths/run IDs, invalid modes/workers, and tampered runs fail."""
    results_dir = tmp_path / "results"

    # Missing config file
    res_missing_cfg = runner.invoke(
        app,
        ["run", str(tmp_path / "does_not_exist.yaml"), "--output-dir", str(results_dir)],
    )
    assert res_missing_cfg.exit_code != 0
    assert "not found" in res_missing_cfg.output

    # Invalid YAML syntax
    bad_syntax = tmp_path / "bad_syntax.yaml"
    bad_syntax.write_text("experiment:\n  name: [unclosed\n", encoding="utf-8")
    res_bad_syntax = runner.invoke(
        app,
        ["run", str(bad_syntax), "--output-dir", str(results_dir)],
    )
    assert res_bad_syntax.exit_code != 0

    # Valid YAML but invalid ProjectConfig schema (probabilities != 1)
    bad_schema = tmp_path / "bad_schema.yaml"
    bad_data = yaml.safe_load(_write_small_yaml(tmp_path / "ok_ref.yaml").read_text("utf-8"))
    bad_data["scenarios"][0]["probability"] = 0.2
    bad_schema.write_text(yaml.safe_dump(bad_data), encoding="utf-8")
    res_bad_schema = runner.invoke(
        app,
        ["run", str(bad_schema), "--output-dir", str(results_dir)],
    )
    assert res_bad_schema.exit_code != 0

    ok_cfg = tmp_path / "ok_ref.yaml"

    # Invalid execution mode & invalid worker counts
    res_bad_mode = runner.invoke(
        app,
        ["run", str(ok_cfg), "--mode", "threads", "--output-dir", str(results_dir)],
    )
    assert res_bad_mode.exit_code != 0
    assert "Invalid --mode" in res_bad_mode.output

    res_bad_workers = runner.invoke(
        app,
        [
            "run",
            str(ok_cfg),
            "--mode",
            "multiprocessing",
            "--workers",
            "0",
            "--output-dir",
            str(results_dir),
        ],
    )
    assert res_bad_workers.exit_code != 0

    res_serial_workers = runner.invoke(
        app,
        [
            "run",
            str(ok_cfg),
            "--mode",
            "serial",
            "--workers",
            "2",
            "--output-dir",
            str(results_dir),
        ],
    )
    assert res_serial_workers.exit_code != 0

    # Missing & invalid run_id in verify & publish
    assert (
        runner.invoke(app, ["verify", "missing_run", "--output-dir", str(results_dir)]).exit_code
        != 0
    )
    assert (
        runner.invoke(app, ["publish", "missing_run", "--output-dir", str(results_dir)]).exit_code
        != 0
    )
    assert (
        runner.invoke(app, ["verify", "../escape", "--output-dir", str(results_dir)]).exit_code != 0
    )

    # Verification failure returns non-zero and blocks publish
    assert (
        runner.invoke(
            app,
            ["run", str(ok_cfg), "--run-id", "tamper_cli", "--output-dir", str(results_dir)],
        ).exit_code
        == 0
    )
    run_dir = results_dir / "tamper_cli"
    poa_rows = read_parquet_rows(run_dir / "poa_pos.parquet")
    poa_rows[0]["poa"] = 999.0
    new_digest = write_deterministic_parquet(
        poa_rows, POA_POS_SCHEMA, run_dir / "poa_pos.parquet", sort_by=("mechanism",)
    )
    manifest = load_manifest(run_dir / "manifest.json")
    manifest.outputs["poa_pos.parquet"].sha256 = new_digest
    write_manifest(manifest, run_dir / "manifest.json")

    res_fail_ver = runner.invoke(
        app,
        ["verify", "tamper_cli", "--output-dir", str(results_dir)],
    )
    assert res_fail_ver.exit_code != 0
    assert "Verification: FAILED" in res_fail_ver.output

    res_fail_pub = runner.invoke(
        app,
        ["publish", "tamper_cli", "--output-dir", str(results_dir)],
    )
    assert res_fail_pub.exit_code != 0
    assert not (run_dir / "published.json").exists()


def test_cli_entrypoints_windows_spawn_serial_and_multiprocessing_parity(tmp_path: Path) -> None:
    """Real entry points (console script & python -m vitallink_cli) run spawn multiprocessing."""
    cfg_path = _write_small_yaml(tmp_path / "mc.yaml", draws=2)
    results_dir = tmp_path / "results"
    scripts_dir = Path(sys.executable).parent
    vitallink_exe = scripts_dir / ("vitallink.exe" if sys.platform == "win32" else "vitallink")
    cli_cmd = (
        [str(vitallink_exe)] if vitallink_exe.exists() else [sys.executable, "-m", "vitallink_cli"]
    )

    # Serial via installed entry point
    proc_ser = subprocess.run(
        [*cli_cmd, "run", str(cfg_path), "--run-id", "entry_ser", "--output-dir", str(results_dir)],
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc_ser.returncode == 0, proc_ser.stderr + proc_ser.stdout

    # Multiprocessing (workers=2, spawn) via `python -m vitallink_cli`
    proc_mp = subprocess.run(
        [
            sys.executable,
            "-m",
            "vitallink_cli",
            "run",
            str(cfg_path),
            "--run-id",
            "entry_mp2",
            "--output-dir",
            str(results_dir),
            "--mode",
            "multiprocessing",
            "--workers",
            "2",
        ],
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc_mp.returncode == 0, proc_mp.stderr + proc_mp.stdout
    assert "Execution mode: multiprocessing (workers=2)" in proc_mp.stdout

    # Verify & publish via CLI subprocess
    proc_ver = subprocess.run(
        [*cli_cmd, "verify", "entry_mp2", "--output-dir", str(results_dir)],
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc_ver.returncode == 0, proc_ver.stderr + proc_ver.stdout
    assert "Verification: PASSED" in proc_ver.stdout

    proc_pub = subprocess.run(
        [*cli_cmd, "publish", "entry_mp2", "--output-dir", str(results_dir)],
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc_pub.returncode == 0, proc_pub.stderr + proc_pub.stdout

    # Byte parity between serial and multiprocessing entry-point runs
    ser_snap = (results_dir / "entry_ser" / "baseline_snapshot.json").read_bytes()
    mp_snap = (results_dir / "entry_mp2" / "baseline_snapshot.json").read_bytes()
    assert ser_snap == mp_snap
    ser_manifest = load_manifest(results_dir / "entry_ser" / "manifest.json")
    mp_manifest = load_manifest(results_dir / "entry_mp2" / "manifest.json")
    assert set(ser_manifest.outputs) == set(mp_manifest.outputs)
    for fn, meta in ser_manifest.outputs.items():
        assert mp_manifest.outputs[fn].sha256 == meta.sha256


def test_cli_verify_and_publish_oserror_paths_return_clean_errors(tmp_path: Path) -> None:
    """Malformed filesystem paths in verify and publish fail cleanly without tracebacks."""
    cfg_path = _write_small_yaml(tmp_path / "clean.yaml", draws=0)
    results_dir = tmp_path / "results"
    scripts_dir = Path(sys.executable).parent
    vitallink_exe = scripts_dir / ("vitallink.exe" if sys.platform == "win32" else "vitallink")
    cli_cmd = (
        [str(vitallink_exe)] if vitallink_exe.exists() else [sys.executable, "-m", "vitallink_cli"]
    )

    assert (
        runner.invoke(
            app,
            ["run", str(cfg_path), "--run-id", "clean_run", "--output-dir", str(results_dir)],
        ).exit_code
        == 0
    )

    # publish --out with an existing regular file as parent directory -> OSError caught cleanly
    blocker_file = tmp_path / "regular_file_blocker"
    blocker_file.write_text("not a directory", encoding="utf-8")
    proc_pub_oserr = subprocess.run(
        [
            *cli_cmd,
            "publish",
            "clean_run",
            "--output-dir",
            str(results_dir),
            "--out",
            str(blocker_file / "bundle.json"),
        ],
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc_pub_oserr.returncode != 0
    assert "Error:" in proc_pub_oserr.stderr
    assert "Traceback" not in proc_pub_oserr.stderr
    assert not (results_dir / "clean_run" / "published.json").exists()
    assert blocker_file.read_text(encoding="utf-8") == "not a directory"

    # verify when manifest.json is an inaccessible/unreadable directory -> OSError caught cleanly
    broken_run_dir = results_dir / "dir_manifest_run"
    broken_run_dir.mkdir(parents=True)
    (broken_run_dir / "manifest.json").mkdir()
    proc_ver_oserr = subprocess.run(
        [*cli_cmd, "verify", "dir_manifest_run", "--output-dir", str(results_dir)],
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc_ver_oserr.returncode != 0
    assert "Error:" in proc_ver_oserr.stderr
    assert "Traceback" not in proc_ver_oserr.stderr
