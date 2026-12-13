"""Stage E3 tests for ``POST /api/scenarios/generate``."""

from __future__ import annotations

import json
import math
import os
import time
from pathlib import Path
from typing import Any, cast

import anyio
import numpy as np
import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.limits import (
    LIVE_EXECUTION_TIMEOUT_SECONDS,
    MAX_CONCURRENT_LIVE_TASKS,
    MAX_SCENARIO_GENERATION_HOSPITALS,
    MAX_SCENARIO_GENERATION_SEED,
    ExecutionSettings,
    LiveExecutionCoordinator,
)
from app.main import app, create_app
from app.routers.scenarios import get_scenarios_generate_worker
from app.schemas import (
    BLOOD_GROUPS,
    ErrorResponse,
    ScenarioGenerateRequest,
    ScenarioGenerateResponse,
)
from tests.spawn_doubles import pid_scenarios_generate_worker, slow_scenarios_generate_worker
from tests.test_process_isolation_stage_e2 import _is_pid_running, _wait_for_pid_exit
from vitallink_core import __version__ as CORE_VERSION
from vitallink_core.config import BloodGroup
from vitallink_core.simulation.demand import sample_poisson_demand
from vitallink_core.simulation.scenarios import (
    NamedScenario,
    ScenarioSet,
    build_standard_scenario_set,
)
from vitallink_core.types import Scenario


def _sample_generate_payload(*, n_hospitals: int = 3, seed: int = 20261207) -> dict[str, object]:
    hospitals = [f"H{i + 1}" for i in range(n_hospitals)]
    base_demand: dict[str, dict[str, float]] = {
        h: {
            "O-": 6.0 + i,
            "O+": 12.0 + 2 * i,
            "A-": 4.0 + i,
            "A+": 9.0 + i,
            "B-": 2.0,
            "B+": 5.0,
            "AB-": 0.0,
            "AB+": 3.0,
        }
        for i, h in enumerate(hospitals)
    }
    return {
        "hospitals": hospitals,
        "base_demand": base_demand,
        "surge_hospital": "H2",
        "multi_surge_hospitals": ["H1", hospitals[-1]],
        "surge_group": "O-",
        "hospital_surge_multiplier": 2.0,
        "multi_surge_multiplier": 1.5,
        "group_surge_multiplier": 2.25,
        "probabilities": [0.4, 0.25, 0.2, 0.15],
        "seed": seed,
    }


def test_generate_scenarios_success_supports_five_hospitals_and_preserves_structure() -> None:
    client = TestClient(app)

    for n_hospitals in (3, 5):
        payload = _sample_generate_payload(n_hospitals=n_hospitals, seed=12345)
        resp = client.post("/api/scenarios/generate", json=payload)
        assert resp.status_code == 200
        raw = resp.json()
        parsed = ScenarioGenerateResponse.model_validate(raw)

        assert parsed.core_version == CORE_VERSION
        assert parsed.seed == 12345
        assert len(parsed.omega_set_id) == 64
        assert "not a demand forecast" in parsed.synthetic_data_notice.lower()
        assert [s.kind for s in parsed.scenarios] == [
            "normal",
            "single_hospital_surge",
            "multi_hospital_surge",
            "single_group_surge",
        ]
        assert [s.probability for s in parsed.scenarios] == [0.4, 0.25, 0.2, 0.15]

        hospitals = cast(list[str], payload["hospitals"])
        for scen in parsed.scenarios:
            assert list(scen.demand.keys()) == hospitals
            for h_id in hospitals:
                h_demand = scen.demand[h_id]
                assert list(h_demand.keys()) == list(BLOOD_GROUPS)
                for group in BLOOD_GROUPS:
                    qty = h_demand[group]
                    assert isinstance(qty, int) and qty >= 0
                assert h_demand["AB-"] == 0


