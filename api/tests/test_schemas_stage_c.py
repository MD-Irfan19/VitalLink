"""Stage C unit tests for VitalLink API Pydantic contracts and core-model reuse."""

from __future__ import annotations

import itertools
import json
from decimal import Decimal

import pytest
from fastapi import APIRouter, HTTPException
from fastapi.testclient import TestClient
from pydantic import BaseModel, ValidationError

from app.main import create_app
from app.schemas import (
    AlternativePayoffRecord,
    ClearRequest,
    ClearResponse,
    CompatDerivationRecord,
    CompatResponse,
    CompatTheoremRecord,
    CoreResponseModel,
    DemandScenarioConfig,
    DemoPreset,
    DominanceAlternativeStatusRecord,
    DominanceCounterexampleRecord,
    EfficiencyGapRecord,
    EquilibriumRecord,
    ErrorResponse,
    ExperimentDetailResponse,
    ExperimentListResponse,
    ExperimentSummaryRecord,
    GameSolveRequest,
    GameSolveResponse,
    GeneratedScenarioRecord,
    GrimTriggerThresholdRecord,
    HealthResponse,
    HospitalClearAttributionRecord,
    HospitalConfig,
    HospitalGroupQty,
    HospitalRepeatedGameRecord,
    HospitalValidityChecksRecord,
    HospitalWeightsConfig,
    LocalSubRecord,
    PlayerDeviationsRecord,
    PresetsResponse,
    ProfileDeviationAlternativeRecord,
    ProfileMetricsRecord,
    ProfilePayoffRecord,
    ProfilePlayerBestResponseRecord,
    PublishedBundle,
    PunishmentProfileRecord,
    RegretRecord,
    RepeatedRequest,
    RepeatedResponse,
    RunManifest,
    ScenarioGenerateRequest,
    ScenarioGenerateResponse,
    SecurityPayoffRecord,
    SuppliedPayoffEntry,
    SuppliedPayoffTable,
    TransferRecord,
    WeakDominanceRecord,
    WeightsConfig,
)
from vitallink_core.config import HospitalConfig as CoreHospitalConfig
from vitallink_core.config import WeightsConfig as CoreWeightsConfig
from vitallink_core.config import load_config


def _valid_hospitals() -> list[HospitalConfig]:
    return [
        HospitalConfig(id="A", inventory={"O+": 30}, reserve={"O+": 8}),
        HospitalConfig(id="B", inventory={"O+": 5}, reserve={"O+": 0}),
        HospitalConfig(id="C", inventory={"O+": 15}, reserve={"O+": 5}),
    ]


def _valid_weights() -> WeightsConfig:
    return WeightsConfig(lambda_s=1000, lambda_t=1, lambda_p=2, eta_bar=50, kappa=1, theta=0.5)


def _valid_scenario(prob: float = 1.0, scenario_id: str = "s1") -> DemandScenarioConfig:
    return DemandScenarioConfig(
        id=scenario_id,
        probability=prob,
        demand={"A": {"O+": 10}, "B": {"O+": 20}, "C": {"O+": 12}},
    )


def _valid_supplied_payoffs(levels: list[float] | None = None) -> SuppliedPayoffTable:
    grid = [0.0, 0.5, 1.0] if levels is None else levels
    entries = [
        SuppliedPayoffEntry(profile=list(prof), payoffs=[-float(i + 1), -float(i + 2)])
        for i, prof in enumerate(itertools.product(grid, repeat=2))
    ]
    return SuppliedPayoffTable(players=["H1", "H2"], sharing_levels=grid, entries=entries)


