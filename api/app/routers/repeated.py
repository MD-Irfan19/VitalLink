"""Repeated-game Grim Trigger router (POST /api/repeated)."""

from __future__ import annotations

from collections.abc import Callable

from fastapi import APIRouter, Depends

from app.limits import (
    LiveExecutionCoordinator,
    get_execution_coordinator,
    validate_repeated_limits,
)
from app.schemas import RepeatedRequest, RepeatedResponse
from app.workers import repeated_worker

router = APIRouter(prefix="/api", tags=["repeated-game"])


def get_repeated_worker() -> Callable[[RepeatedRequest], RepeatedResponse]:
    """Resolve the top-level picklable repeated-game worker."""
    return repeated_worker


@router.post(
    "/repeated",
    response_model=RepeatedResponse,
    summary="Compute Model 4 Grim Trigger thresholds and PD validity checks",
)
async def post_repeated(
    request: RepeatedRequest,
    coordinator: LiveExecutionCoordinator = Depends(get_execution_coordinator),  # noqa: B008
    worker: Callable[[RepeatedRequest], RepeatedResponse] = Depends(get_repeated_worker),  # noqa: B008
) -> RepeatedResponse:
    validate_repeated_limits(request)
    return await coordinator.execute(worker, request)
