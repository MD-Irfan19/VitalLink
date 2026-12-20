"""Stage D endpoint integration and parity tests for all FastAPI routers."""

from __future__ import annotations

import itertools
import json
import os
import sys
from decimal import Decimal
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.main import app, create_app
from app.routers.experiments import get_results_dir
from app.routers.game import get_game_solve_worker
from app.schemas import (
    ClearResponse,
    CompatResponse,
    DemandScenarioConfig,
    ErrorResponse,
    ExperimentDetailResponse,
    ExperimentListResponse,
    GameSolveResponse,
    HospitalConfig,
    PresetsResponse,
    PublishedBundle,
    RepeatedResponse,
    RunManifest,
    WeightsConfig,
)
from vitallink_core import __version__ as CORE_VERSION
from vitallink_core.evaluation.metrics import evaluate_mechanism
from vitallink_core.game_theory.equilibrium import (
    PayoffTable,
    analyze_equilibria,
    check_weak_dominance,
    evaluate_profile_best_responses,
    evaluate_strategic_game,
)
from vitallink_core.game_theory.repeated_game import repeated_game_report
from vitallink_core.game_theory.strategies import normalize_strategy_subset
from vitallink_core.game_theory.utility import HospitalWeights
from vitallink_core.logic.compatibility import compat_matrix
from vitallink_core.mechanisms.access_rules import OpenAccess, get_access_rule
from vitallink_core.optimization.allocator import clear
from vitallink_core.simulation.scenarios import NamedScenario, ScenarioSet
from vitallink_core.types import HospitalState, Scenario, Weights

_REPO_ROOT = Path(__file__).resolve().parents[2]


def _two_hospital_game_payload(
    *,
    h1_weight_override: dict[str, float] | None = None,
    mechanism: str = "M1",
) -> dict[str, object]:
    h1_dict: dict[str, object] = {
        "id": "H1",
        "name": "Donor Hub",
        "inventory": {"O-": 4, "O+": 10},
        "reserve": {"O-": 0, "O+": 2},
    }
    if h1_weight_override is not None:
        h1_dict["weights"] = h1_weight_override
    return {
        "hospitals": [
            h1_dict,
            {
                "id": "H2",
                "name": "Surge General",
                "inventory": {"O-": 1, "O+": 4},
                "reserve": {"O-": 0, "O+": 1},
            },
        ],
        "weights": {
            "lambda_s": 1000,
            "lambda_t": 1,
            "lambda_p": 2,
            "eta_bar": 20,
            "kappa": 1,
            "theta": 0.5,
        },
        "transport_costs": {
            "H1": {"H1": 0, "H2": 2},
            "H2": {"H1": 2, "H2": 0},
        },
        "scenarios": [
            {
                "id": "normal",
                "name": "Normal",
                "probability": 0.6,
                "demand": {
                    "H1": {"O-": 2, "O+": 6},
                    "H2": {"O-": 2, "O+": 8},
                },
            },
            {
                "id": "surge",
                "name": "Surge",
                "probability": 0.4,
                "demand": {
                    "H1": {"O-": 2, "O+": 8},
                    "H2": {"O-": 3, "O+": 12},
                },
            },
        ],
        "mechanism": mechanism,
    }


def test_get_compat_matches_core_matrix_and_theorems() -> None:
    client = TestClient(app)
    resp = client.get("/api/compat")
    assert resp.status_code == 200
    parsed = CompatResponse.model_validate(resp.json())
    assert parsed.core_version == CORE_VERSION
    assert parsed.true_pair_count == 27
    assert parsed.matrix == compat_matrix()
    assert len(parsed.derivations) == 64
    assert all(t.verified for t in parsed.theorems)
    assert [t.id for t in parsed.theorems] == ["T1", "T2", "T3", "T4", "T5", "T6", "T7"]
    assert parsed.antigens["O-"] == []
    assert parsed.antigens["AB+"] == ["A", "B", "RhD"]


def test_get_presets_returns_three_deterministic_clearable_presets() -> None:
    client = TestClient(app)
    resp1 = client.get("/api/presets")
    resp2 = client.get("/api/presets")
    assert resp1.status_code == 200
    assert resp1.json() == resp2.json()

    parsed = PresetsResponse.model_validate(resp1.json())
    assert parsed.core_version == CORE_VERSION
    assert len(parsed.presets) == 3
    ids = [p.id for p in parsed.presets]
    assert len(set(ids)) == 3
    assert ids[0] == "worked_example"

    for preset in parsed.presets:
        clear_resp = client.post("/api/clear", json=preset.request.model_dump())
        assert clear_resp.status_code == 200
        assert clear_resp.json()["core_version"] == CORE_VERSION