def test_generate_scenarios_is_deterministic_for_same_seed_and_varies_across_seeds() -> None:
    client = TestClient(app)
    payload_a = _sample_generate_payload(seed=424242)
    payload_b = _sample_generate_payload(seed=424243)

    resp1 = client.post("/api/scenarios/generate", json=payload_a)
    resp2 = client.post("/api/scenarios/generate", json=payload_a)
    assert resp1.status_code == 200 and resp2.status_code == 200
    assert resp1.json() == resp2.json()
    parsed1 = ScenarioGenerateResponse.model_validate(resp1.json())
    parsed2 = ScenarioGenerateResponse.model_validate(resp2.json())
    assert parsed1.omega_set_id == parsed2.omega_set_id

    resp_diff = client.post("/api/scenarios/generate", json=payload_b)
    assert resp_diff.status_code == 200
    parsed_diff = ScenarioGenerateResponse.model_validate(resp_diff.json())
    assert parsed_diff.seed == 424243
    assert [s.id for s in parsed_diff.scenarios] == [s.id for s in parsed1.scenarios]
    assert [s.probability for s in parsed_diff.scenarios] == [
        s.probability for s in parsed1.scenarios
    ]
    assert parsed_diff.omega_set_id != parsed1.omega_set_id
    assert [s.demand for s in parsed_diff.scenarios] != [s.demand for s in parsed1.scenarios]


def test_generate_scenarios_validation_and_limits_reject_before_worker() -> None:
    test_app = create_app()
    worker_calls = 0

    def _forbid_worker(_req: ScenarioGenerateRequest) -> ScenarioGenerateResponse:
        nonlocal worker_calls
        worker_calls += 1
        raise AssertionError("Worker must not run when validation or API limits reject.")

    test_app.dependency_overrides[get_scenarios_generate_worker] = lambda: _forbid_worker
    client = TestClient(test_app)

    base = _sample_generate_payload()
    invalid_payloads: list[dict[str, object]] = [
        {**base, "hospitals": []},
        {**base, "hospitals": ["   ", "H2", "H3"]},
        {**base, "hospitals": ["H1"]},
        {**base, "hospitals": ["H1", "H1", "H2"]},
        {
            **base,
            "hospitals": [f"H{i + 1}" for i in range(MAX_SCENARIO_GENERATION_HOSPITALS + 1)],
        },
        {**base, "base_demand": {"H1": {"O-": -1.0}}},
        {**base, "base_demand": {"H1": {"O-": True}}},
        {**base, "base_demand": {"H1": {"X+": 5.0}}},
        {**base, "base_demand": {"UNKNOWN": {"O-": 5.0}}},
        {**base, "probabilities": [0.4, 0.25, 0.2]},
        {**base, "probabilities": [0.4, 0.25, 0.2, 0.1, 0.05]},
        {**base, "probabilities": [1.2, 0.0, 0.0, 0.0]},
        {**base, "probabilities": [-0.1, 0.5, 0.4, 0.2]},
        {**base, "probabilities": [0.4, 0.25, 0.2, 0.25]},
        {**base, "surge_hospital": "UNKNOWN"},
        {**base, "multi_surge_hospitals": ["H1"]},
        {**base, "multi_surge_hospitals": ["H1", "H1"]},
        {**base, "multi_surge_hospitals": ["H1", "UNKNOWN"]},
        {**base, "surge_group": "X-"},
        {**base, "hospital_surge_multiplier": -0.5},
        {**base, "multi_surge_multiplier": -1.0},
        {**base, "group_surge_multiplier": -2.0},
        {**base, "seed": -1},
        {**base, "seed": True},
        {**base, "seed": MAX_SCENARIO_GENERATION_SEED + 1},
        {**base, "unexpected_field": 123},
        # Colliding canonical IDs: surge_group_O- vs surge_{surge_hospital}
        {
            **base,
            "hospitals": ["group_O-", "H2", "H3"],
            "base_demand": {"group_O-": {"O-": 5.0}},
            "surge_hospital": "group_O-",
            "multi_surge_hospitals": ["group_O-", "H2"],
        },
        # Missing required seed field
        {k: v for k, v in base.items() if k != "seed"},
        # Missing required surge_hospital field
        {k: v for k, v in base.items() if k != "surge_hospital"},
    ]

    for bad_payload in invalid_payloads:
        resp = client.post("/api/scenarios/generate", json=bad_payload)
        assert resp.status_code == 422, f"Expected 422 for payload={bad_payload}"
        err = ErrorResponse.model_validate(resp.json())
        assert err.core_version == CORE_VERSION

    assert worker_calls == 0

    # Absurdly large Poisson rate cleanly maps child ValueError to HTTP 422.
    test_app.dependency_overrides.clear()
    huge_rate_payload = {**base, "base_demand": {"H1": {"O+": 1e30}}}
    resp_huge = client.post("/api/scenarios/generate", json=huge_rate_payload)
    assert resp_huge.status_code == 422
    err_huge = ErrorResponse.model_validate(resp_huge.json())
    assert err_huge.core_version == CORE_VERSION


