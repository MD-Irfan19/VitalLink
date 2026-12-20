"""Stage F tests verifying OpenAPI snapshot consistency and TypeScript declarations."""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

from fastapi.testclient import TestClient

from app.main import app, create_app

_REPO_ROOT = Path(__file__).resolve().parents[2]
_API_CLIENT_DIR = _REPO_ROOT / "api-client"
_OPENAPI_SNAPSHOT_PATH = _API_CLIENT_DIR / "openapi.json"
_OPENAPI_DTS_PATH = _API_CLIENT_DIR / "src" / "generated" / "openapi.d.ts"
_EXPORT_SCRIPT_PATH = _API_CLIENT_DIR / "scripts" / "export_openapi.py"


def test_committed_openapi_snapshot_matches_live_fastapi_spec() -> None:
    assert _OPENAPI_SNAPSHOT_PATH.is_file(), "Missing committed api-client/openapi.json snapshot."
    committed_raw = _OPENAPI_SNAPSHOT_PATH.read_text(encoding="utf-8")
    committed_spec = json.loads(committed_raw)

    live_spec = create_app().openapi()
    assert committed_spec == live_spec

    expected_canonical = json.dumps(live_spec, indent=2, sort_keys=True) + "\n"
    assert committed_raw.replace("\r\n", "\n") == expected_canonical

    client = TestClient(app)
    http_resp = client.get("/openapi.json")
    assert http_resp.status_code == 200
    assert http_resp.json() == committed_spec


def test_export_openapi_script_check_passes_for_clean_and_fails_on_drift(
    tmp_path: Path,
) -> None:
    proc = subprocess.run(
        [sys.executable, str(_EXPORT_SCRIPT_PATH), "--check"],
        cwd=str(_REPO_ROOT),
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc.returncode == 0, proc.stderr or proc.stdout

    stale_snapshot = tmp_path / "stale_openapi.json"
    stale_spec = json.loads(_OPENAPI_SNAPSHOT_PATH.read_text(encoding="utf-8"))
    stale_spec["info"]["version"] = "0.0.0-stale"
    stale_snapshot.write_text(json.dumps(stale_spec, indent=2, sort_keys=True) + "\n", "utf-8")

    drifted = subprocess.run(
        [
            sys.executable,
            str(_EXPORT_SCRIPT_PATH),
            "--check",
            "--snapshot",
            str(stale_snapshot),
        ],
        cwd=str(_REPO_ROOT),
        capture_output=True,
        text=True,
        check=False,
    )
    assert drifted.returncode == 1
    assert "stale" in drifted.stderr.lower()


def test_generated_typescript_declarations_exist_and_cover_all_stage_contracts() -> None:
    assert _OPENAPI_DTS_PATH.is_file(), "Missing generated api-client/src/generated/openapi.d.ts."
    dts_text = _OPENAPI_DTS_PATH.read_text(encoding="utf-8")

    expected_symbols = [
        "HealthResponse",
        "CompatResponse",
        "PresetsResponse",
        "ClearRequest",
        "ClearResponse",
        "ProfilePayoffRecord",
        "ProfileDeviationAlternativeRecord",
        "ProfilePlayerBestResponseRecord",
        "GameSolveRequest",
        "GameSolveResponse",
        "RepeatedRequest",
        "RepeatedResponse",
        "ScenarioGenerateRequest",
        "ScenarioGenerateResponse",
        "ExperimentListResponse",
        "ExperimentDetailResponse",
        "ErrorResponse",
        "ValidationErrorDetail",
        '"/health"',
        '"/api/compat"',
        '"/api/presets"',
        '"/api/clear"',
        '"/api/game/solve"',
        '"/api/repeated"',
        '"/api/scenarios/generate"',
        '"/api/experiments"',
        '"/api/experiments/{run_id}"',
    ]
    for symbol in expected_symbols:
        assert symbol in dts_text