def test_post_clear_worked_example_parity_15_9_3_and_error_guards() -> None:
    client = TestClient(app)
    worked = json.loads(
        (_REPO_ROOT / "core" / "tests" / "golden" / "worked_example.json").read_text("utf-8")
    )
    inputs = worked["inputs"]
    hospitals_payload = [
        {
            "id": hid,
            "inventory": inputs["inventory"][hid],
            "reserve": inputs["reserve"][hid],
        }
        for hid in worked["hospitals"]
    ]
    weights_payload = {
        "lambda_s": 1000,
        "lambda_t": 1,
        "lambda_p": 2,
        "eta_bar": 50,
        "kappa": 1,
        "theta": 0.5,
    }
    state = HospitalState(
        hospitals=("A", "B", "C"),
        inventory={(hid, "O+"): inputs["inventory"][hid]["O+"] for hid in ("A", "B", "C")},
        reserve={(hid, "O+"): inputs["reserve"][hid]["O+"] for hid in ("A", "B", "C")},
        transport_cost={},
    )
    scenario = Scenario(
        demand={(hid, "O+"): inputs["demand"][hid]["O+"] for hid in ("A", "B", "C")},
        probability=1.0,
    )
    core_weights = Weights(lambda_s=1000, lambda_t=1, lambda_p=2, eta_bar=50, kappa=1, theta=0.5)

    for sharing_a, expected_unmet in [(0, 15), (0.5, 9), (1, 3)]:
        profile = {"A": sharing_a, "B": 0, "C": 0}
        resp = client.post(
            "/api/clear",
            json={
                "hospitals": hospitals_payload,
                "weights": weights_payload,
                "transport_costs": {},
                "scenario": {
                    "id": "worked",
                    "probability": 1.0,
                    "demand": inputs["demand"],
                },
                "mechanism": "M1",
                "profile": profile,
            },
        )
        assert resp.status_code == 200
        parsed = ClearResponse.model_validate(resp.json())
        assert parsed.core_version == CORE_VERSION
        assert parsed.total_unmet == expected_unmet

        core_alloc = clear(
            state=state,
            scenario=scenario,
            a=profile,
            rule=get_access_rule("M1"),
            weights=core_weights,
        )
        assert parsed.total_unmet == sum(core_alloc.unmet.values())
        assert parsed.transport_cost == core_alloc.transport_cost
        assert parsed.substitution_cost == core_alloc.substitution_cost
        assert parsed.objective == core_alloc.objective
        assert parsed.lambda_s_used == core_alloc.lambda_s_used
        api_export_caps = {(r.hospital, r.blood_group): r.units for r in parsed.export_caps}
        for (h, g), qty in core_alloc.export_caps.items():
            assert api_export_caps.get((h, g), 0) == qty

    # M3-opt is excluded from /api/clear.
    bad_mech = client.post(
        "/api/clear",
        json={
            "hospitals": hospitals_payload,
            "weights": weights_payload,
            "scenario": {"id": "worked", "probability": 1.0, "demand": inputs["demand"]},
            "mechanism": "M3-opt",
            "profile": {"A": 1, "B": 0, "C": 0},
        },
    )
    assert bad_mech.status_code == 422
    ErrorResponse.model_validate(bad_mech.json())

    # Hospital-specific weights rejected cleanly on /api/clear.
    overridden = list(hospitals_payload)
    overridden[0] = {**overridden[0], "weights": {"eta": 10.0}}
    bad_hw = client.post(
        "/api/clear",
        json={
            "hospitals": overridden,
            "weights": weights_payload,
            "scenario": {"id": "worked", "probability": 1.0, "demand": inputs["demand"]},
            "mechanism": "M1",
            "profile": {"A": 1, "B": 0, "C": 0},
        },
    )
    assert bad_hw.status_code == 422
    assert "does not support per-hospital" in str(bad_hw.json()["detail"])

    # Shortage-first violation from core translates cleanly to HTTP 422 without tracebacks.
    bad_lambda_s = client.post(
        "/api/clear",
        json={
            "hospitals": hospitals_payload,
            "weights": {**weights_payload, "lambda_s": 1, "lambda_t": 5},
            "transport_costs": {"A": {"B": 10}},
            "scenario": {"id": "worked", "probability": 1.0, "demand": inputs["demand"]},
            "mechanism": "M1",
            "profile": {"A": 1, "B": 0, "C": 0},
        },
    )
    assert bad_lambda_s.status_code == 422
    assert bad_lambda_s.json()["core_version"] == CORE_VERSION

    # Multi-group local substitution + transport attribution check at theta=0.5.
    multi_resp = client.post(
        "/api/clear",
        json={
            "hospitals": [
                {"id": "H1", "inventory": {"O-": 3, "O+": 2}, "reserve": {"O-": 0}},
                {"id": "H2", "inventory": {"O-": 0, "O+": 0}, "reserve": {}},
            ],
            "weights": weights_payload,
            "transport_costs": {"H1": {"H1": 0, "H2": 4}, "H2": {"H1": 4, "H2": 0}},
            "scenario": {
                "id": "sub_and_transfer",
                "probability": 1.0,
                "demand": {"H1": {"O+": 4}, "H2": {"O-": 1}},
            },
            "mechanism": "M1",
            "profile": {"H1": 1, "H2": 0},
        },
    )
    assert multi_resp.status_code == 200
    multi_parsed = ClearResponse.model_validate(multi_resp.json())
    assert multi_parsed.total_unmet == 0
    assert len(multi_parsed.local_subs) == 1
    assert multi_parsed.local_subs[0].donor_group == "O-"
    assert multi_parsed.local_subs[0].recipient_group == "O+"
    assert multi_parsed.transfers[0].units == 1
    attr_map = {a.hospital: a for a in multi_parsed.hospital_attributions}
    assert attr_map["H1"].transport_cost == pytest.approx(2.0)
    assert attr_map["H2"].transport_cost == pytest.approx(2.0)
    assert attr_map["H1"].substitution_cost == pytest.approx(2.0)