def test_generate_scenarios_spawn_isolation_timeout_and_cancellation(tmp_path: Path) -> None:
    # 1. Verify child OS PID differs from parent and process is reaped cleanly.
    pid_file = tmp_path / "gen.pid"
    pid_hospital = f"H_PID|{pid_file}"
    app_pid = create_app()
    coordinator_pid = LiveExecutionCoordinator(
        ExecutionSettings(max_concurrency=2, timeout_seconds=10.0)
    )
    app_pid.state.execution_coordinator = coordinator_pid
    app_pid.dependency_overrides[get_scenarios_generate_worker] = lambda: (
        pid_scenarios_generate_worker
    )

    pid_payload = {
        "hospitals": [pid_hospital, "H2", "H3"],
        "base_demand": {pid_hospital: {"O+": 5.0}, "H2": {"O+": 7.0}, "H3": {"O+": 4.0}},
        "surge_hospital": pid_hospital,
        "multi_surge_hospitals": [pid_hospital, "H3"],
        "surge_group": "O+",
        "seed": 77,
    }
    parent_pid = os.getpid()
    with TestClient(app_pid) as client:
        ok_resp = client.post("/api/scenarios/generate", json=pid_payload)
    assert ok_resp.status_code == 200
    ScenarioGenerateResponse.model_validate(ok_resp.json())
    assert pid_file.exists()
    child_pid = int(pid_file.read_text("utf-8").strip())
    assert child_pid != parent_pid
    assert _wait_for_pid_exit(child_pid)
    assert coordinator_pid.active_child_pids == ()

    # 2. Verify enforced 504 timeout terminates spawned child.
    slow_marker = tmp_path / "gen_timeout"
    slow_hospital = f"H_MARKER|5.0|{slow_marker}"
    app_to = create_app()
    coordinator_to = LiveExecutionCoordinator(
        ExecutionSettings(max_concurrency=2, timeout_seconds=1.2)
    )
    app_to.state.execution_coordinator = coordinator_to
    app_to.dependency_overrides[get_scenarios_generate_worker] = lambda: (
        slow_scenarios_generate_worker
    )

    slow_payload = {
        "hospitals": [slow_hospital, "H2", "H3"],
        "base_demand": {slow_hospital: {"O+": 5.0}},
        "surge_hospital": slow_hospital,
        "multi_surge_hospitals": [slow_hospital, "H3"],
        "surge_group": "O+",
        "seed": 88,
    }
    with TestClient(app_to) as client:
        t0 = time.monotonic()
        r_to = client.post("/api/scenarios/generate", json=slow_payload)
        elapsed_to = time.monotonic() - t0
    assert r_to.status_code == 504
    err_to = ErrorResponse.model_validate(r_to.json())
    assert err_to.core_version == CORE_VERSION
    assert elapsed_to < 3.5
    assert slow_marker.with_suffix(".started").exists()
    assert not slow_marker.with_suffix(".completed").exists()
    to_pid = int(slow_marker.with_suffix(".started").read_text("utf-8").splitlines()[0])
    assert _wait_for_pid_exit(to_pid)
    assert coordinator_to.active_child_pids == ()

    # 3. Verify AnyIO CancelScope cancellation terminates child promptly and frees slot.
    async def _run_cancel() -> None:
        cancel_marker = tmp_path / "gen_cancel"
        started_path = cancel_marker.with_suffix(".started")
        cancel_hospital = f"H_MARKER|8.0|{cancel_marker}"
        req_cancel = ScenarioGenerateRequest.model_validate(
            {
                "hospitals": [cancel_hospital, "H2", "H3"],
                "base_demand": {cancel_hospital: {"O+": 5.0}},
                "surge_hospital": cancel_hospital,
                "multi_surge_hospitals": [cancel_hospital, "H3"],
                "surge_group": "O+",
                "seed": 99,
            }
        )
        coord_cancel = LiveExecutionCoordinator(
            ExecutionSettings(
                max_concurrency=MAX_CONCURRENT_LIVE_TASKS,
                timeout_seconds=LIVE_EXECUTION_TIMEOUT_SECONDS,
            )
        )
        scope = anyio.CancelScope()
        t_cancel = 0.0

        async def _call() -> Any:
            with scope:
                return await coord_cancel.execute(slow_scenarios_generate_worker, req_cancel)

        async with anyio.create_task_group() as tg:
            tg.start_soon(_call)
            deadline = time.monotonic() + 5.0
            while not started_path.exists():
                if time.monotonic() >= deadline:
                    scope.cancel()
                    raise AssertionError("Spawned scenario worker did not start in time.")
                await anyio.sleep(0.02)

            cancel_pid = int(started_path.read_text("utf-8").splitlines()[0])
            assert coord_cancel.active_child_pids == (cancel_pid,)
            assert _is_pid_running(cancel_pid)
            t_cancel = time.monotonic()
            scope.cancel()

        assert time.monotonic() - t_cancel < 2.5
        assert scope.cancelled_caught is True
        assert not cancel_marker.with_suffix(".completed").exists()
        rem_pids: tuple[int, ...] = coord_cancel.active_child_pids
        assert rem_pids == ()
        assert _wait_for_pid_exit(cancel_pid)

    anyio.run(_run_cancel)


