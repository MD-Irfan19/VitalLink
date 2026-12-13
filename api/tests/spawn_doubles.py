"""Importable top-level test worker doubles compatible with Windows ``spawn``.

Workers live in an importable module (never nested functions or ``__main__``)
so ``multiprocessing.get_context("spawn")`` can pickle and execute them inside
fresh child processes on Windows.
"""

from __future__ import annotations

import json
import os
import time
from pathlib import Path
from typing import cast
from unittest.mock import patch

from app.schemas import (
    ClearRequest,
    ClearResponse,
    GameSolveRequest,
    GameSolveResponse,
    RepeatedRequest,
    RepeatedResponse,
    ScenarioGenerateRequest,
    ScenarioGenerateResponse,
)
from app.workers import (
    clear_worker,
    game_solve_worker,
    repeated_worker,
    scenarios_generate_worker,
)


def _read_control_payload(raw_name: str | None) -> dict[str, object]:
    """Parse optional JSON control parameters stored in a scenario name field."""
    if not raw_name:
        return {}
    data = json.loads(raw_name)
    if not isinstance(data, dict):
        raise ValueError("Expected JSON object control payload.")
    return cast(dict[str, object], data)


def pid_clear_worker(request: ClearRequest) -> ClearResponse:
    """Record the child OS PID to a marker file and execute ``clear_worker``."""
    cfg = _read_control_payload(request.scenario.name)
    pid_file = cfg.get("pid_file")
    if isinstance(pid_file, str):
        Path(pid_file).write_text(str(os.getpid()), encoding="utf-8")
    return clear_worker(request)


def pid_game_solve_worker(request: GameSolveRequest) -> GameSolveResponse:
    """Record the child OS PID to a marker file and execute ``game_solve_worker``."""
    cfg = _read_control_payload(request.scenarios[0].name if request.scenarios else None)
    pid_file = cfg.get("pid_file")
    if isinstance(pid_file, str):
        Path(pid_file).write_text(str(os.getpid()), encoding="utf-8")
    return game_solve_worker(request)


def pid_repeated_worker(request: RepeatedRequest) -> RepeatedResponse:
    """Record the child OS PID when a control path is supplied in ``game``."""
    if request.game is not None and request.game.scenarios:
        cfg = _read_control_payload(request.game.scenarios[0].name)
        pid_file = cfg.get("pid_file")
        if isinstance(pid_file, str):
            Path(pid_file).write_text(str(os.getpid()), encoding="utf-8")
    return repeated_worker(request)


def slow_clear_worker(request: ClearRequest) -> ClearResponse:
    """Write ``.started``, sleep cleanly, write ``.completed``, and delegate to ``clear_worker``."""
    cfg = _read_control_payload(request.scenario.name)
    marker = cfg.get("marker")
    sleep_seconds = float(cast(int | float, cfg.get("sleep", 0.5)))
    active_file: Path | None = None
    if isinstance(marker, str):
        marker_path = Path(marker)
        started_path = marker_path.with_suffix(".started")
        started_path.write_text(f"{os.getpid()}\n{time.monotonic():.6f}", encoding="utf-8")
        active_file = marker_path.with_suffix(".active")
        active_file.write_text(str(os.getpid()), encoding="utf-8")
    try:
        time.sleep(sleep_seconds)
        if isinstance(marker, str):
            marker_path = Path(marker)
            marker_path.with_suffix(".completed").write_text(
                f"{os.getpid()}\n{time.monotonic():.6f}",
                encoding="utf-8",
            )
    finally:
        if active_file is not None:
            active_file.unlink(missing_ok=True)
    return clear_worker(request)


def slow_game_solve_worker(request: GameSolveRequest) -> GameSolveResponse:
    """Record ``.started``, sleep, write ``.completed``, and delegate to ``game_solve_worker``."""
    cfg = _read_control_payload(request.scenarios[0].name if request.scenarios else None)
    marker = cfg.get("marker")
    sleep_seconds = float(cast(int | float, cfg.get("sleep", 0.5)))
    if isinstance(marker, str):
        Path(marker).with_suffix(".started").write_text(
            f"{os.getpid()}\n{time.monotonic():.6f}",
            encoding="utf-8",
        )
    time.sleep(sleep_seconds)
    if isinstance(marker, str):
        Path(marker).with_suffix(".completed").write_text(
            f"{os.getpid()}\n{time.monotonic():.6f}",
            encoding="utf-8",
        )
    return game_solve_worker(request)