@pytest.mark.parametrize("mechanism", ["M1", "M2"])
def test_post_game_solve_matches_core_evaluation(mechanism: str) -> None:
    client = TestClient(app)
    payload = _two_hospital_game_payload(mechanism=mechanism)
    resp = client.post("/api/game/solve", json=payload)
    assert resp.status_code == 200
    parsed = GameSolveResponse.model_validate(resp.json())
    assert parsed.core_version == CORE_VERSION

    # Direct core verification.
    hospitals = [HospitalConfig.model_validate(h) for h in payload["hospitals"]]  # type: ignore[attr-defined]
    w_cfg = WeightsConfig.model_validate(payload["weights"])
    sc_cfgs = [DemandScenarioConfig.model_validate(s) for s in payload["scenarios"]]  # type: ignore[attr-defined]
    state = HospitalState(
        hospitals=tuple(h.id for h in hospitals),
        inventory={(h.id, g): qty for h in hospitals for g, qty in h.inventory.items()},
        reserve={(h.id, g): qty for h in hospitals for g, qty in h.reserve.items()},
        transport_cost={
            (o, d): float(c)
            for o, row in payload["transport_costs"].items()  # type: ignore[attr-defined]
            for d, c in row.items()
        },
    )
    sc_set = ScenarioSet(
        scenarios=tuple(
            NamedScenario(
                id=s.id,
                scenario=Scenario(
                    demand={(h, g): q for h, gm in s.demand.items() for g, q in gm.items()},
                    probability=float(s.probability),
                ),
                kind="custom",
                description=s.name,
            )
            for s in sc_cfgs
        )
    )
    core_w = Weights(
        lambda_s=w_cfg.lambda_s,
        lambda_t=w_cfg.lambda_t,
        lambda_p=w_cfg.lambda_p,
        eta_bar=w_cfg.eta_bar,
        kappa=w_cfg.kappa,
        theta=w_cfg.theta,
    )
    core_summary = evaluate_mechanism(state, sc_set, get_access_rule(mechanism), core_w)
    assert parsed.equilibrium_count == core_summary.equilibrium_count
    assert parsed.m3_pool_cost == pytest.approx(float(core_summary.m3_pool_cost))
    assert parsed.m3_opt_cost == pytest.approx(float(core_summary.m3_opt_cost))
    assert parsed.efficiency.poa == pytest.approx(float(core_summary.efficiency.poa or 0.0))
    assert parsed.headline_metrics.social_cost == pytest.approx(
        float(core_summary.headline_metrics.social_cost)
    )

    core_eval = evaluate_strategic_game(state, sc_set, get_access_rule(mechanism), core_w)
    h1_dom = check_weak_dominance(core_eval.payoff_table, "H1", Decimal("0"))
    api_h1_dom = next(d for d in parsed.weak_dominance_zero if d.player == "H1")
    assert api_h1_dom.weakly_dominant == h1_dom.weakly_dominant
    assert api_h1_dom.weakly_best_everywhere == h1_dom.weakly_best_everywhere
    assert len(api_h1_dom.counterexamples) == len(h1_dom.counterexamples)

    core_brs = evaluate_profile_best_responses(core_eval.payoff_table, tol=Decimal("0"))
    assert len(parsed.payoff_table) == len(core_brs)
    for prof_rec, (core_prof, expected_player_brs) in zip(
        parsed.payoff_table, core_brs.items(), strict=True
    ):
        assert prof_rec.profile == [float(v) for v in core_prof]
        assert len(prof_rec.best_responses) == len(parsed.players)
        for api_br, core_br in zip(prof_rec.best_responses, expected_player_brs, strict=True):
            assert api_br.hospital == core_br.player
            assert api_br.strategy == float(core_br.strategy)
            assert api_br.payoff == pytest.approx(float(core_br.payoff))
            assert api_br.is_best_response is core_br.is_best_response
            assert api_br.is_strict_best_response is core_br.is_strict_best_response
            assert api_br.has_profitable_deviation is core_br.has_profitable_deviation
            assert (
                api_br.has_payoff_equivalent_alternative
                is core_br.has_payoff_equivalent_alternative
            )
            assert api_br.regret == pytest.approx(float(core_br.regret))
            assert len(api_br.alternatives) == len(core_br.alternatives)
            for api_alt, core_alt in zip(api_br.alternatives, core_br.alternatives, strict=True):
                assert api_alt.strategy == float(core_alt.strategy)
                assert api_alt.alternative_payoff == pytest.approx(
                    float(core_alt.alternative_payoff)
                )
                assert api_alt.delta == pytest.approx(float(core_alt.delta))
                assert api_alt.is_profitable is core_alt.is_profitable
                assert api_alt.is_payoff_equivalent is core_alt.is_payoff_equivalent