def test_generate_scenarios_openapi_and_docs_contract() -> None:
    default_app = create_app()
    assert (
        default_app.state.execution_coordinator.settings.max_concurrency
        == MAX_CONCURRENT_LIVE_TASKS
    )
    assert (
        default_app.state.execution_coordinator.settings.timeout_seconds
        == LIVE_EXECUTION_TIMEOUT_SECONDS
    )

    client = TestClient(app)
    assert client.get("/docs").status_code == 200
    schema = client.get("/openapi.json").json()
    path_item = schema["paths"]["/api/scenarios/generate"]
    op = path_item["post"]
    assert "SeedSequence" in op["description"]
    assert "synthetic" in op["description"].lower()
    req_ref = op["requestBody"]["content"]["application/json"]["schema"]["$ref"]
    assert req_ref.endswith("/ScenarioGenerateRequest")
    assert set(["200", "422", "500", "504"]).issubset(op["responses"].keys())
    resp_ref = op["responses"]["200"]["content"]["application/json"]["schema"]["$ref"]
    assert resp_ref.endswith("/ScenarioGenerateResponse")
    for status_code in ("422", "500", "504"):
        err_schema = op["responses"][status_code]["content"]["application/json"]["schema"]
        assert "$ref" in err_schema or status_code == "422"


