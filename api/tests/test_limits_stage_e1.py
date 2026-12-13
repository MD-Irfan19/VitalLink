"""Stage E1 tests for centralized live request limits and ErrorResponse validation."""

from __future__ import annotations

import itertools
import json
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

import app.routers.clear as clear_router
import app.routers.game as game_router
import app.routers.repeated as repeated_router
from app.main import app, create_app
from app.routers.experiments import get_results_dir
from app.schemas import ErrorResponse, ExperimentDetailResponse, ExperimentListResponse
from vitallink_core import __version__ as CORE_VERSION

_REPO_ROOT = Path(__file__).resolve().parents[2]


def _make_hospitals(n: int) -> list[dict[str, object]]:
    return [
        {
            "id": f"H{i + 1}",
            "inventory": {"O+": 10 + i},
            "reserve": {"O+": 2},
        }
        for i in range(n)
    ]


def _make_weights() -> dict[str, float]:
    return {
        "lambda_s": 1000,
        "lambda_t": 1,
        "lambda_p": 2,
        "eta_bar": 20,
        "kappa": 1,
        "theta": 0.5,
    }


def _make_scenarios(n_hospitals: int, n_scenarios: int) -> list[dict[str, object]]:
    probs = (
        [1.0 / n_scenarios] * n_scenarios if n_scenarios in (1, 10) else [0.1] * 9 + [0.05, 0.05]
    )
    return [
        {
            "id": f"s{s_idx + 1}",
            "probability": probs[s_idx],
            "demand": {f"H{h_idx + 1}": {"O+": 6 + (s_idx % 3)} for h_idx in range(n_hospitals)},
        }
        for s_idx in range(n_scenarios)
    ]