def test_post_game_solve_forwards_hospital_weights_without_altering_social_cost() -> None:
    client = TestClient(app)
    base_payload = _two_hospital_game_payload(h1_weight_override=None, mechanism="M1")
    het_payload = _two_hospital_game_payload(
        h1_weight_override={"eta": 150.0},
        mechanism="M1",
    )

    base_resp = GameSolveResponse.model_validate(
        client.post("/api/game/solve", json=base_payload).json()
    )
    het_resp = GameSolveResponse.model_validate(
        client.post("/api/game/solve", json=het_payload).json()
    )

    # Individual H1 utility strictly changes when private eta=150 overrides system eta_bar=20.
    assert het_resp.payoff_table[0].payoffs["H1"] < base_resp.payoff_table[0].payoffs["H1"]
    # H2 has no override, so H2's payoff matches base at every profile.
    assert het_resp.payoff_table[0].payoffs["H2"] == pytest.approx(
        base_resp.payoff_table[0].payoffs["H2"]
    )
    # System social cost & M3 benchmarks stay tied strictly to system Weights (eta_bar=20).
    assert het_resp.payoff_table[0].expected_social_cost == pytest.approx(
        base_resp.payoff_table[0].expected_social_cost
    )
    assert het_resp.m3_pool_cost == pytest.approx(base_resp.m3_pool_cost)
    assert het_resp.m3_opt_cost == pytest.approx(base_resp.m3_opt_cost)

    # Confirm exact match against direct evaluate_strategic_game(hospital_weights=...).
    h_cfg = [HospitalConfig.model_validate(h) for h in het_payload["hospitals"]]  # type: ignore[attr-defined]
    sc_cfgs = [DemandScenarioConfig.model_validate(s) for s in het_payload["scenarios"]]  # type: ignore[attr-defined]
    state = HospitalState(
        hospitals=("H1", "H2"),
        inventory={(h.id, g): q for h in h_cfg for g, q in h.inventory.items()},
        reserve={(h.id, g): q for h in h_cfg for g, q in h.reserve.items()},
        transport_cost={("H1", "H1"): 0, ("H1", "H2"): 2, ("H2", "H1"): 2, ("H2", "H2"): 0},
    )
    sc_set = ScenarioSet(
        scenarios=tuple(
            NamedScenario(
                id=s.id,
                scenario=Scenario(
                    demand={(h, g): q for h, gm in s.demand.items() for g, q in gm.items()},
                    probability=float(s.probability),
                ),
                kind="custom",
                description=s.name,
            )
            for s in sc_cfgs
        )
    )
    sys_w = Weights(lambda_s=1000, lambda_t=1, lambda_p=2, eta_bar=20, kappa=1, theta=0.5)
    hw_map = {
        "H1": HospitalWeights(alpha=1000, beta=1, gamma=2, eta=150),
        "H2": HospitalWeights(alpha=1000, beta=1, gamma=2, eta=20),
    }
    direct_eval = evaluate_strategic_game(
        state, sc_set, OpenAccess(), sys_w, hospital_weights=hw_map
    )
    direct_brs = evaluate_profile_best_responses(direct_eval.payoff_table)
    for prof_rec, core_brs in zip(het_resp.payoff_table, direct_brs.values(), strict=True):
        assert [b.payoff for b in prof_rec.best_responses] == pytest.approx(
            [float(c.payoff) for c in core_brs]
        )
        assert [b.regret for b in prof_rec.best_responses] == pytest.approx(
            [float(c.regret) for c in core_brs]
        )
    direct_eq = analyze_equilibria(direct_eval.payoff_table)
    assert het_resp.equilibrium_count == len(direct_eq.equilibria)
    assert het_resp.payoff_table[0].payoffs["H1"] == pytest.approx(
        float(direct_eval.payoff_table.payoff_vector((Decimal("0"), Decimal("0")))[0])
    )


def test_post_repeated_supplied_and_game_modes_match_core() -> None:
    client = TestClient(app)

    # Classic Prisoner's Dilemma over {0, 1}: (1,1)->8, (1,0)->3, (0,1)->10, (0,0)->5 => delta*=0.4
    pd_entries = [
        {"profile": [0, 0], "payoffs": [5, 5]},
        {"profile": [0, 1], "payoffs": [10, 3]},
        {"profile": [1, 0], "payoffs": [3, 10]},
        {"profile": [1, 1], "payoffs": [8, 8]},
    ]
    resp_ok = client.post(
        "/api/repeated",
        json={
            "target": "full_sharing",
            "discount_factor": 0.5,
            "supplied_payoffs": {
                "players": ["A", "B"],
                "sharing_levels": [0, 1],
                "entries": pd_entries,
            },
        },
    )
    assert resp_ok.status_code == 200
    parsed = RepeatedResponse.model_validate(resp_ok.json())
    assert parsed.core_version == CORE_VERSION
    assert parsed.headline_threshold == pytest.approx(0.4)
    assert parsed.sustained_at_discount_factor is True
    assert parsed.overall_status == "valid_cooperation_threshold"

    # Below threshold delta=0.3 -> not sustained.
    resp_low = client.post(
        "/api/repeated",
        json={
            "target": "full_sharing",
            "discount_factor": 0.3,
            "supplied_payoffs": {
                "players": ["A", "B"],
                "sharing_levels": [0, 1],
                "entries": pd_entries,
            },
        },
    )
    assert resp_low.json()["sustained_at_discount_factor"] is False

    # Direct core comparison for supplied social_optimum mode.
    levels = normalize_strategy_subset([0, 1])
    pt = PayoffTable.from_mapping(
        players=("A", "B"),
        raw_payoffs={tuple(e["profile"]): tuple(e["payoffs"]) for e in pd_entries},
        strategy_sets=(levels, levels),
    )
    core_rg = repeated_game_report(
        pt, target="social_optimum", social_optimum=(Decimal("1"), Decimal("1"))
    )
    api_rg = RepeatedResponse.model_validate(
        client.post(
            "/api/repeated",
            json={
                "target": "social_optimum",
                "supplied_payoffs": {
                    "players": ["A", "B"],
                    "sharing_levels": [0, 1],
                    "entries": pd_entries,
                    "social_optimum_profile": [1, 1],
                },
            },
        ).json()
    )
    assert api_rg.headline_threshold == pytest.approx(float(core_rg.headline_threshold or 0))

    # Game-computation mode with heterogeneous hospital weights forwarded.
    game_payload = _two_hospital_game_payload(h1_weight_override={"eta": 150.0})
    game_rg_resp = client.post(
        "/api/repeated",
        json={"target": "social_optimum", "discount_factor": 0.85, "game": game_payload},
    )
    assert game_rg_resp.status_code == 200
    parsed_game_rg = RepeatedResponse.model_validate(game_rg_resp.json())
    assert parsed_game_rg.core_version == CORE_VERSION
    assert parsed_game_rg.target_choice == "social_optimum"