def test_generate_scenarios_matches_independent_core_calls() -> None:
    payload = _sample_generate_payload(n_hospitals=3, seed=987654321)
    client = TestClient(app)
    api_resp = client.post("/api/scenarios/generate", json=payload)
    assert api_resp.status_code == 200
    parsed = ScenarioGenerateResponse.model_validate(api_resp.json())

    # Independently invoke core builders + SeedSequence + sample_poisson_demand + ScenarioSet.
    hospitals = tuple(cast(list[str], payload["hospitals"]))
    raw_base = cast(dict[str, dict[str, float]], payload["base_demand"])
    base_rates: dict[tuple[str, BloodGroup], float] = {
        (h, cast(BloodGroup, g)): float(rate)
        for h, gm in raw_base.items()
        for g, rate in gm.items()
    }
    probs = tuple(cast(list[float], payload["probabilities"]))
    template = build_standard_scenario_set(
        hospitals=hospitals,
        base_demand=base_rates,
        surge_hospital=cast(str, payload["surge_hospital"]),
        multi_surge_hospitals=tuple(cast(list[str], payload["multi_surge_hospitals"])),
        surge_group=cast(BloodGroup, payload["surge_group"]),
        hospital_surge_multiplier=cast(float, payload["hospital_surge_multiplier"]),
        multi_surge_multiplier=cast(float, payload["multi_surge_multiplier"]),
        group_surge_multiplier=cast(float, payload["group_surge_multiplier"]),
        probabilities=cast(tuple[float, float, float, float], probs),
    )

    streams = np.random.SeedSequence(cast(int, payload["seed"])).spawn(4)
    core_realized: list[NamedScenario] = []
    for tmpl, child_seq in zip(template.scenarios, streams, strict=True):
        h_mults = (
            {h: tmpl.surge_multiplier for h in tmpl.surge_hospitals}
            if tmpl.kind in ("single_hospital_surge", "multi_hospital_surge")
            else None
        )
        g_mults = (
            {g: tmpl.surge_multiplier for g in tmpl.surge_groups}
            if tmpl.kind == "single_group_surge"
            else None
        )
        sampled = sample_poisson_demand(
            hospitals=hospitals,
            base_rates=base_rates,
            rng=np.random.default_rng(child_seq),
            hospital_multipliers=h_mults,
            group_multipliers=g_mults,
        )
        core_realized.append(
            NamedScenario(
                id=tmpl.id,
                scenario=Scenario(demand=sampled, probability=tmpl.scenario.probability),
                kind=tmpl.kind,
                description=tmpl.description,
                surge_hospitals=tmpl.surge_hospitals,
                surge_groups=tmpl.surge_groups,
                surge_multiplier=tmpl.surge_multiplier,
            )
        )
    core_set = ScenarioSet(scenarios=tuple(core_realized))

    assert parsed.omega_set_id == core_set.omega_set_id
    assert len(parsed.scenarios) == len(core_set.scenarios)
    for api_scen, core_ns in zip(parsed.scenarios, core_set.scenarios, strict=True):
        assert api_scen.id == core_ns.id
        assert api_scen.kind == core_ns.kind
        assert api_scen.description == core_ns.description
        assert api_scen.probability == core_ns.scenario.probability
        assert api_scen.surge_hospitals == list(core_ns.surge_hospitals)
        assert api_scen.surge_groups == list(core_ns.surge_groups)
        assert api_scen.surge_multiplier == core_ns.surge_multiplier
        for h in hospitals:
            for g in BLOOD_GROUPS:
                assert api_scen.demand[h][g] == core_ns.scenario.demand[(h, g)]

    # Verify JSON round-trip determinism.
    round_trip = json.loads(parsed.model_dump_json())
    assert round_trip["omega_set_id"] == core_set.omega_set_id


