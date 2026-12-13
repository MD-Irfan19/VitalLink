"""Seeded synthetic scenario generation router (POST /api/scenarios/generate)."""

from __future__ import annotations

from collections.abc import Callable

from fastapi import APIRouter, Depends

from app.limits import (
    LiveExecutionCoordinator,
    get_execution_coordinator,
    validate_scenario_generation_limits,
)
from app.schemas import ScenarioGenerateRequest, ScenarioGenerateResponse
from app.workers import scenarios_generate_worker

router = APIRouter(prefix="/api/scenarios", tags=["scenarios"])


def get_scenarios_generate_worker() -> Callable[
    [ScenarioGenerateRequest], ScenarioGenerateResponse
]:
    """Resolve the top-level picklable scenario-generation worker."""
    return scenarios_generate_worker


@router.post(
    "/generate",
    response_model=ScenarioGenerateResponse,
    summary="Generate deterministic synthetic 4-scenario Poisson demand set",
    description=(
        "Generate a reproducible 4-scenario Omega set (normal, single-hospital surge, "
        "multi-hospital surge, and single-blood-group surge) using core seeded Poisson "
        "sampling driven by SeedSequence(seed).spawn(4). Produced demand values are "
        "synthetic simulation inputs, not forecasts or clinical recommendations."
    ),
)
async def post_generate_scenarios(
    request: ScenarioGenerateRequest,
    coordinator: LiveExecutionCoordinator = Depends(get_execution_coordinator),  # noqa: B008
    worker: Callable[[ScenarioGenerateRequest], ScenarioGenerateResponse] = Depends(  # noqa: B008
        get_scenarios_generate_worker
    ),
) -> ScenarioGenerateResponse:
    validate_scenario_generation_limits(request)
    return await coordinator.execute(worker, request)
