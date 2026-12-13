"""Stage B tests for FastAPI application setup, /health, OpenAPI, and errors."""

from __future__ import annotations

import json
import math
from typing import cast

from fastapi import APIRouter, HTTPException
from fastapi.testclient import TestClient

from app.main import _sanitize_non_finite_json_values, app, create_app, get_core_version
from vitallink_core import __version__ as CORE_PACKAGE_VERSION


def test_health_endpoint_returns_core_version() -> None:
    client = TestClient(app)
    response = client.get("/health")
    assert response.status_code == 200
    payload = response.json()
    assert payload == {
        "status": "ok",
        "core_version": CORE_PACKAGE_VERSION,
    }
    assert payload["core_version"] == get_core_version()


def test_docs_and_openapi_schema_are_exposed() -> None:
    client = TestClient(app)

    docs_response = client.get("/docs")
    assert docs_response.status_code == 200
    assert "Swagger UI" in docs_response.text or "swagger-ui" in docs_response.text.lower()

    openapi_response = client.get("/openapi.json")
    assert openapi_response.status_code == 200
    schema = openapi_response.json()
    assert schema["info"]["title"] == "VitalLink API"
    assert schema["info"]["version"] == CORE_PACKAGE_VERSION
    assert "/health" in schema["paths"]
    assert "get" in schema["paths"]["/health"]
    assert "HealthResponse" in schema["components"]["schemas"]


def test_structured_http_and_unexpected_errors_include_core_version() -> None:
    test_app = create_app()
    probe_router = APIRouter()

    @probe_router.get("/__test_http_error")
    def _http_err() -> None:
        raise HTTPException(status_code=422, detail="Domain limit exceeded.")

    @probe_router.get("/__test_typed/{item_id}")
    def _typed_route(item_id: int) -> dict[str, int]:
        return {"item_id": item_id}

    @probe_router.get("/__test_unhandled")
    def _crash() -> None:
        raise RuntimeError("sensitive internal detail")

    test_app.include_router(probe_router)

    client = TestClient(test_app, raise_server_exceptions=False)

    not_found = client.get("/does-not-exist")
    assert not_found.status_code == 404
    assert not_found.json()["core_version"] == CORE_PACKAGE_VERSION

    http_err = client.get("/__test_http_error")
    assert http_err.status_code == 422
    assert http_err.json() == {
        "detail": "Domain limit exceeded.",
        "core_version": CORE_PACKAGE_VERSION,
    }

    validation_err = client.get("/__test_typed/not-an-int")
    assert validation_err.status_code == 422
    validation_payload = validation_err.json()
    assert validation_payload["core_version"] == CORE_PACKAGE_VERSION
    assert isinstance(validation_payload["detail"], list)

    internal_err = client.get("/__test_unhandled")
    assert internal_err.status_code == 500
    assert internal_err.json() == {
        "detail": "Internal server error.",
        "core_version": CORE_PACKAGE_VERSION,
    }
    assert "sensitive internal detail" not in internal_err.text
    assert "Traceback" not in internal_err.text


def test_sanitize_non_finite_json_values_unit() -> None:
    payload = {
        "nan_val": float("nan"),
        "pos_inf": float("inf"),
        "neg_inf": float("-inf"),
        "nested_list": [1, 2.5, True, False, "ok", float("nan"), (float("-inf"), None)],
        "nested_dict": {
            "bool_t": True,
            "bool_f": False,
            "zero": 0.0,
            "int_val": 42,
            "inner": {"bad": float("inf"), "text": "keep"},
        },
    }
    sanitized = _sanitize_non_finite_json_values(payload)
    serialized = json.dumps(sanitized, allow_nan=False)
    decoded = json.loads(serialized)

    assert decoded["nan_val"] == "NaN"
    assert decoded["pos_inf"] == "Infinity"
    assert decoded["neg_inf"] == "-Infinity"
    assert decoded["nested_list"] == [1, 2.5, True, False, "ok", "NaN", ["-Infinity", None]]

    nested_out = cast(dict[str, object], sanitized)["nested_dict"]
    assert isinstance(nested_out, dict)
    assert nested_out["bool_t"] is True and isinstance(nested_out["bool_t"], bool)
    assert nested_out["bool_f"] is False and isinstance(nested_out["bool_f"], bool)
    assert nested_out["zero"] == 0.0
    assert nested_out["int_val"] == 42
    assert nested_out["inner"] == {"bad": "Infinity", "text": "keep"}
    # Original input dict stays unmutated.
    assert math.isnan(cast(float, payload["nan_val"]))