@pytest.mark.parametrize(
    ("n_hospitals", "seed"),
    [
        pytest.param(2, 12345, id="min_hospitals_2"),
        pytest.param(MAX_SCENARIO_GENERATION_HOSPITALS, 12345, id="max_hospitals_20"),
        pytest.param(3, 0, id="min_seed_0"),
        pytest.param(3, MAX_SCENARIO_GENERATION_SEED, id="max_seed_i64"),
    ],
)
def test_generate_scenarios_valid_boundary_inputs(n_hospitals: int, seed: int) -> None:
    payload = _sample_generate_payload(n_hospitals=n_hospitals, seed=seed)
    hospitals = cast(list[str], payload["hospitals"])
    client = TestClient(app)

    resp = client.post("/api/scenarios/generate", json=payload)
    assert resp.status_code == 200
    parsed = ScenarioGenerateResponse.model_validate(resp.json())

    assert parsed.core_version == CORE_VERSION
    assert parsed.seed == seed
    assert len(parsed.scenarios) == 4
    assert [s.kind for s in parsed.scenarios] == [
        "normal",
        "single_hospital_surge",
        "multi_hospital_surge",
        "single_group_surge",
    ]
    for scen in parsed.scenarios:
        assert list(scen.demand.keys()) == hospitals
        for hospital_id in hospitals:
            assert list(scen.demand[hospital_id].keys()) == list(BLOOD_GROUPS)
            for group in BLOOD_GROUPS:
                qty = scen.demand[hospital_id][group]
                assert isinstance(qty, int) and qty >= 0


@pytest.mark.parametrize(
    "mutator",
    [
        pytest.param({"hospital_surge_multiplier": True}, id="hospital_mult_true"),
        pytest.param({"hospital_surge_multiplier": False}, id="hospital_mult_false"),
        pytest.param({"multi_surge_multiplier": True}, id="multi_mult_true"),
        pytest.param({"multi_surge_multiplier": False}, id="multi_mult_false"),
        pytest.param({"group_surge_multiplier": True}, id="group_mult_true"),
        pytest.param({"group_surge_multiplier": False}, id="group_mult_false"),
        pytest.param({"hospital_surge_multiplier": "NaN"}, id="hospital_mult_nan_str"),
        pytest.param({"hospital_surge_multiplier": "Infinity"}, id="hospital_mult_pos_inf_str"),
        pytest.param({"hospital_surge_multiplier": "-Infinity"}, id="hospital_mult_neg_inf_str"),
        pytest.param({"multi_surge_multiplier": "NaN"}, id="multi_mult_nan_str"),
        pytest.param({"multi_surge_multiplier": "Infinity"}, id="multi_mult_pos_inf_str"),
        pytest.param({"multi_surge_multiplier": "-Infinity"}, id="multi_mult_neg_inf_str"),
        pytest.param({"group_surge_multiplier": "NaN"}, id="group_mult_nan_str"),
        pytest.param({"group_surge_multiplier": "Infinity"}, id="group_mult_pos_inf_str"),
        pytest.param({"group_surge_multiplier": "-Infinity"}, id="group_mult_neg_inf_str"),
        pytest.param({"probabilities": [True, 0.25, 0.2, 0.15]}, id="prob_true"),
        pytest.param({"probabilities": [False, 0.5, 0.3, 0.2]}, id="prob_false"),
        pytest.param({"probabilities": ["NaN", 0.25, 0.2, 0.15]}, id="prob_nan_str"),
        pytest.param({"probabilities": ["Infinity", 0.25, 0.2, 0.15]}, id="prob_pos_inf_str"),
        pytest.param({"probabilities": ["-Infinity", 0.25, 0.2, 0.15]}, id="prob_neg_inf_str"),
        pytest.param({"hospitals": ["H1", " H1 ", "H2"]}, id="whitespace_dup_hospitals"),
        pytest.param({"multi_surge_hospitals": ["H1", " H1 "]}, id="whitespace_dup_multi_surge"),
    ],
)
def test_generate_scenarios_rejects_bools_non_finite_and_trimmed_duplicates_before_worker(
    mutator: dict[str, object],
) -> None:
    test_app = create_app()
    worker_calls = 0

    def _forbid_worker(_req: ScenarioGenerateRequest) -> ScenarioGenerateResponse:
        nonlocal worker_calls
        worker_calls += 1
        raise AssertionError("Worker must not run for invalid Stage E3 boundary inputs.")

    test_app.dependency_overrides[get_scenarios_generate_worker] = lambda: _forbid_worker
    client = TestClient(test_app)

    payload = {**_sample_generate_payload(), **mutator}
    raw_body = json.dumps(payload, allow_nan=False).encode("utf-8")
    resp = client.post(
        "/api/scenarios/generate",
        content=raw_body,
        headers={"Content-Type": "application/json"},
    )
    assert resp.status_code == 422
    err = ErrorResponse.model_validate(resp.json())
    assert err.core_version == CORE_VERSION
    assert worker_calls == 0