def slow_repeated_worker(request: RepeatedRequest) -> RepeatedResponse:
    """Record ``.started``, sleep, write ``.completed``, and delegate to ``repeated_worker``."""
    cfg = _read_control_payload(
        request.game.scenarios[0].name
        if request.game is not None and request.game.scenarios
        else None
    )
    marker = cfg.get("marker")
    sleep_seconds = float(cast(int | float, cfg.get("sleep", 5.0)))
    if isinstance(marker, str):
        Path(marker).with_suffix(".started").write_text(
            f"{os.getpid()}\n{time.monotonic():.6f}",
            encoding="utf-8",
        )
    time.sleep(sleep_seconds)
    if isinstance(marker, str):
        Path(marker).with_suffix(".completed").write_text(
            f"{os.getpid()}\n{time.monotonic():.6f}",
            encoding="utf-8",
        )
    return repeated_worker(request)


def domain_error_clear_worker(request: ClearRequest) -> ClearResponse:
    """Raise a domain ``ValueError`` inside the spawned child."""
    _ = request
    raise ValueError("Synthetic domain validation failure from child worker.")


def overflow_error_clear_worker(request: ClearRequest) -> ClearResponse:
    """Raise a solver ``OverflowError`` inside the spawned child."""
    _ = request
    raise OverflowError("Synthetic solver overflow from child worker.")


def unexpected_error_clear_worker(request: ClearRequest) -> ClearResponse:
    """Raise an unexpected ``RuntimeError`` whose internal detail must be redacted."""
    _ = request
    raise RuntimeError("SECRET_INTERNAL_STACK_DETAIL_DO_NOT_EXPOSE")


def abrupt_exit_clear_worker(request: ClearRequest) -> ClearResponse:
    """Terminate the child process abruptly without sending an IPC reply."""
    _ = request
    os._exit(42)


def unpicklable_return_clear_worker(request: ClearRequest) -> ClearResponse:
    """Return an unpicklable closure so parent/child IPC decoding fails with HTTP 500."""
    _ = request
    return cast(ClearResponse, lambda bad: bad)


def game_solve_no_pure_ne_worker(request: GameSolveRequest) -> GameSolveResponse:
    """Run ``game_solve_worker`` inside the child with zero pure Nash equilibria."""
    with patch("vitallink_core.game_theory.equilibrium.find_pure_nash", return_value=()):
        return game_solve_worker(request)


def response_validation_error_clear_worker(request: ClearRequest) -> ClearResponse:
    """Trigger a Pydantic ``ValidationError`` while constructing a response model."""
    _ = request
    return ClearResponse.model_validate({})


def pid_scenarios_generate_worker(request: ScenarioGenerateRequest) -> ScenarioGenerateResponse:
    """Record spawned child PID when ``surge_hospital`` uses ``H_PID|<path>``."""
    if request.surge_hospital.startswith("H_PID|"):
        pid_path = Path(request.surge_hospital.split("|", 1)[1])
        pid_path.write_text(str(os.getpid()), encoding="utf-8")
    return scenarios_generate_worker(request)


def slow_scenarios_generate_worker(request: ScenarioGenerateRequest) -> ScenarioGenerateResponse:
    """Record ``.started``, sleep, write ``.completed``, and call ``scenarios_generate_worker``."""
    sleep_seconds = 5.0
    marker_path: Path | None = None
    if request.surge_hospital.startswith("H_MARKER|"):
        _, raw_sleep, raw_marker = request.surge_hospital.split("|", 2)
        sleep_seconds = float(raw_sleep)
        marker_path = Path(raw_marker)
        marker_path.with_suffix(".started").write_text(
            f"{os.getpid()}\n{time.monotonic():.6f}",
            encoding="utf-8",
        )
    time.sleep(sleep_seconds)
    if marker_path is not None:
        marker_path.with_suffix(".completed").write_text(
            f"{os.getpid()}\n{time.monotonic():.6f}",
            encoding="utf-8",
        )
    return scenarios_generate_worker(request)
