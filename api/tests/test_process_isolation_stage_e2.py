"""Stage E2 tests: process isolation, bounded concurrency, and enforceable timeouts."""

from __future__ import annotations

import asyncio
import ctypes
import json
import os
import sys
import time
from pathlib import Path
from typing import cast

import anyio
import httpx
import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

from app.limits import (
    LIVE_EXECUTION_TIMEOUT_SECONDS,
    MAX_CONCURRENT_LIVE_TASKS,
    ExecutionSettings,
    LiveExecutionCoordinator,
    load_execution_settings,
)
from app.main import create_app
from app.routers.clear import get_clear_worker
from app.routers.game import get_game_solve_worker
from app.routers.repeated import get_repeated_worker
from app.schemas import (
    ClearRequest,
    ClearResponse,
    ErrorResponse,
    GameSolveResponse,
    RepeatedResponse,
)
from tests.spawn_doubles import (
    abrupt_exit_clear_worker,
    domain_error_clear_worker,
    overflow_error_clear_worker,
    pid_clear_worker,
    pid_game_solve_worker,
    pid_repeated_worker,
    response_validation_error_clear_worker,
    slow_clear_worker,
    slow_game_solve_worker,
    slow_repeated_worker,
    unexpected_error_clear_worker,
    unpicklable_return_clear_worker,
)
from vitallink_core import __version__ as CORE_VERSION

_REPO_ROOT = Path(__file__).resolve().parents[2]
_WAIT_TIMEOUT = 0x00000102
_SYNCHRONIZE = 0x00100000


def _is_pid_running(pid: int) -> bool:
    """Return True if an OS process with ``pid`` appears alive."""
    if pid <= 0:
        return False
    if sys.platform == "win32":
        kernel32 = ctypes.windll.kernel32
        handle = kernel32.OpenProcess(_SYNCHRONIZE, False, pid)
        if not handle:
            return False
        try:
            wait_rc = int(kernel32.WaitForSingleObject(handle, 0))
            return wait_rc == _WAIT_TIMEOUT
        finally:
            kernel32.CloseHandle(handle)
    try:
        os.kill(pid, 0)
    except ProcessLookupError:
        return False
    except PermissionError:
        return True
    return True


def _wait_for_pid_exit(pid: int, timeout: float = 2.0) -> bool:
    """Poll briefly until ``pid`` is no longer alive on the OS."""
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        if not _is_pid_running(pid):
            return True
        time.sleep(0.02)
    return not _is_pid_running(pid)


def _worked_clear_payload(
    *, scenario_name: str | None = None, sharing_a: float = 1.0
) -> dict[str, object]:
    worked = json.loads(
        (_REPO_ROOT / "core" / "tests" / "golden" / "worked_example.json").read_text("utf-8")
    )
    inputs = worked["inputs"]
    scenario_obj: dict[str, object] = {
        "id": "worked",
        "probability": 1.0,
        "demand": inputs["demand"],
    }
    if scenario_name is not None:
        scenario_obj["name"] = scenario_name
    return {
        "hospitals": [
            {
                "id": hid,
                "inventory": inputs["inventory"][hid],
                "reserve": inputs["reserve"][hid],
            }
            for hid in worked["hospitals"]
        ],
        "weights": {
            "lambda_s": 1000,
            "lambda_t": 1,
            "lambda_p": 2,
            "eta_bar": 50,
            "kappa": 1,
            "theta": 0.5,
        },
        "transport_costs": {},
        "scenario": scenario_obj,
        "mechanism": "M1",
        "profile": {"A": sharing_a, "B": 0, "C": 0},
    }