@pytest.mark.parametrize(
    ("field", "bad_float"),
    [
        ("hospital_surge_multiplier", math.nan),
        ("hospital_surge_multiplier", math.inf),
        ("hospital_surge_multiplier", -math.inf),
        ("multi_surge_multiplier", math.nan),
        ("multi_surge_multiplier", math.inf),
        ("multi_surge_multiplier", -math.inf),
        ("group_surge_multiplier", math.nan),
        ("group_surge_multiplier", math.inf),
        ("group_surge_multiplier", -math.inf),
        ("probabilities", math.nan),
        ("probabilities", math.inf),
        ("probabilities", -math.inf),
    ],
)
def test_generate_scenarios_schema_rejects_python_non_finite_floats(
    field: str,
    bad_float: float,
) -> None:
    base = _sample_generate_payload()
    if field == "probabilities":
        base["probabilities"] = [bad_float, 0.25, 0.2, 0.15]
    else:
        base[field] = bad_float

    with pytest.raises(ValidationError):
        ScenarioGenerateRequest.model_validate(base)


def test_generate_scenarios_preserves_inexact_probabilities_within_tolerance() -> None:
    submitted_probs = [0.4, 0.25, 0.2, 0.15 + 5e-7]
    expected_sum = 1.0000005
    payload = _sample_generate_payload(n_hospitals=3, seed=20261212)
    payload["probabilities"] = submitted_probs

    client = TestClient(app)
    resp = client.post("/api/scenarios/generate", json=payload)
    assert resp.status_code == 200
    raw_json = resp.json()
    parsed = ScenarioGenerateResponse.model_validate(raw_json)

    assert len(parsed.scenarios) == 4
    for idx, (scen, expected_prob) in enumerate(
        zip(parsed.scenarios, submitted_probs, strict=True)
    ):
        assert scen.probability == expected_prob
        assert raw_json["scenarios"][idx]["probability"] == expected_prob

    observed_sum = sum(scen.probability for scen in parsed.scenarios)
    assert observed_sum == pytest.approx(expected_sum, rel=0.0, abs=1e-12)
    assert observed_sum != pytest.approx(1.0, rel=0.0, abs=1e-9)

    # Independently construct core ScenarioSet with exact submitted probabilities vs normalized.
    def _build_core_set(probs: list[float]) -> ScenarioSet:
        return ScenarioSet(
            scenarios=tuple(
                NamedScenario(
                    id=scen.id,
                    scenario=Scenario(
                        demand={
                            (h_id, grp): qty
                            for h_id, gmap in scen.demand.items()
                            for grp, qty in gmap.items()
                        },
                        probability=prob,
                    ),
                    kind=scen.kind,
                    description=scen.description,
                    surge_hospitals=tuple(scen.surge_hospitals),
                    surge_groups=tuple(scen.surge_groups),
                    surge_multiplier=scen.surge_multiplier,
                )
                for scen, prob in zip(parsed.scenarios, probs, strict=True)
            )
        )

    exact_set = _build_core_set(submitted_probs)
    normalized_probs = [p / sum(submitted_probs) for p in submitted_probs]
    normalized_set = _build_core_set(normalized_probs)

    assert parsed.omega_set_id == exact_set.omega_set_id
    assert parsed.omega_set_id != normalized_set.omega_set_id


