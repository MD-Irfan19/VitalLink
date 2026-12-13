"""Centralized live API limits, bounded concurrency, and process timeouts (Stage E1 & E2).

Offline experiments, CLI workflows, and ``vitallink_core`` batch analyses are
intentionally exempt from these live-endpoint bounds.
"""

from __future__ import annotations

import asyncio
import contextlib
import multiprocessing
import os
import pickle
import threading
import time
from collections.abc import Callable
from dataclasses import dataclass
from multiprocessing.connection import wait
from multiprocessing.process import BaseProcess
from typing import Any, TypeVar
from weakref import WeakKeyDictionary

import anyio
from fastapi import HTTPException, Request
from pydantic import ValidationError

from app.schemas import (
    ClearRequest,
    GameSolveRequest,
    RepeatedRequest,
    ScenarioGenerateRequest,
)

MAX_LIVE_HOSPITALS = 3
MAX_LIVE_SCENARIOS = 10
MAX_SCENARIO_GENERATION_HOSPITALS = 20
MAX_SCENARIO_GENERATION_SEED = 2**63 - 1
MAX_CONCURRENT_LIVE_TASKS = 2
LIVE_EXECUTION_TIMEOUT_SECONDS = 10.0
_CHILD_EXIT_GRACE_SECONDS = 1.0
_TERMINATE_GRACE_SECONDS = 0.5

TReq = TypeVar("TReq")
TRes = TypeVar("TRes")


@dataclass(frozen=True)
class ExecutionSettings:
    """Configuration for bounded live concurrency and monotonic execution deadlines."""

    max_concurrency: int = MAX_CONCURRENT_LIVE_TASKS
    timeout_seconds: float = LIVE_EXECUTION_TIMEOUT_SECONDS

    def __post_init__(self) -> None:
        if (
            isinstance(self.max_concurrency, bool)
            or not isinstance(self.max_concurrency, int)
            or self.max_concurrency < 1
        ):
            raise ValueError(
                f"max_concurrency must be a positive integer; got {self.max_concurrency!r}."
            )
        if (
            isinstance(self.timeout_seconds, bool)
            or not isinstance(self.timeout_seconds, (int, float))
            or self.timeout_seconds <= 0.0
        ):
            raise ValueError(
                f"timeout_seconds must be a positive number; got {self.timeout_seconds!r}."
            )


def load_execution_settings() -> ExecutionSettings:
    """Load bounded concurrency and timeout settings from environment overrides or defaults."""
    raw_conc = os.environ.get("VITALLINK_MAX_CONCURRENCY")
    raw_timeout = os.environ.get("VITALLINK_TIMEOUT_SECONDS")
    max_concurrency = MAX_CONCURRENT_LIVE_TASKS if raw_conc is None else int(raw_conc)
    timeout_seconds = LIVE_EXECUTION_TIMEOUT_SECONDS if raw_timeout is None else float(raw_timeout)
    return ExecutionSettings(max_concurrency=max_concurrency, timeout_seconds=timeout_seconds)


def enforce_hospital_limit(count: int) -> None:
    """Reject live requests exceeding ``MAX_LIVE_HOSPITALS`` with HTTP 422."""
    if count > MAX_LIVE_HOSPITALS:
        raise HTTPException(
            status_code=422,
            detail=(
                f"Live API requests support at most {MAX_LIVE_HOSPITALS} hospitals; "
                f"received {count}."
            ),
        )


def enforce_scenario_limit(count: int) -> None:
    """Reject live requests exceeding ``MAX_LIVE_SCENARIOS`` with HTTP 422."""
    if count > MAX_LIVE_SCENARIOS:
        raise HTTPException(
            status_code=422,
            detail=(
                f"Live API requests support at most {MAX_LIVE_SCENARIOS} scenarios; "
                f"received {count}."
            ),
        )


def validate_clear_limits(request: ClearRequest) -> None:
    """Validate live cardinality limits for ``POST /api/clear``."""
    enforce_hospital_limit(len(request.hospitals))


def validate_game_limits(request: GameSolveRequest) -> None:
    """Validate live cardinality limits for ``POST /api/game/solve``."""
    enforce_hospital_limit(len(request.hospitals))
    enforce_scenario_limit(len(request.scenarios))