def test_core_models_are_reused_directly() -> None:
    assert HospitalConfig is CoreHospitalConfig
    assert WeightsConfig is CoreWeightsConfig
    assert HealthResponse.model_fields["core_version"].annotation is str
    assert "core_version" in ErrorResponse.model_fields

    response_models: list[type[BaseModel]] = [
        HealthResponse,
        CompatResponse,
        ClearResponse,
        PresetsResponse,
        GameSolveResponse,
        RepeatedResponse,
        ScenarioGenerateResponse,
        ExperimentListResponse,
        ExperimentDetailResponse,
    ]
    for model_cls in response_models:
        assert issubclass(model_cls, CoreResponseModel)
        assert "core_version" in model_cls.model_fields


def test_error_response_schema_has_no_untyped_detail_and_matches_runtime_handlers() -> None:
    schema = ErrorResponse.model_json_schema()
    detail_schema = schema["properties"]["detail"]
    assert "anyOf" in detail_schema
    assert schema != {}

    test_app = create_app()
    probe = APIRouter()

    @probe.post("/__probe_clear", response_model=ClearResponse)
    def _probe_clear(req: ClearRequest) -> ClearResponse:
        raise NotImplementedError

    @probe.get("/__probe_http")
    def _probe_http() -> None:
        raise HTTPException(status_code=422, detail="Custom readable error.")

    @probe.get("/__probe_crash")
    def _probe_crash() -> None:
        raise RuntimeError("hidden detail")

    test_app.include_router(probe)
    client = TestClient(test_app, raise_server_exceptions=False)

    not_found = client.get("/missing-path")
    assert not_found.status_code == 404
    err_404 = ErrorResponse.model_validate(not_found.json())
    assert isinstance(err_404.detail, str)

    http_422 = client.get("/__probe_http")
    assert http_422.status_code == 422
    err_http = ErrorResponse.model_validate(http_422.json())
    assert err_http.detail == "Custom readable error."

    val_422 = client.post("/__probe_clear", json={"hospitals": []})
    assert val_422.status_code == 422
    err_val = ErrorResponse.model_validate(val_422.json())
    assert isinstance(err_val.detail, list)
    assert err_val.detail[0].type
    assert err_val.detail[0].msg

    err_500 = client.get("/__probe_crash")
    assert err_500.status_code == 500
    parsed_500 = ErrorResponse.model_validate(err_500.json())
    assert parsed_500.detail == "Internal server error."


def test_clear_request_validation_and_hospital_weight_decision() -> None:
    req = ClearRequest(
        hospitals=_valid_hospitals(),
        weights=_valid_weights(),
        transport_costs={"A": {"A": 0, "B": 2}, "B": {"A": 2, "B": 0}},
        scenario=_valid_scenario(),
        mechanism="M1",
        profile={"A": 0.5, "B": 0, "C": 0},
    )
    assert req.mechanism == "M1"

    # M3-opt is not a single-scenario access rule.
    with pytest.raises(ValidationError):
        ClearRequest(
            hospitals=_valid_hospitals(),
            weights=_valid_weights(),
            scenario=_valid_scenario(),
            mechanism="M3-opt",  # type: ignore[arg-type]
            profile={"A": 1, "B": 1, "C": 1},
        )

    # Non-null per-hospital weight overrides are rejected on single-scenario /api/clear.
    overridden = _valid_hospitals()
    overridden[0] = HospitalConfig(
        id="A",
        inventory={"O+": 30},
        reserve={"O+": 8},
        weights=HospitalWeightsConfig(eta=10.0),
    )
    with pytest.raises(ValidationError, match="does not support per-hospital utility weight"):
        ClearRequest(
            hospitals=overridden,
            weights=_valid_weights(),
            scenario=_valid_scenario(),
            mechanism="M1",
            profile={"A": 1, "B": 0, "C": 0},
        )

    # Profile keys mismatch, duplicate hospitals, unknown hospital demand/transport, invalid group.
    with pytest.raises(ValidationError, match="Strategy profile must match"):
        ClearRequest(
            hospitals=_valid_hospitals(),
            weights=_valid_weights(),
            scenario=_valid_scenario(),
            mechanism="M1",
            profile={"A": 1, "B": 1},
        )

    with pytest.raises(ValidationError, match="Duplicate hospital"):
        ClearRequest(
            hospitals=[_valid_hospitals()[0], _valid_hospitals()[0]],
            weights=_valid_weights(),
            scenario=_valid_scenario(),
            mechanism="M1",
            profile={"A": 1},
        )

    with pytest.raises(ValidationError, match="unknown hospitals"):
        ClearRequest(
            hospitals=_valid_hospitals(),
            weights=_valid_weights(),
            scenario=DemandScenarioConfig(id="s1", probability=1.0, demand={"Z": {"O+": 1}}),
            mechanism="M1",
            profile={"A": 0, "B": 0, "C": 0},
        )

    with pytest.raises(ValidationError, match="Transport cost"):
        ClearRequest(
            hospitals=_valid_hospitals(),
            weights=_valid_weights(),
            transport_costs={"A": {"Z": 2}},
            scenario=_valid_scenario(),
            mechanism="M1",
            profile={"A": 0, "B": 0, "C": 0},
        )

    with pytest.raises(ValidationError, match="Self-transport cost"):
        ClearRequest(
            hospitals=_valid_hospitals(),
            weights=_valid_weights(),
            transport_costs={"A": {"A": 3}},
            scenario=_valid_scenario(),
            mechanism="M1",
            profile={"A": 1, "B": 1, "C": 1},
        )

    with pytest.raises(ValidationError):
        HospitalConfig(id="X", inventory={"O+": 1}, reserve={"O+": 2})

    with pytest.raises(ValidationError):
        ClearRequest(
            hospitals=_valid_hospitals(),
            weights=_valid_weights(),
            scenario=_valid_scenario(),
            mechanism="M1",
            profile={"A": 0.25, "B": 0, "C": 0},
        )