def _two_hospital_game_payload(*, first_scenario_name: str | None = None) -> dict[str, object]:
    s1: dict[str, object] = {
        "id": "normal",
        "name": first_scenario_name if first_scenario_name is not None else "Normal",
        "probability": 0.6,
        "demand": {
            "H1": {"O-": 2, "O+": 6},
            "H2": {"O-": 2, "O+": 8},
        },
    }
    s2: dict[str, object] = {
        "id": "surge",
        "name": "Surge",
        "probability": 0.4,
        "demand": {
            "H1": {"O-": 2, "O+": 8},
            "H2": {"O-": 3, "O+": 12},
        },
    }
    return {
        "hospitals": [
            {
                "id": "H1",
                "name": "Donor Hub",
                "inventory": {"O-": 4, "O+": 10},
                "reserve": {"O-": 0, "O+": 2},
            },
            {
                "id": "H2",
                "name": "Surge General",
                "inventory": {"O-": 1, "O+": 4},
                "reserve": {"O-": 0, "O+": 1},
            },
        ],
        "weights": {
            "lambda_s": 1000,
            "lambda_t": 1,
            "lambda_p": 2,
            "eta_bar": 20,
            "kappa": 1,
            "theta": 0.5,
        },
        "transport_costs": {
            "H1": {"H1": 0, "H2": 2},
            "H2": {"H1": 2, "H2": 0},
        },
        "scenarios": [s1, s2],
        "mechanism": "M1",
    }


def _supplied_repeated_payload() -> dict[str, object]:
    return {
        "target": "full_sharing",
        "discount_factor": 0.5,
        "supplied_payoffs": {
            "players": ["A", "B"],
            "sharing_levels": [0, 1],
            "entries": [
                {"profile": [0, 0], "payoffs": [5, 5]},
                {"profile": [0, 1], "payoffs": [10, 3]},
                {"profile": [1, 0], "payoffs": [3, 10]},
                {"profile": [1, 1], "payoffs": [8, 8]},
            ],
        },
    }


def _create_isolated_app(settings: ExecutionSettings) -> tuple[object, LiveExecutionCoordinator]:
    test_app = create_app()
    coordinator = LiveExecutionCoordinator(settings)
    test_app.state.execution_coordinator = coordinator
    return test_app, coordinator


def test_centralized_execution_constants_and_settings_validation() -> None:
    assert MAX_CONCURRENT_LIVE_TASKS == 2
    assert LIVE_EXECUTION_TIMEOUT_SECONDS == 10.0

    defaults = load_execution_settings()
    assert defaults.max_concurrency == 2
    assert defaults.timeout_seconds == 10.0

    default_app = create_app()
    coordinator = cast(LiveExecutionCoordinator, default_app.state.execution_coordinator)
    assert coordinator.settings == defaults

    with pytest.raises(ValueError, match="max_concurrency"):
        ExecutionSettings(max_concurrency=0, timeout_seconds=10.0)
    with pytest.raises(ValueError, match="timeout_seconds"):
        ExecutionSettings(max_concurrency=2, timeout_seconds=0.0)


def test_computational_endpoints_run_in_spawned_child_processes(tmp_path: Path) -> None:
    test_app, coordinator = _create_isolated_app(
        ExecutionSettings(max_concurrency=2, timeout_seconds=10.0)
    )
    from fastapi import FastAPI

    fastapi_app = cast(FastAPI, test_app)
    fastapi_app.dependency_overrides[get_clear_worker] = lambda: pid_clear_worker
    fastapi_app.dependency_overrides[get_game_solve_worker] = lambda: pid_game_solve_worker
    fastapi_app.dependency_overrides[get_repeated_worker] = lambda: pid_repeated_worker

    clear_pid_file = tmp_path / "clear.pid"
    game_pid_file = tmp_path / "game.pid"
    rep_pid_file = tmp_path / "repeated.pid"

    parent_pid = os.getpid()
    with TestClient(fastapi_app) as client:
        r_clear = client.post(
            "/api/clear",
            json=_worked_clear_payload(scenario_name=json.dumps({"pid_file": str(clear_pid_file)})),
        )
        assert r_clear.status_code == 200
        clear_parsed = ClearResponse.model_validate(r_clear.json())
        assert clear_parsed.core_version == CORE_VERSION
        assert clear_parsed.total_unmet == 3

        r_game = client.post(
            "/api/game/solve",
            json=_two_hospital_game_payload(
                first_scenario_name=json.dumps({"pid_file": str(game_pid_file)})
            ),
        )
        assert r_game.status_code == 200
        game_parsed = GameSolveResponse.model_validate(r_game.json())
        assert game_parsed.core_version == CORE_VERSION

        r_rep = client.post(
            "/api/repeated",
            json={
                "target": "social_optimum",
                "discount_factor": 0.85,
                "game": _two_hospital_game_payload(
                    first_scenario_name=json.dumps({"pid_file": str(rep_pid_file)})
                ),
            },
        )
        assert r_rep.status_code == 200
        rep_parsed = RepeatedResponse.model_validate(r_rep.json())
        assert rep_parsed.core_version == CORE_VERSION

    for pid_file in (clear_pid_file, game_pid_file, rep_pid_file):
        child_pid = int(pid_file.read_text("utf-8").strip())
        assert child_pid != parent_pid
        assert _wait_for_pid_exit(child_pid)

    assert coordinator.active_child_pids == ()