def test_clear_accepts_1_to_3_hospitals_and_rejects_4_before_worker(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    client = TestClient(app)

    for n in (1, 2, 3):
        resp = client.post(
            "/api/clear",
            json={
                "hospitals": _make_hospitals(n),
                "weights": _make_weights(),
                "scenario": _make_scenarios(n, 1)[0],
                "mechanism": "M1",
                "profile": {f"H{i + 1}": 0.5 for i in range(n)},
            },
        )
        assert resp.status_code == 200
        assert resp.json()["core_version"] == CORE_VERSION

    called = False

    def _forbid_worker(*_args: Any, **_kwargs: Any) -> Any:
        nonlocal called
        called = True
        raise AssertionError("clear_worker should not run when hospital limit is exceeded")

    monkeypatch.setattr(clear_router, "clear_worker", _forbid_worker)

    oversized = client.post(
        "/api/clear",
        json={
            "hospitals": _make_hospitals(4),
            "weights": _make_weights(),
            "scenario": _make_scenarios(4, 1)[0],
            "mechanism": "M1",
            "profile": {f"H{i + 1}": 0.5 for i in range(4)},
        },
    )
    assert oversized.status_code == 422
    assert called is False
    err = ErrorResponse.model_validate(oversized.json())
    assert err.core_version == CORE_VERSION
    assert err.detail == "Live API requests support at most 3 hospitals; received 4."


def test_game_solve_enforces_hospital_and_scenario_limits_before_worker(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    client = TestClient(app)

    # 3 hospitals accepted (with fast 2-level grid) and 10 scenarios accepted.
    ok_3h = client.post(
        "/api/game/solve",
        json={
            "hospitals": _make_hospitals(3),
            "weights": _make_weights(),
            "scenarios": _make_scenarios(3, 1),
            "mechanism": "M1",
            "sharing_levels": [0.0, 1.0],
        },
    )
    assert ok_3h.status_code == 200
    assert ok_3h.json()["core_version"] == CORE_VERSION

    ok_10s = client.post(
        "/api/game/solve",
        json={
            "hospitals": _make_hospitals(2),
            "weights": _make_weights(),
            "scenarios": _make_scenarios(2, 10),
            "mechanism": "M1",
            "sharing_levels": [0.0, 1.0],
        },
    )
    assert ok_10s.status_code == 200
    assert ok_10s.json()["core_version"] == CORE_VERSION

    called = False

    def _forbid_game_worker(*_args: Any, **_kwargs: Any) -> Any:
        nonlocal called
        called = True
        raise AssertionError("game_solve_worker must not run for oversized requests")

    monkeypatch.setattr(game_router, "game_solve_worker", _forbid_game_worker)

    bad_4h = client.post(
        "/api/game/solve",
        json={
            "hospitals": _make_hospitals(4),
            "weights": _make_weights(),
            "scenarios": _make_scenarios(4, 1),
            "mechanism": "M1",
            "sharing_levels": [0.0, 1.0],
        },
    )
    assert bad_4h.status_code == 422
    assert called is False
    err_4h = ErrorResponse.model_validate(bad_4h.json())
    assert err_4h.core_version == CORE_VERSION
    assert err_4h.detail == "Live API requests support at most 3 hospitals; received 4."

    bad_11s = client.post(
        "/api/game/solve",
        json={
            "hospitals": _make_hospitals(2),
            "weights": _make_weights(),
            "scenarios": _make_scenarios(2, 11),
            "mechanism": "M1",
            "sharing_levels": [0.0, 1.0],
        },
    )
    assert bad_11s.status_code == 422
    assert called is False
    err_11s = ErrorResponse.model_validate(bad_11s.json())
    assert err_11s.core_version == CORE_VERSION
    assert err_11s.detail == "Live API requests support at most 10 scenarios; received 11."


def test_repeated_enforces_limits_across_both_modes_before_worker(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    client = TestClient(app)

    # Supplied mode: 3 players accepted, 4 players rejected.
    entries_3p = [
        {"profile": list(p), "payoffs": [-1.0, -1.0, -1.0]}
        for p in itertools.product([0, 1], repeat=3)
    ]
    ok_sup_3 = client.post(
        "/api/repeated",
        json={
            "target": "full_sharing",
            "supplied_payoffs": {
                "players": ["H1", "H2", "H3"],
                "sharing_levels": [0, 1],
                "entries": entries_3p,
            },
        },
    )
    assert ok_sup_3.status_code == 200
    assert ok_sup_3.json()["core_version"] == CORE_VERSION

    # Game mode: 3 hospitals and 10 scenarios accepted.
    ok_game_10s = client.post(
        "/api/repeated",
        json={
            "target": "full_sharing",
            "game": {
                "hospitals": _make_hospitals(2),
                "weights": _make_weights(),
                "scenarios": _make_scenarios(2, 10),
                "mechanism": "M1",
                "sharing_levels": [0.0, 1.0],
            },
        },
    )
    assert ok_game_10s.status_code == 200
    assert ok_game_10s.json()["core_version"] == CORE_VERSION

    called = False

    def _forbid_repeated_worker(*_args: Any, **_kwargs: Any) -> Any:
        nonlocal called
        called = True
        raise AssertionError("repeated_worker must not execute for oversized inputs")

    monkeypatch.setattr(repeated_router, "repeated_worker", _forbid_repeated_worker)

    # Supplied mode 4 players rejected before worker.
    entries_4p = [
        {"profile": list(p), "payoffs": [-1.0, -1.0, -1.0, -1.0]}
        for p in itertools.product([0, 1], repeat=4)
    ]
    bad_sup_4 = client.post(
        "/api/repeated",
        json={
            "target": "full_sharing",
            "supplied_payoffs": {
                "players": ["H1", "H2", "H3", "H4"],
                "sharing_levels": [0, 1],
                "entries": entries_4p,
            },
        },
    )
    assert bad_sup_4.status_code == 422
    assert called is False
    err_sup_4 = ErrorResponse.model_validate(bad_sup_4.json())
    assert err_sup_4.detail == "Live API requests support at most 3 hospitals; received 4."

    # Game mode 4 hospitals and 11 scenarios rejected before worker.
    bad_game_4h = client.post(
        "/api/repeated",
        json={
            "target": "full_sharing",
            "game": {
                "hospitals": _make_hospitals(4),
                "weights": _make_weights(),
                "scenarios": _make_scenarios(4, 1),
                "mechanism": "M1",
                "sharing_levels": [0.0, 1.0],
            },
        },
    )
    assert bad_game_4h.status_code == 422
    assert called is False
    err_game_4h = ErrorResponse.model_validate(bad_game_4h.json())
    assert err_game_4h.detail == "Live API requests support at most 3 hospitals; received 4."

    bad_game_11s = client.post(
        "/api/repeated",
        json={
            "target": "full_sharing",
            "game": {
                "hospitals": _make_hospitals(2),
                "weights": _make_weights(),
                "scenarios": _make_scenarios(2, 11),
                "mechanism": "M1",
                "sharing_levels": [0.0, 1.0],
            },
        },
    )
    assert bad_game_11s.status_code == 422
    assert called is False
    err_game_11s = ErrorResponse.model_validate(bad_game_11s.json())
    assert err_game_11s.detail == "Live API requests support at most 10 scenarios; received 11."


def test_offline_published_experiments_exempt_from_live_limits(tmp_path: Path) -> None:
    pub_src = (
        _REPO_ROOT / "experiments" / "results" / "2026-12-10T11-57-37Z_baseline_n3_sample_fb6d6e47"
    )
    manifest_raw = json.loads((pub_src / "manifest.json").read_text("utf-8"))
    published_raw = json.loads((pub_src / "published.json").read_text("utf-8"))

    run_id = "offline_n5_s12_run"
    run_dir = tmp_path / run_id
    run_dir.mkdir()
    (run_dir / "manifest.json").write_text(
        json.dumps({**manifest_raw, "run_id": run_id, "n_hospitals": 5, "n_scenarios": 12}),
        encoding="utf-8",
    )
    (run_dir / "published.json").write_text(
        json.dumps({**published_raw, "run_id": run_id, "n_hospitals": 5, "n_scenarios": 12}),
        encoding="utf-8",
    )

    test_app = create_app()
    test_app.dependency_overrides[get_results_dir] = lambda: tmp_path
    client = TestClient(test_app)

    listed = ExperimentListResponse.model_validate(client.get("/api/experiments").json())
    assert len(listed.runs) == 1
    assert listed.runs[0].n_hospitals == 5
    assert listed.runs[0].n_scenarios == 12

    detail = ExperimentDetailResponse.model_validate(
        client.get(f"/api/experiments/{run_id}").json()
    )
    assert detail.manifest.n_hospitals == 5
    assert detail.published.n_scenarios == 12