def test_clear_response_serializes_typed_records_and_decimals() -> None:
    resp = ClearResponse(
        core_version="0.1.0",
        mechanism="M1",
        scenario_id="s1",
        profile={"A": Decimal("0.5"), "B": Decimal("0"), "C": Decimal("0")},  # type: ignore[dict-item]
        local_first=[HospitalGroupQty(hospital="A", blood_group="O+", units=10)],
        local_subs=[LocalSubRecord(hospital="A", donor_group="O-", recipient_group="O+", units=1)],
        transfers=[
            TransferRecord(
                from_hospital="A",
                to_hospital="B",
                donor_group="O+",
                recipient_group="O+",
                units=6,
            )
        ],
        unmet=[HospitalGroupQty(hospital="B", blood_group="O+", units=9)],
        leftover=[HospitalGroupQty(hospital="A", blood_group="O+", units=14)],
        export_caps=[HospitalGroupQty(hospital="A", blood_group="O+", units=6)],
        inflow_caps=[HospitalGroupQty(hospital="B", blood_group="O+", units=15)],
        total_unmet=9,
        transport_cost=12,
        substitution_cost=2,
        objective=9014,
        lambda_s_used=1000,
        cost_scale=1,
        weight_scale=1,
        hospital_attributions=[
            HospitalClearAttributionRecord(
                hospital="A",
                shortage_units=0,
                transport_cost=Decimal("6.5"),  # type: ignore[arg-type]
                substitution_cost=Decimal("2"),  # type: ignore[arg-type]
            ),
        ],
    )
    payload = json.loads(resp.model_dump_json())
    assert payload["profile"]["A"] == 0.5
    assert payload["hospital_attributions"][0]["transport_cost"] == 6.5
    assert payload["transfers"][0]["units"] == 6