def test_timeout_terminates_slow_workers_across_all_computational_endpoints(tmp_path: Path) -> None:
    from fastapi import FastAPI

    test_app, coordinator = _create_isolated_app(
        ExecutionSettings(max_concurrency=2, timeout_seconds=1.2)
    )
    fastapi_app = cast(FastAPI, test_app)
    fastapi_app.dependency_overrides[get_clear_worker] = lambda: slow_clear_worker
    fastapi_app.dependency_overrides[get_game_solve_worker] = lambda: slow_game_solve_worker
    fastapi_app.dependency_overrides[get_repeated_worker] = lambda: slow_repeated_worker

    clear_marker = tmp_path / "slow_clear"
    game_marker = tmp_path / "slow_game"
    rep_marker = tmp_path / "slow_rep"

    with TestClient(fastapi_app) as client:
        t0 = time.monotonic()
        r_clear = client.post(
            "/api/clear",
            json=_worked_clear_payload(
                scenario_name=json.dumps({"marker": str(clear_marker), "sleep": 5.0})
            ),
        )
        clear_elapsed = time.monotonic() - t0
        assert r_clear.status_code == 504
        err_clear = ErrorResponse.model_validate(r_clear.json())
        assert err_clear.core_version == CORE_VERSION
        assert isinstance(err_clear.detail, str)
        assert "timeout" in err_clear.detail.lower()
        assert clear_elapsed < 3.5
        assert clear_marker.with_suffix(".started").exists()
        assert not clear_marker.with_suffix(".completed").exists()
        assert coordinator.active_child_pids == ()
        clear_pid = int(clear_marker.with_suffix(".started").read_text("utf-8").splitlines()[0])
        assert _wait_for_pid_exit(clear_pid)

        t1 = time.monotonic()
        r_game = client.post(
            "/api/game/solve",
            json=_two_hospital_game_payload(
                first_scenario_name=json.dumps({"marker": str(game_marker), "sleep": 5.0})
            ),
        )
        game_elapsed = time.monotonic() - t1
        assert r_game.status_code == 504
        ErrorResponse.model_validate(r_game.json())
        assert game_elapsed < 3.5
        assert game_marker.with_suffix(".started").exists()
        assert not game_marker.with_suffix(".completed").exists()
        assert coordinator.active_child_pids == ()
        game_pid = int(game_marker.with_suffix(".started").read_text("utf-8").splitlines()[0])
        assert _wait_for_pid_exit(game_pid)

        t2 = time.monotonic()
        r_rep = client.post(
            "/api/repeated",
            json={
                "target": "social_optimum",
                "discount_factor": 0.85,
                "game": _two_hospital_game_payload(
                    first_scenario_name=json.dumps({"marker": str(rep_marker), "sleep": 5.0})
                ),
            },
        )
        rep_elapsed = time.monotonic() - t2
        assert r_rep.status_code == 504
        ErrorResponse.model_validate(r_rep.json())
        assert rep_elapsed < 3.5
        assert rep_marker.with_suffix(".started").exists()
        assert not rep_marker.with_suffix(".completed").exists()
        assert coordinator.active_child_pids == ()
        rep_pid = int(rep_marker.with_suffix(".started").read_text("utf-8").splitlines()[0])
        assert _wait_for_pid_exit(rep_pid)


