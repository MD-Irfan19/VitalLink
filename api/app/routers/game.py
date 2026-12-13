"""Strategic game router (POST /api/game/solve)."""

from __future__ import annotations

from collections.abc import Callable

from fastapi import APIRouter, Depends

from app.limits import LiveExecutionCoordinator, get_execution_coordinator, validate_game_limits
from app.schemas import GameSolveRequest, GameSolveResponse
from app.workers import game_solve_worker

router = APIRouter(prefix="/api/game", tags=["game-theory"])


def get_game_solve_worker() -> Callable[[GameSolveRequest], GameSolveResponse]:
    """Resolve the top-level picklable strategic-game worker."""
    return game_solve_worker


@router.post(
    "/solve",
    response_model=GameSolveResponse,
    summary="Solve payoff table, Nash equilibria, social costs, PoA/PoS, and M3 benchmarks",
)
async def post_game_solve(
    request: GameSolveRequest,
    coordinator: LiveExecutionCoordinator = Depends(get_execution_coordinator),  # noqa: B008
    worker: Callable[[GameSolveRequest], GameSolveResponse] = Depends(get_game_solve_worker),  # noqa: B008
) -> GameSolveResponse:
    validate_game_limits(request)
    return await coordinator.execute(worker, request)
