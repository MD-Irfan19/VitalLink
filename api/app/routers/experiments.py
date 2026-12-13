"""Published experiment artifacts router (GET /api/experiments & /{run_id})."""

from __future__ import annotations

from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException

from app.schemas import ExperimentDetailResponse, ExperimentListResponse
from app.workers import get_experiment_worker, list_experiments_worker, resolve_results_dir

router = APIRouter(prefix="/api/experiments", tags=["experiments"])


def get_results_dir() -> Path:
    """FastAPI dependency resolving the experiment results root."""
    return resolve_results_dir()


@router.get(
    "",
    response_model=ExperimentListResponse,
    summary="List published experiment runs",
)
def list_experiments(
    results_dir: Path = Depends(get_results_dir),  # noqa: B008
) -> ExperimentListResponse:
    return list_experiments_worker(results_dir)


@router.get(
    "/{run_id}",
    response_model=ExperimentDetailResponse,
    summary="Fetch manifest and published summary bundle for a published run",
)
def get_experiment(
    run_id: str,
    results_dir: Path = Depends(get_results_dir),  # noqa: B008
) -> ExperimentDetailResponse:
    try:
        return get_experiment_worker(run_id, results_dir)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except (ValueError, OSError) as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