def test_weak_dominance_and_game_solve_response_decimal_serialization() -> None:
    wd = WeakDominanceRecord(
        player="A",
        candidate=Decimal("0"),  # type: ignore[arg-type]
        weakly_best_everywhere=False,
        weakly_dominant=False,
        strict_advantage_over_each_alt=[
            DominanceAlternativeStatusRecord(
                alternative_strategy=Decimal("0.5"),  # type: ignore[arg-type]
                strictly_better_somewhere=True,
            ),
            DominanceAlternativeStatusRecord(
                alternative_strategy=Decimal("1"),  # type: ignore[arg-type]
                strictly_better_somewhere=False,
            ),
        ],
        counterexamples=[
            DominanceCounterexampleRecord(
                alternative_strategy=Decimal("1"),  # type: ignore[arg-type]
                counterexample_profile=[Decimal("1"), Decimal("0"), Decimal("0")],  # type: ignore[list-item]
                deviation_gain=Decimal("12.5"),  # type: ignore[arg-type]
            )
        ],
    )
    assert set(WeakDominanceRecord.model_fields) == {
        "player",
        "candidate",
        "weakly_best_everywhere",
        "weakly_dominant",
        "strict_advantage_over_each_alt",
        "counterexamples",
    }
    wd_json = json.loads(wd.model_dump_json())
    assert wd_json["candidate"] == 0.0
    assert wd_json["counterexamples"][0]["deviation_gain"] == 12.5

    # Reject booleans and non-finite Decimals on response fields.
    with pytest.raises(ValidationError):
        DominanceCounterexampleRecord(
            alternative_strategy=1.0,
            counterexample_profile=[1.0, 0.0],
            deviation_gain=Decimal("NaN"),  # type: ignore[arg-type]
        )
    with pytest.raises(ValidationError):
        DominanceCounterexampleRecord(
            alternative_strategy=1.0,
            counterexample_profile=[True, 0.0],
            deviation_gain=1.0,
        )

    zero_metrics = ProfileMetricsRecord(
        total_demand=10,
        unmet_demand=0,
        demand_fulfillment_rate=100,
        transport_cost=0,
        substitution_cost=0,
        retained_inventory=10,
        future_exposure=0,
        social_cost=0,
    )
    regret = RegretRecord(
        profile=[0.0, 0.0],
        profile_key="0,0",
        max_regret=Decimal("1.5"),  # type: ignore[arg-type]
        player_regrets={"A": 1.5, "B": 0.0},
        is_pure_nash=False,
        is_epsilon_fallback=True,
    )
    game_resp = GameSolveResponse(
        core_version="0.1.0",
        mechanism="M1",
        players=["A", "B"],
        sharing_levels=[Decimal("0"), Decimal("0.5"), Decimal("1")],  # type: ignore[list-item]
        payoff_table=[
            ProfilePayoffRecord(
                profile=[Decimal("0"), Decimal("0")],  # type: ignore[list-item]
                profile_key="0,0",
                payoffs={"A": Decimal("-12.5"), "B": Decimal("-3.0")},  # type: ignore[dict-item]
                expected_social_cost=Decimal("0"),  # type: ignore[arg-type]
            )
        ],
        equilibrium_count=0,
        strict_equilibrium_count=0,
        weak_equilibrium_count=0,
        equilibria=[],
        epsilon_fallback=regret,
        weak_dominance_zero=[wd],
        efficiency=EfficiencyGapRecord(
            has_pure_equilibrium=False,
            metric_kind="epsilon_fallback_absolute_gap",
            social_optimum_profile=[1.0, 1.0],
            social_optimum_cost=0.0,
            epsilon_fallback=regret,
            fallback_social_cost=0.0,
            fallback_ratio=None,
            fallback_gap=0.0,
        ),
        m3_pool_profile=[1.0, 1.0],
        m3_pool_cost=0.0,
        m3_opt_profile=[1.0, 1.0],
        m3_opt_cost=0.0,
        headline_profile=[0.0, 0.0],
        headline_metrics=zero_metrics,
        m0_metrics=zero_metrics,
        m3_pool_metrics=zero_metrics,
        m3_opt_metrics=zero_metrics,
        cooperation_efficiency=None,
    )
    game_json = json.loads(game_resp.model_dump_json())
    assert game_json["payoff_table"][0]["payoffs"]["A"] == -12.5
    assert game_json["payoff_table"][0]["best_responses"] == []
    assert game_json["equilibria"] == []

    br_profile = ProfilePayoffRecord(
        profile=[Decimal("0"), Decimal("0")],  # type: ignore[list-item]
        profile_key="0,0",
        payoffs={"A": Decimal("-12.5"), "B": Decimal("-3.0")},  # type: ignore[dict-item]
        expected_social_cost=Decimal("0"),  # type: ignore[arg-type]
        best_responses=[
            ProfilePlayerBestResponseRecord(
                hospital="A",
                strategy=Decimal("0"),  # type: ignore[arg-type]
                payoff=Decimal("-12.5"),  # type: ignore[arg-type]
                is_best_response=False,
                is_strict_best_response=False,
                has_profitable_deviation=True,
                has_payoff_equivalent_alternative=False,
                regret=Decimal("2.5"),  # type: ignore[arg-type]
                alternatives=[
                    ProfileDeviationAlternativeRecord(
                        strategy=Decimal("1"),  # type: ignore[arg-type]
                        alternative_payoff=Decimal("-10.0"),  # type: ignore[arg-type]
                        delta=Decimal("2.5"),  # type: ignore[arg-type]
                        is_profitable=True,
                        is_payoff_equivalent=False,
                    )
                ],
            )
        ],
    )
    br_json = json.loads(br_profile.model_dump_json())
    assert br_json["best_responses"][0]["regret"] == 2.5
    assert br_json["best_responses"][0]["alternatives"][0]["alternative_payoff"] == -10.0
    assert br_json["best_responses"][0]["alternatives"][0]["is_profitable"] is True
    with pytest.raises(ValidationError):
        ProfileDeviationAlternativeRecord(
            strategy=1.0,
            alternative_payoff=-10.0,
            delta=2.5,
            is_profitable=True,
            is_payoff_equivalent=False,
            extra_field="rejected",  # type: ignore[call-arg]
        )
    with pytest.raises(ValidationError):
        ProfilePlayerBestResponseRecord(
            hospital="A",
            strategy=0.0,
            payoff=-12.5,
            is_best_response=True,
            is_strict_best_response=True,
            has_profitable_deviation=False,
            has_payoff_equivalent_alternative=False,
            regret=-0.1,
            alternatives=[],
        )

    eq_rec = EquilibriumRecord(
        profile=[Decimal("0"), Decimal("0")],  # type: ignore[list-item]
        profile_key="0,0",
        payoffs={"A": Decimal("-12.5"), "B": Decimal("-3.0")},  # type: ignore[dict-item]
        strict=False,
        expected_social_cost=Decimal("15.5"),  # type: ignore[arg-type]
        deviations=[
            PlayerDeviationsRecord(
                hospital="A",
                alternatives=[
                    AlternativePayoffRecord(
                        strategy=Decimal("1"),  # type: ignore[arg-type]
                        payoff=Decimal("-14.0"),  # type: ignore[arg-type]
                    )
                ],
            )
        ],
    )
    assert (
        json.loads(eq_rec.model_dump_json())["deviations"][0]["alternatives"][0]["strategy"] == 1.0
    )