def test_experiments_endpoints_enforce_published_only_and_safe_run_ids(tmp_path: Path) -> None:
    from tests.published_fixtures import write_sample_published_run

    # Valid published run in temp results directory.
    valid_id = "run_published_01"
    valid_dir = write_sample_published_run(tmp_path, valid_id)
    RunManifest.model_validate_json((valid_dir / "manifest.json").read_text(encoding="utf-8"))
    PublishedBundle.model_validate_json((valid_dir / "published.json").read_text(encoding="utf-8"))

    # Valid unpublished run (manifest.json only, no published.json).
    unpub_id = "run_unpublished_02"
    write_sample_published_run(tmp_path, unpub_id, include_published=False)

    # Corrupt published bundle directory must be ignored by listing.
    corrupt_dir = write_sample_published_run(tmp_path, "run_corrupt_03", include_published=False)
    (corrupt_dir / "published.json").write_text("{not json", encoding="utf-8")

    test_app = create_app()
    test_app.dependency_overrides[get_results_dir] = lambda: tmp_path
    client = TestClient(test_app)

    list_resp = client.get("/api/experiments")
    assert list_resp.status_code == 200
    list_parsed = ExperimentListResponse.model_validate(list_resp.json())
    assert list_parsed.core_version == CORE_VERSION
    assert [r.run_id for r in list_parsed.runs] == [valid_id]

    detail_resp = client.get(f"/api/experiments/{valid_id}")
    assert detail_resp.status_code == 200
    detail_parsed = ExperimentDetailResponse.model_validate(detail_resp.json())
    assert detail_parsed.core_version == CORE_VERSION
    assert detail_parsed.manifest.run_id == valid_id
    assert detail_parsed.published.run_id == valid_id

    # Unpublished and missing runs must return HTTP 404.
    for missing_id in (unpub_id, "run_missing_99"):
        r404 = client.get(f"/api/experiments/{missing_id}")
        assert r404.status_code == 404
        err = ErrorResponse.model_validate(r404.json())
        assert err.core_version == CORE_VERSION

    from app.workers import get_experiment_worker

    # Unsafe / Windows reserved device / bad characters reaching router return HTTP 422.
    for unsafe_id in ("CON", "LPT1", "run..bad", "bad%5Cpath", "bad$id"):
        r422 = client.get(f"/api/experiments/{unsafe_id}")
        assert r422.status_code == 422
        err = ErrorResponse.model_validate(r422.json())
        assert err.core_version == CORE_VERSION

    # Direct traversal strings rejected by worker before path lookup.
    for traversal_id in ("..", "../secret", "bad/path"):
        with pytest.raises(ValueError):
            get_experiment_worker(traversal_id, results_dir=tmp_path)


def test_presets_worker_returns_independent_deep_copies() -> None:
    from app.workers import presets_worker

    first = presets_worker()
    first.presets[0].request.profile["A"] = 0.0
    first.presets[0].request.hospitals[0].inventory["O+"] = 999

    second = presets_worker()
    assert second.presets[0].request.profile["A"] == 0.5
    assert second.presets[0].request.hospitals[0].inventory["O+"] == 30


