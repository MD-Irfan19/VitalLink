"""FastAPI application entrypoint and router registration for VitalLink."""

from __future__ import annotations

import math
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.limits import LiveExecutionCoordinator, load_execution_settings
from app.routers import clear, compat, experiments, game, repeated, scenarios
from app.schemas import ErrorResponse, HealthResponse
from app.workers import get_core_version as get_core_version


def _http_exception_handler(_request: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, StarletteHTTPException)
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.detail, "core_version": get_core_version()},
        headers=dict(exc.headers) if exc.headers else None,
    )


def _sanitize_non_finite_json_values(value: object) -> object:
    """Recursively replace non-finite floats so JSON serialization remains RFC-compliant."""
    if isinstance(value, bool):
        return value
    if isinstance(value, float):
        if math.isnan(value):
            return "NaN"
        if math.isinf(value):
            return "Infinity" if value > 0.0 else "-Infinity"
        return value
    if isinstance(value, (list, tuple)):
        return [_sanitize_non_finite_json_values(item) for item in value]
    if isinstance(value, dict):
        return {k: _sanitize_non_finite_json_values(v) for k, v in value.items()}
    return value


def _validation_exception_handler(_request: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, RequestValidationError)
    encoded_errors = _sanitize_non_finite_json_values(jsonable_encoder(exc.errors()))
    return JSONResponse(
        status_code=422,
        content={
            "detail": encoded_errors,
            "core_version": get_core_version(),
        },
    )


def _unhandled_exception_handler(_request: Request, _exc: Exception) -> JSONResponse:
    return JSONResponse(
        status_code=500,
        content={
            "detail": "Internal server error.",
            "core_version": get_core_version(),
        },
    )


@asynccontextmanager
async def _lifespan(application: FastAPI) -> AsyncIterator[None]:
    try:
        yield
    finally:
        coordinator: LiveExecutionCoordinator | None = getattr(
            application.state,
            "execution_coordinator",
            None,
        )
        if coordinator is not None:
            await coordinator.shutdown()


def create_app() -> FastAPI:
    """Construct the FastAPI application with OpenAPI, routers, and structured error handling."""
    core_version = get_core_version()
    application = FastAPI(
        title="VitalLink API",
        description=(
            "Thin FastAPI wrapper exposing vitallink_core mathematical, "
            "optimization, and game-theoretic models."
        ),
        version=core_version,
        docs_url="/docs",
        openapi_url="/openapi.json",
        lifespan=_lifespan,
        responses={
            422: {"model": ErrorResponse, "description": "Validation or limit error"},
            500: {"model": ErrorResponse, "description": "Unexpected internal error"},
            504: {"model": ErrorResponse, "description": "Execution timeout"},
        },
    )
    application.state.execution_coordinator = LiveExecutionCoordinator(load_execution_settings())

    application.add_exception_handler(StarletteHTTPException, _http_exception_handler)
    application.add_exception_handler(RequestValidationError, _validation_exception_handler)
    application.add_exception_handler(Exception, _unhandled_exception_handler)

    application.include_router(compat.router)
    application.include_router(clear.router)
    application.include_router(game.router)
    application.include_router(repeated.router)
    application.include_router(scenarios.router)
    application.include_router(experiments.router)

    @application.get(
        "/health",
        response_model=HealthResponse,
        tags=["system"],
        summary="API liveness and core version",
    )
    def health() -> HealthResponse:
        return HealthResponse(status="ok", core_version=get_core_version())

    return application


app = create_app()