def test_bounded_concurrency_and_monotonic_queue_deadline(tmp_path: Path) -> None:
    from fastapi import FastAPI

    async def _run() -> None:
        # Part 1: 4 concurrent requests under max_concurrency=2 must all finish cleanly
        # while never running more than 2 child processes concurrently.
        app_cap, coord_cap = _create_isolated_app(
            ExecutionSettings(max_concurrency=2, timeout_seconds=10.0)
        )
        fastapi_cap = cast(FastAPI, app_cap)
        fastapi_cap.dependency_overrides[get_clear_worker] = lambda: slow_clear_worker

        peak_active_markers = 0
        peak_coordinator_pids = 0
        stop_monitor = False

        async def _monitor() -> None:
            nonlocal peak_active_markers, peak_coordinator_pids
            while not stop_monitor:
                peak_active_markers = max(
                    peak_active_markers,
                    len(list(tmp_path.glob("cap_*.active"))),
                )
                peak_coordinator_pids = max(
                    peak_coordinator_pids,
                    len(coord_cap.active_child_pids),
                )
                await asyncio.sleep(0.02)

        transport = httpx.ASGITransport(app=fastapi_cap)
        async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as ac:
            monitor_task = asyncio.create_task(_monitor())
            try:
                requests = [
                    ac.post(
                        "/api/clear",
                        json=_worked_clear_payload(
                            scenario_name=json.dumps(
                                {"marker": str(tmp_path / f"cap_{idx}"), "sleep": 0.45}
                            )
                        ),
                    )
                    for idx in range(4)
                ]
                responses = await asyncio.gather(*requests)
            finally:
                stop_monitor = True
                await monitor_task

        for resp in responses:
            assert resp.status_code == 200
            assert ClearResponse.model_validate(resp.json()).total_unmet == 3
        for idx in range(4):
            assert (tmp_path / f"cap_{idx}.completed").exists()
        assert peak_active_markers <= 2
        assert peak_coordinator_pids <= 2
        assert coord_cap.active_child_pids == ()

        # Part 2: Monotonic deadline spans semaphore wait + spawn + execution (never reset).
        app_mono, coord_mono = _create_isolated_app(
            ExecutionSettings(max_concurrency=1, timeout_seconds=1.9)
        )
        fastapi_mono = cast(FastAPI, app_mono)
        fastapi_mono.dependency_overrides[get_clear_worker] = lambda: slow_clear_worker

        mono_transport = httpx.ASGITransport(app=fastapi_mono)
        async with httpx.AsyncClient(transport=mono_transport, base_url="http://testserver") as ac:

            async def _send(tag: str, delay_before: float, sleep_sec: float) -> httpx.Response:
                if delay_before > 0:
                    await asyncio.sleep(delay_before)
                return await ac.post(
                    "/api/clear",
                    json=_worked_clear_payload(
                        scenario_name=json.dumps(
                            {"marker": str(tmp_path / tag), "sleep": sleep_sec}
                        )
                    ),
                )

            r1, r2 = await asyncio.gather(
                _send("m1", 0.0, 0.70),
                _send("m2", 0.05, 0.90),
            )

        # r1 finishes cleanly (~1.25s < 1.9s).
        assert r1.status_code == 200
        # r2 spent ~1.20s queued behind r1, leaving ~0.70s < (spawn + 0.90s sleep) -> 504.
        assert r2.status_code == 504
        err2 = ErrorResponse.model_validate(r2.json())
        assert isinstance(err2.detail, str)
        assert "timeout" in err2.detail.lower()
        assert coord_mono.active_child_pids == ()

        # Part 3: Verify semaphore-wait 504 when all slots remain occupied past deadline.
        app_slot, coord_slot = _create_isolated_app(
            ExecutionSettings(max_concurrency=1, timeout_seconds=0.2)
        )
        fastapi_slot = cast(FastAPI, app_slot)
        sem = coord_slot._get_semaphore()
        await sem.acquire()
        try:
            slot_transport = httpx.ASGITransport(app=fastapi_slot)
            async with httpx.AsyncClient(
                transport=slot_transport, base_url="http://testserver"
            ) as ac:
                r_slot = await ac.post("/api/clear", json=_worked_clear_payload())
        finally:
            sem.release()

        assert r_slot.status_code == 504
        err_slot = ErrorResponse.model_validate(r_slot.json())
        assert isinstance(err_slot.detail, str)
        assert "concurrency slot" in err_slot.detail.lower()
        assert coord_slot.active_child_pids == ()

    anyio.run(_run)