def test_post_clear_m0_m2_reciprocity_m3pool_and_replenishment_parity() -> None:
    client = TestClient(app)
    worked = json.loads(
        (_REPO_ROOT / "core" / "tests" / "golden" / "worked_example.json").read_text("utf-8")
    )
    inputs = worked["inputs"]
    hospitals_payload = [
        {
            "id": hid,
            "inventory": inputs["inventory"][hid],
            "reserve": inputs["reserve"][hid],
            "replenishment": {"O+": 3 if hid == "A" else 0},
        }
        for hid in worked["hospitals"]
    ]
    weights_payload = {
        "lambda_s": 1000,
        "lambda_t": 1,
        "lambda_p": 2,
        "eta_bar": 50,
        "kappa": 1,
        "theta": 0.5,
    }
    state = HospitalState(
        hospitals=("A", "B", "C"),
        inventory={(hid, "O+"): inputs["inventory"][hid]["O+"] for hid in ("A", "B", "C")},
        reserve={(hid, "O+"): inputs["reserve"][hid]["O+"] for hid in ("A", "B", "C")},
        transport_cost={},
        replenishment={(hid, "O+"): (3 if hid == "A" else 0) for hid in ("A", "B", "C")},
    )
    scenario = Scenario(
        demand={(hid, "O+"): inputs["demand"][hid]["O+"] for hid in ("A", "B", "C")},
        probability=1.0,
    )
    core_weights = Weights(lambda_s=1000, lambda_t=1, lambda_p=2, eta_bar=50, kappa=1, theta=0.5)

    # M2 reciprocity parity: A=1 fixed, B in {0, 0.5, 1} -> unmet 15 / 8 / 3.
    for sharing_b, expected_unmet in [(0, 15), (0.5, 8), (1, 3)]:
        profile = {"A": 1, "B": sharing_b, "C": 0}
        resp = client.post(
            "/api/clear",
            json={
                "hospitals": hospitals_payload,
                "weights": weights_payload,
                "transport_costs": {},
                "scenario": {"id": "worked_m2", "probability": 1.0, "demand": inputs["demand"]},
                "mechanism": "M2",
                "profile": profile,
            },
        )
        assert resp.status_code == 200
        parsed = ClearResponse.model_validate(resp.json())
        assert parsed.core_version == CORE_VERSION
        assert parsed.total_unmet == expected_unmet
        core_alloc = clear(
            state=state,
            scenario=scenario,
            a=profile,
            rule=get_access_rule("M2"),
            weights=core_weights,
        )
        assert parsed.total_unmet == sum(core_alloc.unmet.values())
        assert parsed.objective == core_alloc.objective

    # M0 (no transfers even at profile=(1,1,1) -> unmet 15) and M3-pool (unmet 3 at (0,0,0)).
    for mech, prof, exp_unmet in [
        ("M0", {"A": 1, "B": 1, "C": 1}, 15),
        ("M3-pool", {"A": 0, "B": 0, "C": 0}, 3),
    ]:
        r = client.post(
            "/api/clear",
            json={
                "hospitals": hospitals_payload,
                "weights": weights_payload,
                "transport_costs": {},
                "scenario": {
                    "id": f"worked_{mech}",
                    "probability": 1.0,
                    "demand": inputs["demand"],
                },
                "mechanism": mech,
                "profile": prof,
            },
        )
        assert r.status_code == 200
        p = ClearResponse.model_validate(r.json())
        core_alloc = clear(
            state=state,
            scenario=scenario,
            a=prof,
            rule=get_access_rule(mech),
            weights=core_weights,
        )
        assert p.total_unmet == exp_unmet == sum(core_alloc.unmet.values())
        assert p.objective == core_alloc.objective

    # Verify replenishment forwarding changes future_exposure/social_cost identically to core.
    no_rep = _two_hospital_game_payload(mechanism="M1")
    with_rep = _two_hospital_game_payload(mechanism="M1")
    h1_with_rep = dict(with_rep["hospitals"][0])  # type: ignore[index]
    h1_with_rep["replenishment"] = {"O+": 5}
    with_rep["hospitals"] = [h1_with_rep, with_rep["hospitals"][1]]  # type: ignore[index]

    r_no = GameSolveResponse.model_validate(client.post("/api/game/solve", json=no_rep).json())
    r_yes = GameSolveResponse.model_validate(client.post("/api/game/solve", json=with_rep).json())
    assert r_yes.headline_metrics.future_exposure < r_no.headline_metrics.future_exposure

    h_cfg = [HospitalConfig.model_validate(h) for h in with_rep["hospitals"]]  # type: ignore[attr-defined]
    sc_cfgs = [DemandScenarioConfig.model_validate(s) for s in with_rep["scenarios"]]  # type: ignore[attr-defined]
    rep_state = HospitalState(
        hospitals=("H1", "H2"),
        inventory={(h.id, g): q for h in h_cfg for g, q in h.inventory.items()},
        reserve={(h.id, g): q for h in h_cfg for g, q in h.reserve.items()},
        transport_cost={("H1", "H1"): 0, ("H1", "H2"): 2, ("H2", "H1"): 2, ("H2", "H2"): 0},
        replenishment={(h.id, g): q for h in h_cfg for g, q in h.replenishment.items()},
    )
    rep_sc = ScenarioSet(
        scenarios=tuple(
            NamedScenario(
                id=s.id,
                scenario=Scenario(
                    demand={(h, g): q for h, gm in s.demand.items() for g, q in gm.items()},
                    probability=float(s.probability),
                ),
                kind="custom",
                description=s.name,
            )
            for s in sc_cfgs
        )
    )
    rep_w = Weights(lambda_s=1000, lambda_t=1, lambda_p=2, eta_bar=20, kappa=1, theta=0.5)
    core_rep = evaluate_mechanism(rep_state, rep_sc, OpenAccess(), rep_w)
    assert r_yes.headline_metrics.future_exposure == pytest.approx(
        float(core_rep.headline_metrics.future_exposure)
    )
    assert r_yes.headline_metrics.social_cost == pytest.approx(
        float(core_rep.headline_metrics.social_cost)
    )


def test_post_game_solve_m2_benchmark_parity_and_het_weights() -> None:
    client = TestClient(app)

    # Known edge case where M2 profile (0.5, 0.5) scores lower social cost (560.4) than M1 optimum
    # (580.8): verify API matches core evaluate_mechanism() instead of raising ValueError.
    edge_payload = {
        "hospitals": [
            {"id": "H1", "inventory": {"O+": 4}, "reserve": {"O+": 0}},
            {"id": "H2", "inventory": {"O+": 0}, "reserve": {"O+": 0}},
        ],
        "weights": {
            "lambda_s": 100,
            "lambda_t": 1,
            "lambda_p": 2,
            "eta_bar": 250,
            "kappa": 1,
            "theta": 0.5,
        },
        "transport_costs": {"H1": {"H1": 0, "H2": 1}, "H2": {"H1": 1, "H2": 0}},
        "scenarios": [
            {
                "id": "s1",
                "probability": 0.4,
                "demand": {"H1": {"O+": 0}, "H2": {"O+": 3}},
            },
            {
                "id": "s2",
                "probability": 0.6,
                "demand": {"H1": {"O+": 3}, "H2": {"O+": 0}},
            },
        ],
        "mechanism": "M2",
    }
    edge_resp = client.post("/api/game/solve", json=edge_payload)
    assert edge_resp.status_code == 200
    parsed_edge = GameSolveResponse.model_validate(edge_resp.json())
    assert parsed_edge.core_version == CORE_VERSION
    assert parsed_edge.m3_opt_profile == [0.5, 0.0]
    assert parsed_edge.m3_opt_cost == pytest.approx(580.8)
    assert parsed_edge.efficiency.poa == pytest.approx(600.0 / 580.8)

    # Verify M2 heterogeneous hospital weights change utilities but preserve system benchmarks.
    base_m2 = GameSolveResponse.model_validate(
        client.post("/api/game/solve", json=_two_hospital_game_payload(mechanism="M2")).json()
    )
    het_m2 = GameSolveResponse.model_validate(
        client.post(
            "/api/game/solve",
            json=_two_hospital_game_payload(
                h1_weight_override={"eta": 150.0},
                mechanism="M2",
            ),
        ).json()
    )
    assert het_m2.payoff_table[0].payoffs["H1"] < base_m2.payoff_table[0].payoffs["H1"]
    assert het_m2.payoff_table[0].expected_social_cost == pytest.approx(
        base_m2.payoff_table[0].expected_social_cost
    )
    assert het_m2.m3_pool_cost == pytest.approx(base_m2.m3_pool_cost)
    assert het_m2.m3_opt_cost == pytest.approx(base_m2.m3_opt_cost)