def test_game_solve_request_supports_hospital_weights_and_validates_scenarios() -> None:
    cfg = load_config("experiments/configs/baseline_sample.yaml")
    hospitals = list(cfg.hospitals)
    hospitals[0] = HospitalConfig(
        id=hospitals[0].id,
        name=hospitals[0].name,
        inventory=hospitals[0].inventory,
        reserve=hospitals[0].reserve,
        weights=HospitalWeightsConfig(eta=25.0),
    )
    req = GameSolveRequest(
        hospitals=hospitals,
        weights=cfg.weights,
        transport_costs=cfg.transport_costs,
        scenarios=cfg.scenarios,
        mechanism="M2",
    )
    assert req.hospitals[0].weights.eta == 25.0

    with pytest.raises(ValidationError, match=r"sum to 1\.0"):
        GameSolveRequest(
            hospitals=_valid_hospitals(),
            weights=_valid_weights(),
            scenarios=[_valid_scenario(prob=0.5, scenario_id="bad")],
            mechanism="M1",
        )


def test_repeated_request_and_response_validation() -> None:
    game_req = GameSolveRequest(
        hospitals=_valid_hospitals(),
        weights=_valid_weights(),
        scenarios=[_valid_scenario(prob=1.0)],
        mechanism="M1",
    )
    supplied = _valid_supplied_payoffs()

    with pytest.raises(ValidationError, match="mutually exclusive"):
        RepeatedRequest(target="full_sharing")

    with pytest.raises(ValidationError, match="mutually exclusive"):
        RepeatedRequest(target="full_sharing", supplied_payoffs=supplied, game=game_req)

    # Full sharing requires both 0 and 1, and rejects social_optimum_profile.
    with pytest.raises(ValidationError, match="sharing levels 0 and 1"):
        RepeatedRequest(
            target="full_sharing",
            supplied_payoffs=_valid_supplied_payoffs([0.0, 0.5]),
        )
    with pytest.raises(ValidationError, match="sharing levels 0 and 1"):
        RepeatedRequest(
            target="full_sharing",
            game=GameSolveRequest(
                hospitals=_valid_hospitals(),
                weights=_valid_weights(),
                scenarios=[_valid_scenario(prob=1.0)],
                mechanism="M1",
                sharing_levels=[0.5, 1.0],
            ),
        )
    with pytest.raises(ValidationError, match="not applicable"):
        RepeatedRequest(
            target="full_sharing",
            supplied_payoffs=SuppliedPayoffTable(
                players=supplied.players,
                sharing_levels=supplied.sharing_levels,
                entries=supplied.entries,
                social_optimum_profile=[1.0, 0.0],
            ),
        )

    # social_optimum requires social_optimum_profile on supplied_payoffs.
    with pytest.raises(ValidationError, match="social_optimum_profile"):
        RepeatedRequest(target="social_optimum", supplied_payoffs=supplied)

    ok_opt = RepeatedRequest(
        target="social_optimum",
        discount_factor=0.8,
        supplied_payoffs=SuppliedPayoffTable(
            players=supplied.players,
            sharing_levels=supplied.sharing_levels,
            entries=supplied.entries,
            social_optimum_profile=[1.0, 0.0],
        ),
    )
    assert ok_opt.supplied_payoffs is not None

    # Grid errors: duplicate profile, incomplete grid, wrong vector length, NaN payoff, bool.
    with pytest.raises(ValidationError, match="Duplicate profile"):
        SuppliedPayoffTable(
            players=["H1", "H2"],
            sharing_levels=[0.0, 1.0],
            entries=[
                SuppliedPayoffEntry(profile=[0, 0], payoffs=[1, 1]),
                SuppliedPayoffEntry(profile=[0, 0], payoffs=[1, 1]),
            ],
        )
    with pytest.raises(ValidationError, match="must cover all"):
        SuppliedPayoffTable(
            players=["H1", "H2"],
            sharing_levels=[0.0, 1.0],
            entries=[SuppliedPayoffEntry(profile=[0, 0], payoffs=[1, 1])],
        )
    with pytest.raises(ValidationError, match="profile length"):
        SuppliedPayoffTable(
            players=["H1", "H2"],
            sharing_levels=[0.0, 1.0],
            entries=[SuppliedPayoffEntry(profile=[0], payoffs=[1, 1])],
        )
    with pytest.raises(ValidationError):
        SuppliedPayoffEntry(profile=[0, 0], payoffs=[float("nan"), 1.0])
    with pytest.raises(ValidationError):
        SuppliedPayoffEntry(profile=[0, 0], payoffs=[True, 1.0])

    # Serialize RepeatedResponse with Decimal inputs & None headline_threshold.
    thr = GrimTriggerThresholdRecord(
        u_T=Decimal("10"),  # type: ignore[arg-type]
        u_C=Decimal("8"),  # type: ignore[arg-type]
        u_P=Decimal("5"),  # type: ignore[arg-type]
        numerator=Decimal("2"),  # type: ignore[arg-type]
        denominator=Decimal("5"),  # type: ignore[arg-type]
        threshold=Decimal("0.4"),  # type: ignore[arg-type]
        status="valid_threshold",
        is_defined=True,
        is_valid_threshold=True,
        cooperation_is_best_response=False,
        explanation="valid",
    )
    h_res = HospitalRepeatedGameRecord(
        hospital="H1",
        target_action=Decimal("1"),  # type: ignore[arg-type]
        punishment_action=Decimal("0"),  # type: ignore[arg-type]
        u_T=10,
        u_C=8,
        u_P=5,
        u_sucker=3,
        u_security=5,
        best_deviation_strategy=0.0,
        best_deviation_profile=[0.0, 1.0],
        sucker_profile=[1.0, 0.0],
        security_strategy=0.0,
        security_worst_case_profile=[0.0, 0.0],
        validity=HospitalValidityChecksRecord(
            temptation_beats_coop=True,
            coop_beats_punishment=True,
            punishment_beats_sucker=True,
            mutual_coop_beats_alternating=True,
            denominator_nonzero=True,
            is_prisoners_dilemma=True,
            all_pd_checks_pass=True,
            redundancy_note="note",
        ),
        threshold_result=thr,
    )
    rep_resp = RepeatedResponse(
        core_version="0.1.0",
        players=["H1", "H2"],
        target_choice="full_sharing",
        target_profile=[1.0, 1.0],
        punishment_equilibria=[[0.0, 0.0]],
        punishment_reports=[
            PunishmentProfileRecord(
                punishment_profile=[0.0, 0.0],
                punishment_payoffs=[5.0, 5.0],
                is_strict_equilibrium=True,
                hospital_results={"H1": h_res},
                system_threshold=Decimal("0.4"),  # type: ignore[arg-type]
                governing_hospitals=["H1"],
                is_threshold_valid=True,
                all_pd_checks_pass=True,
                is_unconditionally_valid=True,
                status="valid_pd",
                status_reason="ok",
            )
        ],
        security_payoffs={
            "H1": SecurityPayoffRecord(
                player="H1",
                u_security=5.0,
                security_strategy=0.0,
                worst_case_profile=[0.0, 0.0],
            )
        },
        sucker_payoffs={"H1": Decimal("3")},  # type: ignore[dict-item]
        headline_threshold=None,
        headline_punishment_profile=None,
        headline_governing_hospitals=[],
        overall_status="no_valid_punishment_threshold",
        overall_explanation="none",
        discount_factor=0.85,
        sustained_at_discount_factor=None,
    )
    assert json.loads(rep_resp.model_dump_json())["sucker_payoffs"]["H1"] == 3.0