def test_child_errors_crashes_and_unpicklable_replies_map_cleanly_without_tracebacks() -> None:
    from fastapi import FastAPI

    test_app, coordinator = _create_isolated_app(
        ExecutionSettings(max_concurrency=2, timeout_seconds=10.0)
    )
    fastapi_app = cast(FastAPI, test_app)
    payload = _worked_clear_payload()

    with TestClient(fastapi_app) as client:
        for worker_fn in (domain_error_clear_worker, overflow_error_clear_worker):
            fastapi_app.dependency_overrides[get_clear_worker] = lambda fn=worker_fn: fn
            resp = client.post("/api/clear", json=payload)
            assert resp.status_code == 422
            err = ErrorResponse.model_validate(resp.json())
            assert err.core_version == CORE_VERSION
            assert isinstance(err.detail, str)
            assert "Synthetic" in err.detail
            assert "Traceback" not in err.detail

        fastapi_app.dependency_overrides[get_clear_worker] = lambda: unexpected_error_clear_worker
        r_unexpected = client.post("/api/clear", json=payload)
        assert r_unexpected.status_code == 500
        err_unexpected = ErrorResponse.model_validate(r_unexpected.json())
        assert err_unexpected.detail == "Internal server error."
        assert "SECRET_INTERNAL_STACK_DETAIL_DO_NOT_EXPOSE" not in r_unexpected.text
        assert "Traceback" not in r_unexpected.text

        fastapi_app.dependency_overrides[get_clear_worker] = lambda: abrupt_exit_clear_worker
        r_exit = client.post("/api/clear", json=payload)
        assert r_exit.status_code == 500
        err_exit = ErrorResponse.model_validate(r_exit.json())
        assert err_exit.detail == "Worker process terminated unexpectedly."

        fastapi_app.dependency_overrides[get_clear_worker] = lambda: unpicklable_return_clear_worker
        r_unpicklable = client.post("/api/clear", json=payload)
        assert r_unpicklable.status_code == 500
        ErrorResponse.model_validate(r_unpicklable.json())

        fastapi_app.dependency_overrides[get_clear_worker] = lambda: (
            response_validation_error_clear_worker
        )
        r_resp_validation = client.post("/api/clear", json=payload)
        assert r_resp_validation.status_code == 500
        err_resp_val = ErrorResponse.model_validate(r_resp_validation.json())
        assert err_resp_val.detail == "Internal server error."

        openapi = client.get("/openapi.json").json()
        for path in ("/api/clear", "/api/game/solve", "/api/repeated"):
            assert "504" in openapi["paths"][path]["post"]["responses"]

    assert coordinator.active_child_pids == ()


def test_cancellation_reaps_child_before_slot_release(tmp_path: Path) -> None:
    from fastapi import FastAPI

    async def _run() -> None:
        test_app, coordinator = _create_isolated_app(
            ExecutionSettings(max_concurrency=1, timeout_seconds=10.0)
        )
        fastapi_app = cast(FastAPI, test_app)
        fastapi_app.dependency_overrides[get_clear_worker] = lambda: slow_clear_worker

        marker = tmp_path / "cancelled_worker"
        started_path = marker.with_suffix(".started")

        async def _slow_call() -> ClearResponse:
            res = await coordinator.execute(
                slow_clear_worker,
                _parse_clear_request(
                    _worked_clear_payload(
                        scenario_name=json.dumps({"marker": str(marker), "sleep": 8.0})
                    )
                ),
            )
            return res

        task = asyncio.create_task(_slow_call())
        deadline = time.monotonic() + 5.0
        while not started_path.exists():
            if time.monotonic() >= deadline:
                task.cancel()
                raise AssertionError("Spawned child worker did not start within 5 seconds.")
            await asyncio.sleep(0.02)

        child_pid = int(started_path.read_text("utf-8").splitlines()[0])
        assert coordinator.active_child_pids == (child_pid,)
        assert _is_pid_running(child_pid)

        task.cancel()
        with pytest.raises(asyncio.CancelledError):
            await task

        # Shielded cleanup must finish reaping the child before releasing the single slot.
        remaining_pids: tuple[int, ...] = coordinator.active_child_pids
        assert remaining_pids == ()
        assert not marker.with_suffix(".completed").exists()
        assert _wait_for_pid_exit(child_pid)

        # Concurrency slot must be free now for normal HTTP execution.
        fastapi_app.dependency_overrides.clear()
        transport = httpx.ASGITransport(app=fastapi_app)
        async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as ac:
            ok_resp = await ac.post("/api/clear", json=_worked_clear_payload())
        assert ok_resp.status_code == 200
        assert ClearResponse.model_validate(ok_resp.json()).total_unmet == 3

    anyio.run(_run)