def test_post_game_solve_no_pure_equilibrium_epsilon_fallback() -> None:
    from tests.spawn_doubles import game_solve_no_pure_ne_worker

    app.dependency_overrides[get_game_solve_worker] = lambda: game_solve_no_pure_ne_worker
    try:
        client = TestClient(app)
        resp = client.post("/api/game/solve", json=_two_hospital_game_payload(mechanism="M1"))
    finally:
        app.dependency_overrides.clear()
    assert resp.status_code == 200
    parsed = GameSolveResponse.model_validate(resp.json())
    assert parsed.core_version == CORE_VERSION
    assert parsed.equilibrium_count == 0
    assert parsed.equilibria == []
    assert parsed.epsilon_fallback is not None
    assert parsed.epsilon_fallback.is_epsilon_fallback is True
    assert parsed.efficiency.has_pure_equilibrium is False
    assert parsed.efficiency.metric_kind == "epsilon_fallback_ratio"
    assert parsed.headline_profile == parsed.epsilon_fallback.profile
    assert all(len(r.best_responses) == len(parsed.players) for r in parsed.payoff_table)


def test_post_game_solve_best_responses_respect_positive_tolerance() -> None:
    client = TestClient(app)
    payload_zero = _two_hospital_game_payload(mechanism="M1")
    payload_tol = {**_two_hospital_game_payload(mechanism="M1"), "tol": 10000.0}

    resp_zero = GameSolveResponse.model_validate(
        client.post("/api/game/solve", json=payload_zero).json()
    )
    resp_tol = GameSolveResponse.model_validate(
        client.post("/api/game/solve", json=payload_tol).json()
    )

    # Verify tol > 0 suppresses profitability for bounded payoff gains and marks equivalents weak.
    assert any(
        any(not br.is_best_response for br in row.best_responses) for row in resp_zero.payoff_table
    )
    for row in resp_tol.payoff_table:
        assert len(row.best_responses) == 2
        for br in row.best_responses:
            assert br.is_best_response is True
            assert br.is_strict_best_response is False
            assert br.has_profitable_deviation is False
            assert br.has_payoff_equivalent_alternative is True
            assert all(
                not alt.is_profitable and alt.is_payoff_equivalent for alt in br.alternatives
            )


def test_post_repeated_boundary_no_ne_and_asymmetric_social_optimum_sucker() -> None:
    client = TestClient(app)

    # 1. Exact threshold boundary delta == 0.4 -> sustained is True.
    pd_entries = [
        {"profile": [0, 0], "payoffs": [5, 5]},
        {"profile": [0, 1], "payoffs": [10, 3]},
        {"profile": [1, 0], "payoffs": [3, 10]},
        {"profile": [1, 1], "payoffs": [8, 8]},
    ]
    boundary_resp = client.post(
        "/api/repeated",
        json={
            "target": "full_sharing",
            "discount_factor": 0.4,
            "supplied_payoffs": {
                "players": ["A", "B"],
                "sharing_levels": [0, 1],
                "entries": pd_entries,
            },
        },
    )
    assert boundary_resp.status_code == 200
    parsed_boundary = RepeatedResponse.model_validate(boundary_resp.json())
    assert parsed_boundary.headline_threshold == pytest.approx(0.4)
    assert parsed_boundary.sustained_at_discount_factor is True

    # 2. Matching pennies -> no_pure_equilibrium.
    mp_resp = client.post(
        "/api/repeated",
        json={
            "target": "full_sharing",
            "discount_factor": 0.5,
            "supplied_payoffs": {
                "players": ["A", "B"],
                "sharing_levels": [0, 1],
                "entries": [
                    {"profile": [0, 0], "payoffs": [1, -1]},
                    {"profile": [0, 1], "payoffs": [-1, 1]},
                    {"profile": [1, 0], "payoffs": [-1, 1]},
                    {"profile": [1, 1], "payoffs": [1, -1]},
                ],
            },
        },
    )
    assert mp_resp.status_code == 200
    parsed_mp = RepeatedResponse.model_validate(mp_resp.json())
    assert parsed_mp.overall_status == "no_pure_equilibrium"
    assert parsed_mp.punishment_equilibria == []
    assert parsed_mp.headline_threshold is None
    assert parsed_mp.sustained_at_discount_factor is None

    # 3. Asymmetric 3-player social_optimum=(1,0,1): H2's target action is 0, while its sucker
    # profile remains (0,1,0) ("share while others retain"), NOT (0,0,0).
    entries_3p = []
    for prof in itertools.product([0, 1], repeat=3):
        if prof == (0, 0, 0):
            payoffs = [-10.0, -5.0, -10.0]
        elif prof == (0, 1, 0):
            payoffs = [-8.0, -20.0, -8.0]
        elif prof == (1, 0, 1):
            payoffs = [-6.0, -2.0, -6.0]
        else:
            payoffs = [-12.0, -12.0, -12.0]
        entries_3p.append({"profile": list(prof), "payoffs": payoffs})

    asym_resp = client.post(
        "/api/repeated",
        json={
            "target": "social_optimum",
            "supplied_payoffs": {
                "players": ["H1", "H2", "H3"],
                "sharing_levels": [0, 1],
                "entries": entries_3p,
                "social_optimum_profile": [1, 0, 1],
            },
        },
    )
    assert asym_resp.status_code == 200
    parsed_asym = RepeatedResponse.model_validate(asym_resp.json())
    assert parsed_asym.target_profile == [1.0, 0.0, 1.0]
    assert parsed_asym.sucker_payoffs["H2"] == pytest.approx(-20.0)
    h2_rep = parsed_asym.punishment_reports[0].hospital_results["H2"]
    assert h2_rep.sucker_profile == [0.0, 1.0, 0.0]
    assert h2_rep.u_sucker == pytest.approx(-20.0)