def validate_repeated_limits(request: RepeatedRequest) -> None:
    """Validate live cardinality limits for ``POST /api/repeated`` across both input modes."""
    if request.supplied_payoffs is not None:
        enforce_hospital_limit(len(request.supplied_payoffs.players))
        return
    assert request.game is not None
    validate_game_limits(request.game)


def validate_scenario_generation_limits(request: ScenarioGenerateRequest) -> None:
    """Validate scenario-generation bounds and non-colliding canonical IDs before spawning."""
    n_hospitals = len(request.hospitals)
    if n_hospitals > MAX_SCENARIO_GENERATION_HOSPITALS:
        raise HTTPException(
            status_code=422,
            detail=(
                f"Scenario generation supports at most {MAX_SCENARIO_GENERATION_HOSPITALS} "
                f"hospitals per request; received {n_hospitals}."
            ),
        )
    if request.seed > MAX_SCENARIO_GENERATION_SEED:
        raise HTTPException(
            status_code=422,
            detail=(
                f"Scenario generation seed must be <= {MAX_SCENARIO_GENERATION_SEED}; "
                f"received {request.seed}."
            ),
        )
    canonical_ids = {
        "normal",
        f"surge_{request.surge_hospital}",
        f"surge_multi_{'_'.join(request.multi_surge_hospitals)}",
        f"surge_group_{request.surge_group}",
    }
    if len(canonical_ids) != 4:
        raise HTTPException(
            status_code=422,
            detail=(
                "Scenario generation inputs produce colliding canonical scenario identifiers "
                "between single-hospital, multi-hospital, and blood-group surges."
            ),
        )


def _spawn_worker_entrypoint(
    conn: Any,
    fn: Callable[[Any], Any],
    payload: Any,
) -> None:
    """Top-level child entrypoint running ``fn(payload)`` and returning a safe IPC tuple."""
    try:
        result = fn(payload)
        conn.send(("ok", result))
    except ValidationError as exc:
        conn.send(("internal_error", type(exc).__name__))
    except (ValueError, OverflowError) as exc:
        conn.send(("domain_error", str(exc)))
    except Exception as exc:
        conn.send(("internal_error", type(exc).__name__))
    finally:
        conn.close()


def _safe_close(conn: Any) -> None:
    if conn is None:
        return
    with contextlib.suppress(OSError):
        conn.close()


def _await_child_message(
    r_conn: Any,
    abort_r: Any,
    deadline: float,
    started_event: threading.Event,
    abort_event: threading.Event,
    done_event: threading.Event,
) -> tuple[str, Any]:
    """Block a helper thread (never the event loop) until IPC arrives, aborts, or times out."""
    started_event.set()
    try:
        if abort_event.is_set():
            return ("aborted", None)

        remaining = deadline - time.monotonic()
        if remaining <= 0.0:
            return ("timeout", None)

        ready = wait([r_conn, abort_r], timeout=remaining)
        if abort_event.is_set():
            return ("aborted", None)
        if not ready:
            return ("timeout", None)
        if abort_r in ready and r_conn not in ready:
            return ("aborted", None)

        try:
            envelope = r_conn.recv()
        except (EOFError, OSError, pickle.UnpicklingError):
            if abort_event.is_set():
                return ("aborted", None)
            return ("crashed", None)

        if not isinstance(envelope, tuple) or len(envelope) != 2:
            return ("crashed", None)
        return ("message", envelope)
    finally:
        done_event.set()


def _terminate_and_reap_process(
    proc: BaseProcess | None,
    connections: tuple[Any, ...],
    on_reaped: Callable[[int], None],
    force_terminate: bool,
    abort_w: Any = None,
    abort_event: threading.Event | None = None,
    ipc_started: threading.Event | None = None,
    ipc_done: threading.Event | None = None,
) -> int | None:
    """Signal IPC thread stop, stop/reap child, await IPC thread exit, then close pipes."""
    exit_code: int | None = None
    if abort_event is not None:
        abort_event.set()
    _safe_close(abort_w)
    try:
        if proc is not None:
            if not force_terminate and proc.is_alive():
                proc.join(timeout=_CHILD_EXIT_GRACE_SECONDS)
            if proc.is_alive():
                proc.terminate()
                proc.join(timeout=_TERMINATE_GRACE_SECONDS)
            if proc.is_alive():
                proc.kill()
                proc.join(timeout=_TERMINATE_GRACE_SECONDS)
            if proc.pid is not None:
                on_reaped(proc.pid)
            exit_code = proc.exitcode
    finally:
        if ipc_done is not None and ipc_started is not None and ipc_started.is_set():
            ipc_done.wait(timeout=_TERMINATE_GRACE_SECONDS)
        for conn in connections:
            _safe_close(conn)
    return exit_code


