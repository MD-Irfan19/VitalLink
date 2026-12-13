"""Compatibility router (GET /api/compat)."""

from __future__ import annotations

from fastapi import APIRouter

from app.schemas import CompatResponse
from app.workers import compat_worker

router = APIRouter(prefix="/api", tags=["compatibility"])


@router.get(
    "/compat",
    response_model=CompatResponse,
    summary="ABO/Rh compatibility matrix, antigen sets, derivations, and theorems T1-T7",
)
def get_compatibility() -> CompatResponse:
    return compat_worker()