def test_event_loop_remains_responsive_while_child_executes(tmp_path: Path) -> None:
    from fastapi import FastAPI

    async def _run() -> None:
        test_app, coordinator = _create_isolated_app(
            ExecutionSettings(max_concurrency=2, timeout_seconds=10.0)
        )
        fastapi_app = cast(FastAPI, test_app)
        fastapi_app.dependency_overrides[get_clear_worker] = lambda: slow_clear_worker

        marker = tmp_path / "loop_probe"
        started_path = marker.with_suffix(".started")
        transport = httpx.ASGITransport(app=fastapi_app)
        async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as ac:
            slow_task = asyncio.create_task(
                ac.post(
                    "/api/clear",
                    json=_worked_clear_payload(
                        scenario_name=json.dumps({"marker": str(marker), "sleep": 1.2})
                    ),
                )
            )
            deadline = time.monotonic() + 5.0
            while not started_path.exists():
                if time.monotonic() >= deadline:
                    slow_task.cancel()
                    raise AssertionError("Slow worker did not start in time.")
                await asyncio.sleep(0.02)

            health_latencies: list[float] = []
            for _ in range(3):
                t0 = time.monotonic()
                h_resp = await ac.get("/health")
                health_latencies.append(time.monotonic() - t0)
                assert h_resp.status_code == 200

            slow_resp = await slow_task

        assert max(health_latencies) < 0.25
        assert slow_resp.status_code == 200
        assert ClearResponse.model_validate(slow_resp.json()).total_unmet == 3
        assert coordinator.active_child_pids == ()

    anyio.run(_run)


def test_anyio_cancel_scope_prompts_cleanup_without_waiting_for_deadline(tmp_path: Path) -> None:
    from fastapi import FastAPI

    async def _run() -> None:
        test_app, coordinator = _create_isolated_app(
            ExecutionSettings(max_concurrency=1, timeout_seconds=10.0)
        )
        fastapi_app = cast(FastAPI, test_app)
        fastapi_app.dependency_overrides[get_clear_worker] = lambda: slow_clear_worker

        marker_scope = tmp_path / "anyio_scope_cancel"
        started_scope = marker_scope.with_suffix(".started")
        outcome: dict[str, object] = {}

        async def _worker_task(scope: anyio.CancelScope) -> None:
            with scope:
                resp = await coordinator.execute(
                    slow_clear_worker,
                    _parse_clear_request(
                        _worked_clear_payload(
                            scenario_name=json.dumps({"marker": str(marker_scope), "sleep": 8.0})
                        )
                    ),
                )
                outcome["response"] = resp

        cancel_scope = anyio.CancelScope()
        t_cancel = 0.0
        async with anyio.create_task_group() as tg:
            tg.start_soon(_worker_task, cancel_scope)
            deadline = time.monotonic() + 5.0
            while not started_scope.exists():
                if time.monotonic() >= deadline:
                    cancel_scope.cancel()
                    raise AssertionError("Spawned child worker did not start within 5 seconds.")
                await anyio.sleep(0.02)

            child_pid = int(started_scope.read_text("utf-8").splitlines()[0])
            assert coordinator.active_child_pids == (child_pid,)
            assert _is_pid_running(child_pid)
            t_cancel = time.monotonic()
            cancel_scope.cancel()

        elapsed_after_cancel = time.monotonic() - t_cancel
        assert cancel_scope.cancelled_caught is True
        assert "response" not in outcome
        # Must cancel promptly rather than stalling until the 10.0s deadline.
        assert elapsed_after_cancel < 2.5
        assert not marker_scope.with_suffix(".completed").exists()
        rem_pids: tuple[int, ...] = coordinator.active_child_pids
        assert rem_pids == ()
        assert _wait_for_pid_exit(child_pid)

        # Verify move_on_after deadline wrapper also exits early cleanly (< 10s deadline).
        marker_moa = tmp_path / "anyio_moa_cancel"
        t0_moa = time.monotonic()
        with anyio.move_on_after(0.8) as moa_scope:
            await coordinator.execute(
                slow_clear_worker,
                _parse_clear_request(
                    _worked_clear_payload(
                        scenario_name=json.dumps({"marker": str(marker_moa), "sleep": 8.0})
                    )
                ),
            )
        moa_elapsed = time.monotonic() - t0_moa
        assert moa_scope.cancelled_caught is True
        assert moa_elapsed < 3.0
        assert not marker_moa.with_suffix(".completed").exists()
        rem_moa: tuple[int, ...] = coordinator.active_child_pids
        assert rem_moa == ()
        if marker_moa.with_suffix(".started").exists():
            moa_pid = int(marker_moa.with_suffix(".started").read_text("utf-8").splitlines()[0])
            assert _wait_for_pid_exit(moa_pid)

        # Single slot must be available after AnyIO cancellations.
        fastapi_app.dependency_overrides.clear()
        transport = httpx.ASGITransport(app=fastapi_app)
        async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as ac:
            ok_resp = await ac.post("/api/clear", json=_worked_clear_payload())
        assert ok_resp.status_code == 200
        assert ClearResponse.model_validate(ok_resp.json()).total_unmet == 3

    anyio.run(_run)


