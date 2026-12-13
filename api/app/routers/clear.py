"""Allocation clearing and Lab demo-presets router (POST /api/clear, GET /api/presets)."""

from __future__ import annotations

from collections.abc import Callable

from fastapi import APIRouter, Depends

from app.limits import LiveExecutionCoordinator, get_execution_coordinator, validate_clear_limits
from app.schemas import ClearRequest, ClearResponse, PresetsResponse
from app.workers import clear_worker, presets_worker

router = APIRouter(prefix="/api", tags=["clearing"])


def get_clear_worker() -> Callable[[ClearRequest], ClearResponse]:
    """Resolve the top-level picklable clear worker."""
    return clear_worker


@router.get(
    "/presets",
    response_model=PresetsResponse,
    summary="Three deterministic synthetic demo presets for the Lab",
)
def get_presets() -> PresetsResponse:
    return presets_worker()


@router.post(
    "/clear",
    response_model=ClearResponse,
    summary="Clear one demand scenario using core local-first and min-cost flow",
)
async def post_clear(
    request: ClearRequest,
    coordinator: LiveExecutionCoordinator = Depends(get_execution_coordinator),  # noqa: B008
    worker: Callable[[ClearRequest], ClearResponse] = Depends(get_clear_worker),  # noqa: B008
) -> ClearResponse:
    validate_clear_limits(request)
    return await coordinator.execute(worker, request)