def test_experiments_malformed_json_returns_422_and_mocked_symlink_rejection(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from tests.published_fixtures import (
        write_sample_published_bundle,
        write_sample_published_run,
    )

    # Valid run
    write_sample_published_run(tmp_path, "run_valid")

    # Malformed manifest.json
    bad_man_dir = tmp_path / "run_bad_manifest"
    bad_man_dir.mkdir()
    (bad_man_dir / "manifest.json").write_text("{corrupt", encoding="utf-8")
    write_sample_published_bundle(bad_man_dir, "run_bad_manifest")

    # Malformed published.json
    bad_pub_dir = write_sample_published_run(tmp_path, "run_bad_published", include_published=False)
    (bad_pub_dir / "published.json").write_text("{corrupt", encoding="utf-8")

    test_app = create_app()
    test_app.dependency_overrides[get_results_dir] = lambda: tmp_path
    client = TestClient(test_app)

    r_bad_man = client.get("/api/experiments/run_bad_manifest")
    assert r_bad_man.status_code == 422
    ErrorResponse.model_validate(r_bad_man.json())

    r_bad_pub = client.get("/api/experiments/run_bad_published")
    assert r_bad_pub.status_code == 422
    ErrorResponse.model_validate(r_bad_pub.json())

    listed = ExperimentListResponse.model_validate(client.get("/api/experiments").json())
    assert [r.run_id for r in listed.runs] == ["run_valid"]

    # Deterministic symlink rejection coverage across OS privilege boundaries.
    write_sample_published_run(tmp_path, "run_symlink_dir")
    write_sample_published_run(tmp_path, "run_symlink_file")

    orig_is_symlink = Path.is_symlink

    def _fake_is_symlink(self: Path) -> bool:
        if self.name == "run_symlink_dir":
            return True
        if self.parent.name == "run_symlink_file" and self.name == "published.json":
            return True
        return orig_is_symlink(self)

    monkeypatch.setattr(Path, "is_symlink", _fake_is_symlink)

    listed_after = ExperimentListResponse.model_validate(client.get("/api/experiments").json())
    assert [r.run_id for r in listed_after.runs] == ["run_valid"]

    for blocked_id in ("run_symlink_dir", "run_symlink_file"):
        r422 = client.get(f"/api/experiments/{blocked_id}")
        assert r422.status_code == 422
        ErrorResponse.model_validate(r422.json())


def test_experiments_real_os_symlinks_rejected(tmp_path: Path) -> None:
    from tests.published_fixtures import (
        build_sample_manifest,
        build_sample_published_bundle,
        write_sample_manifest,
        write_sample_published_bundle,
    )

    results_root = tmp_path / "results"
    outside_root = tmp_path / "outside"
    results_root.mkdir()
    outside_root.mkdir()

    # External run directory & external JSON files.
    ext_run = outside_root / "ext_run"
    write_sample_manifest(ext_run, "sym_dir_run")
    write_sample_published_bundle(ext_run, "sym_dir_run")

    ext_manifest = outside_root / "ext_manifest.json"
    ext_manifest.write_text(
        json.dumps(build_sample_manifest("sym_manifest_run").model_dump(mode="json"), indent=2),
        encoding="utf-8",
    )
    ext_published = outside_root / "ext_published.json"
    ext_published.write_text(
        json.dumps(
            build_sample_published_bundle("sym_published_run").model_dump(mode="json"), indent=2
        ),
        encoding="utf-8",
    )

    # 1. Symlinked run directory escaping results_root.
    try:
        os.symlink(ext_run, results_root / "sym_dir_run", target_is_directory=True)
    except OSError as exc:
        if sys.platform == "win32" and getattr(exc, "winerror", None) == 1314:
            pytest.skip(f"Windows symlink privilege unavailable: {exc}")
        raise

    # 2. Regular run directory with symlinked manifest.json escaping run_dir.
    man_run = results_root / "sym_manifest_run"
    man_run.mkdir()
    os.symlink(ext_manifest, man_run / "manifest.json")
    write_sample_published_bundle(man_run, "sym_manifest_run")

    # 3. Regular run directory with symlinked published.json escaping run_dir.
    pub_run = results_root / "sym_published_run"
    pub_run.mkdir()
    write_sample_manifest(pub_run, "sym_published_run")
    os.symlink(ext_published, pub_run / "published.json")

    test_app = create_app()
    test_app.dependency_overrides[get_results_dir] = lambda: results_root
    client = TestClient(test_app)

    listed = ExperimentListResponse.model_validate(client.get("/api/experiments").json())
    assert listed.runs == []

    for sym_id in ("sym_dir_run", "sym_manifest_run", "sym_published_run"):
        r422 = client.get(f"/api/experiments/{sym_id}")
        assert r422.status_code == 422
        ErrorResponse.model_validate(r422.json())