def test_competing_request_waits_until_cancelled_child_reap_completes(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from fastapi import FastAPI

    import app.limits as limits_mod

    orig_reap = limits_mod._terminate_and_reap_process
    reap_events: list[str] = []
    marker1 = tmp_path / "competing_1"
    pid2_file = tmp_path / "competing_2.pid"
    target_pid: int | None = None

    def _delayed_reap(*args: object, **kwargs: object) -> int | None:
        proc_arg = args[0] if args else kwargs.get("proc")
        is_target = getattr(proc_arg, "pid", None) == target_pid and target_pid is not None
        if is_target:
            reap_events.append("reap_started")
            assert not pid2_file.exists()
        rc = orig_reap(*args, **kwargs)  # type: ignore[arg-type]
        if is_target:
            time.sleep(0.25)
            assert not pid2_file.exists()
            reap_events.append("reap_finished")
        return rc

    monkeypatch.setattr(limits_mod, "_terminate_and_reap_process", _delayed_reap)

    async def _run() -> None:
        nonlocal target_pid
        test_app, coordinator = _create_isolated_app(
            ExecutionSettings(max_concurrency=1, timeout_seconds=10.0)
        )
        fastapi_app = cast(FastAPI, test_app)
        fastapi_app.dependency_overrides[get_clear_worker] = lambda: slow_clear_worker

        started1 = marker1.with_suffix(".started")
        task1 = asyncio.create_task(
            coordinator.execute(
                slow_clear_worker,
                _parse_clear_request(
                    _worked_clear_payload(
                        scenario_name=json.dumps({"marker": str(marker1), "sleep": 8.0})
                    )
                ),
            )
        )
        deadline = time.monotonic() + 5.0
        while not started1.exists():
            if time.monotonic() >= deadline:
                task1.cancel()
                raise AssertionError("First worker did not start within 5 seconds.")
            await asyncio.sleep(0.02)

        pid1 = int(started1.read_text("utf-8").splitlines()[0])
        target_pid = pid1
        task2 = asyncio.create_task(
            coordinator.execute(
                pid_clear_worker,
                _parse_clear_request(
                    _worked_clear_payload(scenario_name=json.dumps({"pid_file": str(pid2_file)}))
                ),
            )
        )
        await asyncio.sleep(0.05)
        assert not pid2_file.exists()

        task1.cancel()
        with pytest.raises(asyncio.CancelledError):
            await task1

        res2 = await task2
        assert res2.total_unmet == 3
        assert pid2_file.exists()
        pid2 = int(pid2_file.read_text("utf-8").strip())
        assert _wait_for_pid_exit(pid1)
        assert _wait_for_pid_exit(pid2)
        assert reap_events[:2] == ["reap_started", "reap_finished"]
        assert coordinator.active_child_pids == ()
        assert not marker1.with_suffix(".completed").exists()
        _ = fastapi_app

    anyio.run(_run)


def test_repeated_raw_task_cancel_during_cleanup_preserves_slot_and_reaps(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    import threading

    import app.limits as limits_mod

    orig_reap = limits_mod._terminate_and_reap_process
    reap_entered = threading.Event()
    marker1 = tmp_path / "double_cancel_1"
    pid2_file = tmp_path / "double_cancel_2.pid"
    target_pid: int | None = None
    hold_window_observed = False

    def _holding_reap(*args: object, **kwargs: object) -> int | None:
        nonlocal hold_window_observed
        proc_arg = args[0] if args else kwargs.get("proc")
        is_target = getattr(proc_arg, "pid", None) == target_pid and target_pid is not None
        if is_target:
            reap_entered.set()
        rc = orig_reap(*args, **kwargs)  # type: ignore[arg-type]
        if is_target:
            time.sleep(0.30)
            hold_window_observed = not pid2_file.exists()
        return rc

    monkeypatch.setattr(limits_mod, "_terminate_and_reap_process", _holding_reap)

    async def _run() -> None:
        nonlocal target_pid
        coordinator = LiveExecutionCoordinator(
            ExecutionSettings(max_concurrency=1, timeout_seconds=10.0)
        )
        started1 = marker1.with_suffix(".started")
        task1 = asyncio.create_task(
            coordinator.execute(
                slow_clear_worker,
                _parse_clear_request(
                    _worked_clear_payload(
                        scenario_name=json.dumps({"marker": str(marker1), "sleep": 8.0})
                    )
                ),
            )
        )
        deadline = time.monotonic() + 5.0
        while not started1.exists():
            if time.monotonic() >= deadline:
                task1.cancel()
                raise AssertionError("First worker did not start within 5 seconds.")
            await asyncio.sleep(0.02)

        pid1 = int(started1.read_text("utf-8").splitlines()[0])
        target_pid = pid1
        task2 = asyncio.create_task(
            coordinator.execute(
                pid_clear_worker,
                _parse_clear_request(
                    _worked_clear_payload(scenario_name=json.dumps({"pid_file": str(pid2_file)}))
                ),
            )
        )

        # First cancellation enters guarded reap cleanup.
        task1.cancel()
        deadline_reap = time.monotonic() + 5.0
        while not reap_entered.is_set():
            if time.monotonic() >= deadline_reap:
                raise AssertionError("Reap handler was not entered in time.")
            await asyncio.sleep(0.01)

        # Deliver repeated raw asyncio task cancellations while cleanup is active.
        task1.cancel()
        await asyncio.sleep(0.05)
        task1.cancel()
        await asyncio.sleep(0.05)
        assert not task2.done()
        assert not pid2_file.exists()

        with pytest.raises(asyncio.CancelledError):
            await task1

        res2 = await task2
        assert res2.total_unmet == 3
        assert hold_window_observed is True
        assert pid2_file.exists()
        pid2 = int(pid2_file.read_text("utf-8").strip())
        assert _wait_for_pid_exit(pid1)
        assert _wait_for_pid_exit(pid2)
        assert coordinator.active_child_pids == ()
        assert not marker1.with_suffix(".completed").exists()

    anyio.run(_run)


def test_shutdown_terminates_and_reaps_active_child_processes(tmp_path: Path) -> None:
    async def _run() -> None:
        coordinator = LiveExecutionCoordinator(
            ExecutionSettings(max_concurrency=2, timeout_seconds=10.0)
        )
        marker = tmp_path / "shutdown_worker"
        started_path = marker.with_suffix(".started")

        active_task = asyncio.create_task(
            coordinator.execute(
                slow_clear_worker,
                _parse_clear_request(
                    _worked_clear_payload(
                        scenario_name=json.dumps({"marker": str(marker), "sleep": 8.0})
                    )
                ),
            )
        )
        deadline = time.monotonic() + 5.0
        while not started_path.exists():
            if time.monotonic() >= deadline:
                active_task.cancel()
                raise AssertionError("Active worker did not start within 5 seconds.")
            await asyncio.sleep(0.02)

        child_pid = int(started_path.read_text("utf-8").splitlines()[0])
        assert coordinator.active_child_pids == (child_pid,)
        assert _is_pid_running(child_pid)

        await coordinator.shutdown()

        rem_pids: tuple[int, ...] = coordinator.active_child_pids
        assert rem_pids == ()
        assert _wait_for_pid_exit(child_pid)
        assert not marker.with_suffix(".completed").exists()

        with pytest.raises(HTTPException) as exc_info:
            await active_task
        assert exc_info.value.status_code == 500

    anyio.run(_run)


def _parse_clear_request(raw: dict[str, object]) -> ClearRequest:
    return ClearRequest.model_validate(raw)