def _raw_json_with_bare_tokens(base: dict[str, object], mutator: dict[str, object]) -> bytes:
    """Serialize base request substituting bare non-standard tokens (NaN/Infinity/-Infinity)."""
    patched = {**base, **mutator}
    text = json.dumps(patched, allow_nan=False)
    for token in ("NaN", "Infinity", "-Infinity"):
        text = text.replace(f'"__BARE_{token}__"', token)
    return text.encode("utf-8")


@pytest.mark.parametrize(
    ("field_name", "mutator"),
    [
        pytest.param(
            "hospital_surge_multiplier",
            {"hospital_surge_multiplier": "__BARE_NaN__"},
            id="bare_hospital_mult_nan",
        ),
        pytest.param(
            "hospital_surge_multiplier",
            {"hospital_surge_multiplier": "__BARE_Infinity__"},
            id="bare_hospital_mult_pos_inf",
        ),
        pytest.param(
            "hospital_surge_multiplier",
            {"hospital_surge_multiplier": "__BARE_-Infinity__"},
            id="bare_hospital_mult_neg_inf",
        ),
        pytest.param(
            "multi_surge_multiplier",
            {"multi_surge_multiplier": "__BARE_NaN__"},
            id="bare_multi_mult_nan",
        ),
        pytest.param(
            "multi_surge_multiplier",
            {"multi_surge_multiplier": "__BARE_Infinity__"},
            id="bare_multi_mult_pos_inf",
        ),
        pytest.param(
            "multi_surge_multiplier",
            {"multi_surge_multiplier": "__BARE_-Infinity__"},
            id="bare_multi_mult_neg_inf",
        ),
        pytest.param(
            "group_surge_multiplier",
            {"group_surge_multiplier": "__BARE_NaN__"},
            id="bare_group_mult_nan",
        ),
        pytest.param(
            "group_surge_multiplier",
            {"group_surge_multiplier": "__BARE_Infinity__"},
            id="bare_group_mult_pos_inf",
        ),
        pytest.param(
            "group_surge_multiplier",
            {"group_surge_multiplier": "__BARE_-Infinity__"},
            id="bare_group_mult_neg_inf",
        ),
        pytest.param(
            "probabilities",
            {"probabilities": ["__BARE_NaN__", 0.25, 0.2, 0.15]},
            id="bare_prob_nan",
        ),
        pytest.param(
            "probabilities",
            {"probabilities": ["__BARE_Infinity__", 0.25, 0.2, 0.15]},
            id="bare_prob_pos_inf",
        ),
        pytest.param(
            "probabilities",
            {"probabilities": ["__BARE_-Infinity__", 0.25, 0.2, 0.15]},
            id="bare_prob_neg_inf",
        ),
    ],
)
def test_generate_scenarios_bare_non_finite_json_tokens_return_422_error_response(
    field_name: str,
    mutator: dict[str, object],
) -> None:
    test_app = create_app()
    worker_calls = 0

    def _forbid_worker(_req: ScenarioGenerateRequest) -> ScenarioGenerateResponse:
        nonlocal worker_calls
        worker_calls += 1
        raise AssertionError("Worker must not run for malformed bare non-finite JSON tokens.")

    test_app.dependency_overrides[get_scenarios_generate_worker] = lambda: _forbid_worker
    client = TestClient(test_app, raise_server_exceptions=False)

    raw_body = _raw_json_with_bare_tokens(_sample_generate_payload(), mutator)
    resp = client.post(
        "/api/scenarios/generate",
        content=raw_body,
        headers={"Content-Type": "application/json"},
    )
    assert resp.status_code == 422
    raw_json = resp.json()
    err = ErrorResponse.model_validate(raw_json)
    assert err.core_version == CORE_VERSION
    assert isinstance(err.detail, list)
    assert any(field_name in item.loc for item in err.detail)
    assert worker_calls == 0
