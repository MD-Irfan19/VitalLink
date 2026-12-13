"""Stage F tests for explicit CORS configuration, preflight handling, and strict validation."""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.main import DEFAULT_CORS_ORIGIN, create_app, load_cors_origins
from app.schemas import ErrorResponse
from vitallink_core import __version__ as CORE_VERSION


def test_cors_default_origin_allows_vite_dev_and_blocks_others(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.delenv("VITALLINK_CORS_ORIGINS", raising=False)
    assert load_cors_origins() == (DEFAULT_CORS_ORIGIN,)

    test_app = create_app()
    client = TestClient(test_app)

    # Allowed default origin on GET /health
    ok_health = client.get("/health", headers={"Origin": DEFAULT_CORS_ORIGIN})
    assert ok_health.status_code == 200
    assert ok_health.headers.get("access-control-allow-origin") == DEFAULT_CORS_ORIGIN
    assert ok_health.headers.get("access-control-allow-credentials") is None

    # Disallowed localhost port or foreign domain must not receive allow-origin header
    for disallowed_origin in ("http://localhost:3000", "https://evil.example.com"):
        blocked = client.get("/health", headers={"Origin": disallowed_origin})
        assert blocked.status_code == 200
        assert "access-control-allow-origin" not in blocked.headers


def test_cors_explicit_additional_origins_preflight_and_errors(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv(
        "VITALLINK_CORS_ORIGINS",
        " http://localhost:5173 , HTTPS://VitalLink.Example.org:8443 ",
    )
    assert load_cors_origins() == (
        "http://localhost:5173",
        "https://vitallink.example.org:8443",
    )

    test_app = create_app()
    client = TestClient(test_app)

    # Allowed additional configured origin
    ok_compat = client.get(
        "/api/compat",
        headers={"Origin": "https://vitallink.example.org:8443"},
    )
    assert ok_compat.status_code == 200
    assert (
        ok_compat.headers.get("access-control-allow-origin") == "https://vitallink.example.org:8443"
    )

    # Preflight OPTIONS for allowed origin + allowed method/headers
    preflight_ok = client.options(
        "/api/clear",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "Content-Type, Accept",
        },
    )
    assert preflight_ok.status_code == 200
    assert preflight_ok.headers.get("access-control-allow-origin") == "http://localhost:5173"
    allow_methods = preflight_ok.headers.get("access-control-allow-methods", "")
    for required_method in ("GET", "POST", "OPTIONS"):
        assert required_method in allow_methods
    assert "DELETE" not in allow_methods
    allow_headers = preflight_ok.headers.get("access-control-allow-headers", "").lower()
    assert "content-type" in allow_headers
    assert "accept" in allow_headers

    # Preflight OPTIONS for disallowed origin receives 400 and no allow-origin header
    preflight_bad = client.options(
        "/api/clear",
        headers={
            "Origin": "https://unauthorized.example.com",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "Content-Type",
        },
    )
    assert preflight_bad.status_code == 400
    assert "access-control-allow-origin" not in preflight_bad.headers

    # Structured 422 ErrorResponse continues working with CORS header on allowed origin
    bad_req = client.post(
        "/api/clear",
        json={"hospitals": []},
        headers={"Origin": "http://localhost:5173"},
    )
    assert bad_req.status_code == 422
    assert bad_req.headers.get("access-control-allow-origin") == "http://localhost:5173"
    parsed_err = ErrorResponse.model_validate(bad_req.json())
    assert parsed_err.core_version == CORE_VERSION


def test_cors_empty_env_uses_default_without_error(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("VITALLINK_CORS_ORIGINS", "")
    assert load_cors_origins() == (DEFAULT_CORS_ORIGIN,)


@pytest.mark.parametrize(
    "raw_value",
    [
        "*",
        "http://localhost:5173,*",
        "https://*.example.com",
        "   ",
        "http://localhost:5173,",
        ",http://localhost:5173",
        "http://localhost:5173, ,https://app.example.com",
        "localhost:5173",
        "ftp://localhost:5173",
        "http://localhost:5173/",
        "http://localhost:5173/api",
        "http://localhost:5173?foo=bar",
        "http://localhost:5173?",
        "http://localhost:5173#frag",
        "http://user:pass@localhost:5173",
        "http://localhost:99999",
        "http://",
    ],
)
def test_cors_rejects_invalid_wildcards_empty_entries_and_malformed_origins(
    monkeypatch: pytest.MonkeyPatch,
    raw_value: str,
) -> None:
    monkeypatch.setenv("VITALLINK_CORS_ORIGINS", raw_value)
    with pytest.raises(ValueError):
        load_cors_origins()
    with pytest.raises(ValueError):
        create_app()