class LiveExecutionCoordinator:
    """Enforces bounded concurrency and hard spawn-process timeouts across endpoints."""

    def __init__(self, settings: ExecutionSettings | None = None) -> None:
        self.settings = load_execution_settings() if settings is None else settings
        self._lock = threading.Lock()
        self._semaphores: WeakKeyDictionary[asyncio.AbstractEventLoop, asyncio.Semaphore] = (
            WeakKeyDictionary()
        )
        self._active_children: dict[int, BaseProcess] = {}

    @property
    def active_child_pids(self) -> tuple[int, ...]:
        """Return PIDs of currently live/unreaped child processes."""
        with self._lock:
            return tuple(self._active_children.keys())

    def _get_semaphore(self) -> asyncio.Semaphore:
        loop = asyncio.get_running_loop()
        with self._lock:
            sem = self._semaphores.get(loop)
            if sem is None:
                sem = asyncio.Semaphore(self.settings.max_concurrency)
                self._semaphores[loop] = sem
            return sem

    def _register_child(self, proc: BaseProcess) -> None:
        if proc.pid is not None:
            with self._lock:
                self._active_children[proc.pid] = proc

    def _unregister_child(self, pid: int) -> None:
        with self._lock:
            self._active_children.pop(pid, None)

    async def execute(self, fn: Callable[[TReq], TRes], payload: TReq) -> TRes:
        """Run ``fn(payload)`` in an isolated spawned process within a single deadline."""
        deadline = time.monotonic() + self.settings.timeout_seconds
        semaphore = self._get_semaphore()

        remaining_for_slot = deadline - time.monotonic()
        if remaining_for_slot <= 0.0:
            raise HTTPException(
                status_code=504,
                detail=(
                    f"Live computation timed out after {self.settings.timeout_seconds:g}s "
                    "waiting for a concurrency slot."
                ),
            )

        acquired = False
        try:
            try:
                await asyncio.wait_for(semaphore.acquire(), timeout=remaining_for_slot)
                acquired = True
            except TimeoutError as exc:
                raise HTTPException(
                    status_code=504,
                    detail=(
                        f"Live computation timed out after {self.settings.timeout_seconds:g}s "
                        "waiting for a concurrency slot."
                    ),
                ) from exc

            return await self._run_spawned_with_deadline(fn, payload, deadline)
        finally:
            if acquired:
                semaphore.release()

    async def _reap_uninterruptibly(
        self,
        proc: BaseProcess | None,
        connections: tuple[Any, ...],
        force_terminate: bool,
        abort_w: Any = None,
        abort_event: threading.Event | None = None,
        ipc_started: threading.Event | None = None,
        ipc_done: threading.Event | None = None,
    ) -> int | None:
        """Complete child reaping and pipe closure even under repeated cancellations."""
        if abort_event is not None:
            abort_event.set()
        _safe_close(abort_w)
        loop = asyncio.get_running_loop()
        reap_future = loop.run_in_executor(
            None,
            _terminate_and_reap_process,
            proc,
            connections,
            self._unregister_child,
            force_terminate,
            abort_w,
            abort_event,
            ipc_started,
            ipc_done,
        )
        cancelled_exc: asyncio.CancelledError | None = None
        while not reap_future.done():
            try:
                with anyio.CancelScope(shield=True):
                    await asyncio.shield(reap_future)
            except asyncio.CancelledError as exc:
                if cancelled_exc is None:
                    cancelled_exc = exc
        exit_code = reap_future.result()
        if cancelled_exc is not None:
            raise cancelled_exc
        return exit_code

    async def _run_spawned_with_deadline(
        self,
        fn: Callable[[TReq], TRes],
        payload: TReq,
        deadline: float,
    ) -> TRes:
        remaining = deadline - time.monotonic()
        if remaining <= 0.0:
            raise HTTPException(
                status_code=504,
                detail=(
                    f"Live computation exceeded the {self.settings.timeout_seconds:g}s timeout "
                    "before starting worker process."
                ),
            )

        ctx = multiprocessing.get_context("spawn")
        r_conn: Any = None
        w_conn: Any = None
        abort_r: Any = None
        abort_w: Any = None
        proc: BaseProcess | None = None
        force_terminate = False
        abort_event = threading.Event()
        ipc_started = threading.Event()
        ipc_done = threading.Event()

        try:
            r_conn, w_conn = ctx.Pipe(duplex=False)
            abort_r, abort_w = ctx.Pipe(duplex=False)
            proc = ctx.Process(
                target=_spawn_worker_entrypoint,
                args=(w_conn, fn, payload),
                daemon=False,
            )

            await anyio.to_thread.run_sync(proc.start)
            self._register_child(proc)
            # Close the parent's copy of the child's write handle so abrupt exit yields EOF.
            _safe_close(w_conn)
            w_conn = None

            status, envelope = await anyio.to_thread.run_sync(
                _await_child_message,
                r_conn,
                abort_r,
                deadline,
                ipc_started,
                abort_event,
                ipc_done,
                abandon_on_cancel=True,
            )

            if status == "timeout":
                force_terminate = True
                raise HTTPException(
                    status_code=504,
                    detail=(
                        f"Live computation exceeded the {self.settings.timeout_seconds:g}s "
                        "execution timeout and was terminated."
                    ),
                )

            if status != "message":
                force_terminate = True
                raise HTTPException(
                    status_code=500,
                    detail="Worker process terminated unexpectedly.",
                )

            proc_to_reap = proc
            conns_to_close = (r_conn, w_conn, abort_r)
            abort_w_to_close = abort_w
            proc = None
            r_conn = None
            w_conn = None
            abort_r = None
            abort_w = None

            exit_code = await self._reap_uninterruptibly(
                proc=proc_to_reap,
                connections=conns_to_close,
                force_terminate=False,
                abort_w=abort_w_to_close,
                abort_event=abort_event,
                ipc_started=ipc_started,
                ipc_done=ipc_done,
            )

            kind, body = envelope
            if kind == "ok":
                if exit_code not in (0, None):
                    raise HTTPException(
                        status_code=500,
                        detail="Worker process exited abnormally after execution.",
                    )
                return body  # type: ignore[no-any-return]
            if kind == "domain_error":
                raise HTTPException(status_code=422, detail=str(body))
            raise HTTPException(status_code=500, detail="Internal server error.")
        except HTTPException:
            raise
        except BaseException:
            force_terminate = True
            abort_event.set()
            _safe_close(abort_w)
            abort_w = None
            raise
        finally:
            if proc is not None or any(
                conn is not None for conn in (r_conn, w_conn, abort_r, abort_w)
            ):
                await self._reap_uninterruptibly(
                    proc=proc,
                    connections=(r_conn, w_conn, abort_r),
                    force_terminate=force_terminate,
                    abort_w=abort_w,
                    abort_event=abort_event,
                    ipc_started=ipc_started,
                    ipc_done=ipc_done,
                )

    async def shutdown(self) -> None:
        """Terminate and reap any child processes still tracked during application shutdown."""
        with self._lock:
            stragglers = list(self._active_children.values())
        if not stragglers:
            return
        for proc in stragglers:
            await self._reap_uninterruptibly(
                proc=proc,
                connections=(),
                force_terminate=True,
            )


def get_execution_coordinator(request: Request) -> LiveExecutionCoordinator:
    """Resolve the FastAPI app's active ``LiveExecutionCoordinator`` instance."""
    coordinator: LiveExecutionCoordinator | None = getattr(
        request.app.state,
        "execution_coordinator",
        None,
    )
    if coordinator is None:
        coordinator = LiveExecutionCoordinator()
        request.app.state.execution_coordinator = coordinator
    return coordinator