def test_remaining_response_and_generation_contracts() -> None:
    compat = CompatResponse(
        core_version="0.1.0",
        antigens={"O-": []},
        matrix={"O-": {"O-": True}},
        derivations=[
            CompatDerivationRecord(
                donor="O-",
                recipient="O-",
                donor_antigens=[],
                recipient_antigens=[],
                missing_antigens=[],
                compatible=True,
                penalty_kappa_1=0,
            )
        ],
        true_pair_count=27,
        theorems=[
            CompatTheoremRecord(id="T1", name="Reflexive", verified=True, statement="Compat(g,g)")
        ],
    )
    assert json.loads(compat.model_dump_json())["true_pair_count"] == 27

    presets = PresetsResponse(
        core_version="0.1.0",
        presets=[
            DemoPreset(
                id="worked",
                name="Worked Example",
                description="O+ mechanics",
                request=ClearRequest(
                    hospitals=_valid_hospitals(),
                    weights=_valid_weights(),
                    scenario=_valid_scenario(),
                    mechanism="M1",
                    profile={"A": 0.5, "B": 0.0, "C": 0.0},
                ),
            )
        ],
    )
    assert json.loads(presets.model_dump_json())["presets"][0]["id"] == "worked"

    gen_req = ScenarioGenerateRequest(
        hospitals=["H1", "H2", "H3"],
        base_demand={"H1": {"O-": 6.0}, "H2": {"O-": 4.0}, "H3": {"O-": 4.0}},
        surge_hospital="H2",
        multi_surge_hospitals=["H1", "H3"],
        surge_group="O-",
        seed=20261207,
    )
    gen_resp = ScenarioGenerateResponse(
        core_version="0.1.0",
        seed=gen_req.seed,
        omega_set_id="abc",
        scenarios=[
            GeneratedScenarioRecord(
                id="normal",
                kind="normal",
                description="Normal",
                probability=0.4,
                demand={"H1": {"O-": 6}},
                surge_hospitals=[],
                surge_groups=[],
                surge_multiplier=1.0,
            )
        ],
    )
    assert json.loads(gen_resp.model_dump_json())["seed"] == 20261207

    with pytest.raises(ValidationError):
        ScenarioGenerateRequest(
            hospitals=["H1", "H2", "H3"],
            base_demand={},
            surge_hospital="H2",
            multi_surge_hospitals=["H1", "H3"],
            surge_group="O-",
            probabilities=[0.5, 0.5],
            seed=1,
        )
    with pytest.raises(ValidationError, match="sum to 1"):
        ScenarioGenerateRequest(
            hospitals=["H1", "H2", "H3"],
            base_demand={},
            surge_hospital="H2",
            multi_surge_hospitals=["H1", "H3"],
            surge_group="O-",
            probabilities=[0.5, 0.5, 0.1, 0.1],
            seed=1,
        )
    with pytest.raises(ValidationError):
        ScenarioGenerateRequest(
            hospitals=["H1", "H2", "H3"],
            base_demand={},
            surge_hospital="H2",
            multi_surge_hospitals=["H1", "H1"],
            surge_group="O-",
            seed=1,
        )
    with pytest.raises(ValidationError):
        ScenarioGenerateRequest(
            hospitals=["H1", "H2", "H3"],
            base_demand={},
            surge_hospital="H2",
            multi_surge_hospitals=["H1", "H3"],
            surge_group="O-",
            seed=-1,
        )

    from tests.published_fixtures import build_sample_manifest, build_sample_published_bundle

    sample_run_id = "2026-12-10T11-57-37Z_sample_published_fixture"
    manifest = RunManifest.model_validate_json(
        build_sample_manifest(sample_run_id).model_dump_json()
    )
    published = PublishedBundle.model_validate_json(
        build_sample_published_bundle(sample_run_id).model_dump_json()
    )
    exp_list = ExperimentListResponse(
        core_version=published.core_version,
        runs=[
            ExperimentSummaryRecord(
                run_id=manifest.run_id,
                schema_version=manifest.schema_version,
                experiments=manifest.experiments,
                mechanisms=manifest.mechanisms,
                config_hash=manifest.config_hash,
                master_seed=manifest.master_seed,
                monte_carlo_draws=manifest.monte_carlo_draws,
                n_hospitals=manifest.n_hospitals,
                n_scenarios=manifest.n_scenarios,
                execution_mode=manifest.execution_mode,
                completed_at=manifest.completed_at,
                runtime_seconds=manifest.runtime_seconds,
                core_version=manifest.core_version,
            )
        ],
    )
    detail = ExperimentDetailResponse(
        core_version=published.core_version,
        manifest=manifest,
        published=published,
    )
    assert exp_list.runs[0].run_id == detail.manifest.run_id
