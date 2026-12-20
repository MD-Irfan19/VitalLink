"""Typed HTTP request and response schemas for the VitalLink FastAPI surface.

Core Pydantic configuration models and domain types are re-exported directly from
``vitallink_core`` to avoid duplicating validation or mathematical assumptions.
"""

from __future__ import annotations

import itertools
import math
from decimal import Decimal
from typing import Annotated, Literal, Self

from pydantic import BaseModel, BeforeValidator, ConfigDict, Field, model_validator

from vitallink_core.config import (
    BLOOD_GROUPS,
    FROZEN_SHARING_LEVELS,
    PROBABILITY_SUM_TOLERANCE,
    BloodGroup,
    DemandScenarioConfig,
    HospitalConfig,
    HospitalWeightsConfig,
    InventoryReserveConfig,
    MechanismCode,
    NonEmptyId,
    NonNegativeFloat,
    NonNegativeInt,
    OpenUnitIntervalFloat,
    Probability,
    RepeatedGameTarget,
    ScenarioSetConfig,
    SharingLevel,
    StrictModel,
    UnitIntervalFloat,
    WeightsConfig,
)
from vitallink_core.evaluation.metrics import MetricKind
from vitallink_core.game_theory.repeated_game import (
    OverallRepeatedGameStatus,
    PunishmentStatus,
    ThresholdStatus,
)
from vitallink_core.logic.compatibility import Antigen
from vitallink_core.simulation.experiments import BaselineSnapshot, PublishedBundle, RunManifest
from vitallink_core.simulation.scenarios import ScenarioKind

__all__ = [
    "BLOOD_GROUPS",
    "FROZEN_SHARING_LEVELS",
    "Antigen",
    "BaselineSnapshot",
    "BloodGroup",
    "ClearMechanismCode",
    "ClearRequest",
    "ClearResponse",
    "CompatDerivationRecord",
    "CompatResponse",
    "CompatTheoremRecord",
    "CoreResponseModel",
    "DemandScenarioConfig",
    "DemoPreset",
    "DominanceAlternativeStatusRecord",
    "DominanceCounterexampleRecord",
    "EfficiencyGapRecord",
    "EquilibriumRecord",
    "ErrorResponse",
    "ExperimentDetailResponse",
    "ExperimentListResponse",
    "ExperimentSummaryRecord",
    "GameSolveRequest",
    "GameSolveResponse",
    "GeneratedScenarioRecord",
    "GrimTriggerThresholdRecord",
    "HealthResponse",
    "HospitalClearAttributionRecord",
    "HospitalConfig",
    "HospitalGroupQty",
    "HospitalRepeatedGameRecord",
    "HospitalValidityChecksRecord",
    "HospitalWeightsConfig",
    "InventoryReserveConfig",
    "LocalSubRecord",
    "MechanismCode",
    "MetricKind",
    "NonEmptyId",
    "NonNegativeFloat",
    "NonNegativeInt",
    "OpenUnitIntervalFloat",
    "OverallRepeatedGameStatus",
    "PlayerDeviationsRecord",
    "PresetsResponse",
    "Probability",
    "ProfileDeviationAlternativeRecord",
    "ProfileMetricsRecord",
    "ProfilePayoffRecord",
    "ProfilePlayerBestResponseRecord",
    "PublishedBundle",
    "PunishmentProfileRecord",
    "PunishmentStatus",
    "RegretRecord",
    "RepeatedGameTarget",
    "RepeatedRequest",
    "RepeatedResponse",
    "ResponseFiniteFloat",
    "ResponseNonNegativeFloat",
    "ResponseSharingLevel",
    "RunManifest",
    "ScenarioGenerateRequest",
    "ScenarioGenerateResponse",
    "ScenarioKind",
    "ScenarioSetConfig",
    "SecurityPayoffRecord",
    "SharingLevel",
    "StrategicMechanismCode",
    "StrictModel",
    "SuppliedPayoffEntry",
    "SuppliedPayoffTable",
    "ThresholdStatus",
    "TransferRecord",
    "UnitIntervalFloat",
    "ValidationErrorDetail",
    "WeakDominanceRecord",
    "WeightsConfig",
]

ClearMechanismCode = Literal["M0", "M1", "M2", "M3-pool"]
StrategicMechanismCode = Literal["M1", "M2"]


def _reject_bool_and_validate_finite(value: object) -> float:
    """Validate finite signed numeric input values (int/float) while rejecting booleans."""
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError(f"Expected a finite numeric value; got {value!r}.")
    numeric = float(value)
    if not math.isfinite(numeric):
        raise ValueError(f"Expected a finite numeric value; got {value!r}.")
    return numeric


def _coerce_response_finite(value: object) -> float:
    """Convert finite int, float, or Decimal response values to JSON-safe finite floats."""
    if isinstance(value, bool) or not isinstance(value, (int, float, Decimal)):
        raise ValueError(f"Expected a finite numeric response value; got {value!r}.")
    if isinstance(value, Decimal) and not value.is_finite():
        raise ValueError(f"Response numeric value must be finite; got {value!r}.")
    numeric = float(value)
    if not math.isfinite(numeric):
        raise ValueError(f"Response numeric value must be finite; got {value!r}.")
    return numeric


def _coerce_response_non_negative(value: object) -> float:
    """Validate non-negative finite int, float, or Decimal response values."""
    numeric = _coerce_response_finite(value)
    if numeric < 0.0:
        raise ValueError(f"Response numeric value must be non-negative; got {value!r}.")
    return numeric


def _coerce_response_sharing_level(value: object) -> float:
    """Validate frozen sharing levels {0, 0.5, 1} accepting Decimal core outputs."""
    numeric = _coerce_response_finite(value)
    if numeric not in FROZEN_SHARING_LEVELS:
        raise ValueError(f"Sharing level must be one of {{0, 0.5, 1}}; got {value!r}.")
    return numeric


FiniteFloat = Annotated[float, BeforeValidator(_reject_bool_and_validate_finite)]
ResponseFiniteFloat = Annotated[float, BeforeValidator(_coerce_response_finite)]
ResponseNonNegativeFloat = Annotated[float, BeforeValidator(_coerce_response_non_negative)]
ResponseSharingLevel = Annotated[float, BeforeValidator(_coerce_response_sharing_level)]


def _validate_unique_ids(values: list[str], label: str) -> list[str]:
    seen: set[str] = set()
    duplicates: list[str] = []
    for item in values:
        if item in seen and item not in duplicates:
            duplicates.append(item)
        seen.add(item)
    if duplicates:
        raise ValueError(f"Duplicate {label} identifiers are not allowed: {duplicates}.")
    return values


def _has_hospital_weight_overrides(hospitals: list[HospitalConfig]) -> list[str]:
    """Return hospital IDs defining non-null per-hospital utility weights."""
    overridden: list[str] = []
    for hospital in hospitals:
        hw = hospital.weights
        if any(v is not None for v in (hw.alpha, hw.beta, hw.gamma, hw.eta)):
            overridden.append(hospital.id)
    return overridden


def _validate_hospital_references(
    hospitals: list[HospitalConfig],
    transport_costs: dict[NonEmptyId, dict[NonEmptyId, NonNegativeFloat]],
    scenarios: list[DemandScenarioConfig],
) -> set[str]:
    """Validate hospital uniqueness and references in transport costs and scenario demands."""
    hospital_ids = _validate_unique_ids([h.id for h in hospitals], "hospital")
    known_hospitals = set(hospital_ids)

    for scenario in scenarios:
        unknown_demand = sorted(set(scenario.demand) - known_hospitals)
        if unknown_demand:
            raise ValueError(
                f"Scenario {scenario.id!r} references unknown hospitals: {unknown_demand}."
            )

    for origin, destinations in transport_costs.items():
        if origin not in known_hospitals:
            raise ValueError(f"Transport cost origin {origin!r} is not a configured hospital.")
        for dest, cost in destinations.items():
            if dest not in known_hospitals:
                raise ValueError(
                    f"Transport cost destination {dest!r} is not a configured hospital."
                )
            if origin == dest and cost != 0.0:
                raise ValueError(
                    f"Self-transport cost for hospital {origin!r} must be 0 (got {cost})."
                )

    return known_hospitals


# =============================================================================
# Common Envelopes (/health, errors)
# =============================================================================


class CoreResponseModel(StrictModel):
    """Base schema for every successful API response carrying ``core_version``."""

    core_version: str


class HealthResponse(CoreResponseModel):
    """Liveness and version check response contract for ``GET /health``."""

    status: Literal["ok"] = "ok"


class ValidationErrorDetail(BaseModel):
    """Typed FastAPI/Pydantic validation error item permitting diagnostic metadata."""

    model_config = ConfigDict(extra="allow")

    loc: list[str | int]
    msg: str
    type: str


class ErrorResponse(CoreResponseModel):
    """Structured HTTP error envelope preserving ``core_version``."""

    detail: str | list[ValidationErrorDetail]


# =============================================================================
# Compatibility Router (GET /api/compat)
# =============================================================================


class CompatDerivationRecord(StrictModel):
    """Structured antigen-set derivation and substitution penalty for a pair."""

    donor: BloodGroup
    recipient: BloodGroup
    donor_antigens: list[Antigen]
    recipient_antigens: list[Antigen]
    missing_antigens: list[Antigen]
    compatible: bool
    penalty_kappa_1: int | None


class CompatTheoremRecord(StrictModel):
    """Formal verification result for one Model 1 compatibility theorem (T1-T7)."""

    id: Literal["T1", "T2", "T3", "T4", "T5", "T6", "T7"]
    name: str
    verified: bool
    statement: str


class CompatResponse(CoreResponseModel):
    """Complete ABO/Rh compatibility matrix, antigen sets, traces, and T1-T7."""

    antigens: dict[BloodGroup, list[Antigen]]
    matrix: dict[BloodGroup, dict[BloodGroup, bool]]
    derivations: list[CompatDerivationRecord]
    true_pair_count: NonNegativeInt
    theorems: list[CompatTheoremRecord]


# =============================================================================
# Allocation Router (POST /api/clear & GET /api/presets)
# =============================================================================


class HospitalGroupQty(StrictModel):
    """Typed unit count indexed by hospital and blood group."""

    hospital: NonEmptyId
    blood_group: BloodGroup
    units: NonNegativeInt


class LocalSubRecord(StrictModel):
    """Typed local substitution record for intra-hospital compatible unit assignment."""

    hospital: NonEmptyId
    donor_group: BloodGroup
    recipient_group: BloodGroup
    units: NonNegativeInt


class TransferRecord(StrictModel):
    """Typed inter-hospital transfer record without stringified tuple keys."""

    from_hospital: NonEmptyId
    to_hospital: NonEmptyId
    donor_group: BloodGroup
    recipient_group: BloodGroup
    units: NonNegativeInt


class HospitalClearAttributionRecord(StrictModel):
    """Per-hospital cost attribution summary for a single cleared scenario."""

    hospital: NonEmptyId
    shortage_units: NonNegativeInt
    transport_cost: ResponseNonNegativeFloat
    substitution_cost: ResponseNonNegativeFloat


class ClearRequest(StrictModel):
    """Request contract for ``POST /api/clear`` (single scenario & fixed profile).

    Single-scenario clearing uses system ``weights`` (lambda_s, lambda_t, lambda_p,
    kappa, theta); per-hospital utility overrides on ``HospitalConfig.weights`` are
    only supported on strategic multi-scenario endpoints and are rejected if set.
    """

    hospitals: list[HospitalConfig] = Field(min_length=1)
    weights: WeightsConfig
    transport_costs: dict[NonEmptyId, dict[NonEmptyId, NonNegativeFloat]] = Field(
        default_factory=dict
    )
    scenario: DemandScenarioConfig
    mechanism: ClearMechanismCode = "M1"
    profile: dict[NonEmptyId, SharingLevel]

    @model_validator(mode="after")
    def _validate_clear_inputs(self) -> Self:
        known_hospitals = _validate_hospital_references(
            self.hospitals,
            self.transport_costs,
            [self.scenario],
        )
        overridden_weights = _has_hospital_weight_overrides(self.hospitals)
        if overridden_weights:
            raise ValueError(
                "Single-scenario /api/clear does not support per-hospital utility weight "
                f"overrides (alpha/beta/gamma/eta) on hospitals {overridden_weights}; "
                "use /api/game/solve or /api/repeated for heterogeneous hospital weights."
            )
        missing_profile = sorted(known_hospitals - set(self.profile))
        extra_profile = sorted(set(self.profile) - known_hospitals)
        if missing_profile or extra_profile:
            raise ValueError(
                "Strategy profile must match configured hospitals exactly; "
                f"missing={missing_profile}, unexpected={extra_profile}."
            )
        return self


class ClearResponse(CoreResponseModel):
    """Decoded allocation, transfers, caps, costs, and attributions for ``POST /api/clear``."""

    mechanism: ClearMechanismCode
    scenario_id: NonEmptyId
    profile: dict[NonEmptyId, ResponseSharingLevel]
    local_first: list[HospitalGroupQty]
    local_subs: list[LocalSubRecord]
    transfers: list[TransferRecord]
    unmet: list[HospitalGroupQty]
    leftover: list[HospitalGroupQty]
    export_caps: list[HospitalGroupQty]
    inflow_caps: list[HospitalGroupQty]
    total_unmet: NonNegativeInt
    transport_cost: NonNegativeInt
    substitution_cost: NonNegativeInt
    objective: NonNegativeInt
    lambda_s_used: NonNegativeInt
    cost_scale: int = Field(ge=1)
    weight_scale: int = Field(ge=1)
    hospital_attributions: list[HospitalClearAttributionRecord]


class DemoPreset(StrictModel):
    """Deterministic Lab scenario preset pre-populated as a valid ClearRequest."""

    id: NonEmptyId
    name: str
    description: str
    request: ClearRequest


class PresetsResponse(CoreResponseModel):
    """List of named synthetic demo presets for the interactive Lab."""

    presets: list[DemoPreset]


# =============================================================================
# Game Router (POST /api/game/solve)
# =============================================================================


class AlternativePayoffRecord(StrictModel):
    """Unilateral deviation payoff at a specific alternative strategy level."""

    strategy: ResponseSharingLevel
    payoff: ResponseFiniteFloat


class PlayerDeviationsRecord(StrictModel):
    """All alternative unilateral strategy payoffs for one hospital."""

    hospital: NonEmptyId
    alternatives: list[AlternativePayoffRecord]


class ProfileDeviationAlternativeRecord(StrictModel):
    """Backend-computed unilateral deviation outcome from a base strategic profile."""

    strategy: ResponseSharingLevel
    alternative_payoff: ResponseFiniteFloat
    delta: ResponseFiniteFloat
    is_profitable: bool
    is_payoff_equivalent: bool


class ProfilePlayerBestResponseRecord(StrictModel):
    """Backend-computed best-response status and unilateral deviations for one hospital."""

    hospital: NonEmptyId
    strategy: ResponseSharingLevel
    payoff: ResponseFiniteFloat
    is_best_response: bool
    is_strict_best_response: bool
    has_profitable_deviation: bool
    has_payoff_equivalent_alternative: bool
    regret: ResponseNonNegativeFloat
    alternatives: list[ProfileDeviationAlternativeRecord]


class ProfilePayoffRecord(StrictModel):
    """Expected hospital payoffs and system social cost for one strategy profile."""

    profile: list[ResponseSharingLevel]
    profile_key: str
    payoffs: dict[NonEmptyId, ResponseFiniteFloat]
    expected_social_cost: ResponseNonNegativeFloat
    best_responses: list[ProfilePlayerBestResponseRecord] = Field(default_factory=list)


class EquilibriumRecord(StrictModel):
    """Pure Nash equilibrium summary with strict flag and unilateral deviations."""

    profile: list[ResponseSharingLevel]
    profile_key: str
    payoffs: dict[NonEmptyId, ResponseFiniteFloat]
    strict: bool
    expected_social_cost: ResponseNonNegativeFloat
    deviations: list[PlayerDeviationsRecord]


class RegretRecord(StrictModel):
    """Maximum-regret summary (used directly and as no-NE epsilon fallback)."""

    profile: list[ResponseSharingLevel]
    profile_key: str
    max_regret: ResponseNonNegativeFloat
    player_regrets: dict[NonEmptyId, ResponseNonNegativeFloat]
    is_pure_nash: bool
    is_epsilon_fallback: bool


class DominanceAlternativeStatusRecord(StrictModel):
    """Strict-advantage status of ``candidate`` over one alternative strategy level."""

    alternative_strategy: ResponseSharingLevel
    strictly_better_somewhere: bool


class DominanceCounterexampleRecord(StrictModel):
    """First counterexample profile where an alternative beats ``candidate``."""

    alternative_strategy: ResponseSharingLevel
    counterexample_profile: list[ResponseSharingLevel]
    deviation_gain: ResponseNonNegativeFloat


class WeakDominanceRecord(StrictModel):
    """Mirror of ``vitallink_core.game_theory.equilibrium.DominanceCheck``."""

    player: NonEmptyId
    candidate: ResponseSharingLevel
    weakly_best_everywhere: bool
    weakly_dominant: bool
    strict_advantage_over_each_alt: list[DominanceAlternativeStatusRecord]
    counterexamples: list[DominanceCounterexampleRecord]


class ProfileMetricsRecord(StrictModel):
    """Expected §9 metrics for a fixed profile and mechanism."""

    total_demand: ResponseNonNegativeFloat
    unmet_demand: ResponseNonNegativeFloat
    demand_fulfillment_rate: ResponseNonNegativeFloat
    transport_cost: ResponseNonNegativeFloat
    substitution_cost: ResponseNonNegativeFloat
    retained_inventory: ResponseNonNegativeFloat
    future_exposure: ResponseNonNegativeFloat
    social_cost: ResponseNonNegativeFloat


class EfficiencyGapRecord(StrictModel):
    """PoA, PoS, absolute gaps, and epsilon-fallback metrics."""

    has_pure_equilibrium: bool
    metric_kind: MetricKind
    social_optimum_profile: list[ResponseSharingLevel]
    social_optimum_cost: ResponseNonNegativeFloat
    worst_equilibrium_profile: list[ResponseSharingLevel] | None = None
    worst_equilibrium_cost: ResponseNonNegativeFloat | None = None
    best_equilibrium_profile: list[ResponseSharingLevel] | None = None
    best_equilibrium_cost: ResponseNonNegativeFloat | None = None
    poa: ResponseNonNegativeFloat | None = None
    pos: ResponseNonNegativeFloat | None = None
    poa_gap: ResponseNonNegativeFloat | None = None
    pos_gap: ResponseNonNegativeFloat | None = None
    epsilon_fallback: RegretRecord | None = None
    fallback_social_cost: ResponseNonNegativeFloat | None = None
    fallback_ratio: ResponseNonNegativeFloat | None = None
    fallback_gap: ResponseNonNegativeFloat | None = None


class GameSolveRequest(StrictModel):
    """Request contract for ``POST /api/game/solve`` over a small scenario set.

    Supports optional per-hospital utility overrides on ``HospitalConfig.weights``
    for expected-utility payoff tables and equilibria (forwarded to
    ``evaluate_strategic_game(..., hospital_weights=...)``), while system social cost,
    M3 benchmarks, PoA, and PoS always use common system ``weights``.
    """

    hospitals: list[HospitalConfig] = Field(min_length=1)
    weights: WeightsConfig
    transport_costs: dict[NonEmptyId, dict[NonEmptyId, NonNegativeFloat]] = Field(
        default_factory=dict
    )
    scenarios: list[DemandScenarioConfig] = Field(min_length=1)
    mechanism: StrategicMechanismCode = "M1"
    sharing_levels: list[SharingLevel] = Field(
        default_factory=lambda: list(FROZEN_SHARING_LEVELS),
        min_length=1,
    )
    tol: NonNegativeFloat = 0.0

    @model_validator(mode="after")
    def _validate_game_inputs(self) -> Self:
        if len(set(self.sharing_levels)) != len(self.sharing_levels):
            raise ValueError("Sharing levels must not contain duplicates.")
        ScenarioSetConfig(scenarios=self.scenarios)
        _validate_hospital_references(self.hospitals, self.transport_costs, self.scenarios)
        return self


class GameSolveResponse(CoreResponseModel):
    """Strategic payoff table, equilibria, social costs, PoA/PoS, and M3 benchmarks."""

    mechanism: StrategicMechanismCode
    players: list[NonEmptyId]
    sharing_levels: list[ResponseSharingLevel]
    payoff_table: list[ProfilePayoffRecord]
    equilibrium_count: NonNegativeInt
    strict_equilibrium_count: NonNegativeInt
    weak_equilibrium_count: NonNegativeInt
    equilibria: list[EquilibriumRecord]
    epsilon_fallback: RegretRecord | None = None
    weak_dominance_zero: list[WeakDominanceRecord]
    efficiency: EfficiencyGapRecord
    m3_pool_profile: list[ResponseSharingLevel]
    m3_pool_cost: ResponseNonNegativeFloat
    m3_opt_profile: list[ResponseSharingLevel]
    m3_opt_cost: ResponseNonNegativeFloat
    headline_profile: list[ResponseSharingLevel]
    headline_metrics: ProfileMetricsRecord
    m0_metrics: ProfileMetricsRecord
    m3_pool_metrics: ProfileMetricsRecord
    m3_opt_metrics: ProfileMetricsRecord
    cooperation_efficiency: ResponseFiniteFloat | None = None


# =============================================================================
# Repeated Game Router (POST /api/repeated)
# =============================================================================


class SuppliedPayoffEntry(StrictModel):
    """Single strategy profile row in a caller-supplied finite payoff table."""

    profile: list[SharingLevel] = Field(min_length=1)
    payoffs: list[FiniteFloat] = Field(min_length=1)


class SuppliedPayoffTable(StrictModel):
    """Complete Cartesian stage-game payoff table supplied directly to ``/api/repeated``."""

    players: list[NonEmptyId] = Field(min_length=1)
    sharing_levels: list[SharingLevel] = Field(
        default_factory=lambda: list(FROZEN_SHARING_LEVELS),
        min_length=1,
    )
    entries: list[SuppliedPayoffEntry] = Field(min_length=1)
    social_optimum_profile: list[SharingLevel] | None = None

    @model_validator(mode="after")
    def _validate_payoff_grid(self) -> Self:
        players = _validate_unique_ids(self.players, "player")
        if len(set(self.sharing_levels)) != len(self.sharing_levels):
            raise ValueError("Sharing levels must not contain duplicates.")

        n_players = len(players)
        allowed_levels = set(self.sharing_levels)
        seen_profiles: set[tuple[float, ...]] = set()

        for entry in self.entries:
            if len(entry.profile) != n_players:
                raise ValueError(
                    f"Entry profile length ({len(entry.profile)}) must match player count "
                    f"({n_players})."
                )
            if len(entry.payoffs) != n_players:
                raise ValueError(
                    f"Entry payoffs length ({len(entry.payoffs)}) must match player count "
                    f"({n_players})."
                )
            invalid_levels = [lvl for lvl in entry.profile if lvl not in allowed_levels]
            if invalid_levels:
                raise ValueError(
                    f"Entry profile {entry.profile} uses levels outside {self.sharing_levels}: "
                    f"{invalid_levels}."
                )
            key = tuple(entry.profile)
            if key in seen_profiles:
                raise ValueError(f"Duplicate profile {entry.profile} in supplied payoff entries.")
            seen_profiles.add(key)

        expected_profiles = set(itertools.product(self.sharing_levels, repeat=n_players))
        if seen_profiles != expected_profiles:
            raise ValueError(
                f"Supplied payoff entries must cover all {len(expected_profiles)} Cartesian "
                f"profiles; received {len(seen_profiles)}."
            )

        if self.social_optimum_profile is not None:
            if len(self.social_optimum_profile) != n_players:
                raise ValueError(
                    f"social_optimum_profile length ({len(self.social_optimum_profile)}) must "
                    f"match player count ({n_players})."
                )
            if any(lvl not in allowed_levels for lvl in self.social_optimum_profile):
                raise ValueError(
                    f"social_optimum_profile {self.social_optimum_profile} contains levels outside "
                    f"{self.sharing_levels}."
                )

        return self


class RepeatedRequest(StrictModel):
    """Mutually exclusive request contract for ``POST /api/repeated``."""

    target: RepeatedGameTarget = "full_sharing"
    discount_factor: OpenUnitIntervalFloat | None = None
    tol: NonNegativeFloat = 0.0
    supplied_payoffs: SuppliedPayoffTable | None = None
    game: GameSolveRequest | None = None

    @model_validator(mode="after")
    def _validate_repeated_modes(self) -> Self:
        has_supplied = self.supplied_payoffs is not None
        has_game = self.game is not None
        if has_supplied == has_game:
            raise ValueError(
                "Provide exactly one of 'supplied_payoffs' or 'game' (mutually exclusive)."
            )

        if self.supplied_payoffs is not None:
            active_levels = self.supplied_payoffs.sharing_levels
        else:
            assert self.game is not None
            active_levels = self.game.sharing_levels
        if 0.0 not in active_levels or 1.0 not in active_levels:
            raise ValueError(
                f"Repeated-game Model 4 evaluation requires sharing levels 0 and 1 in "
                f"sharing_levels for target={self.target!r} and sucker payoffs; "
                f"got {active_levels}."
            )

        if self.supplied_payoffs is not None:
            if (
                self.target == "social_optimum"
                and self.supplied_payoffs.social_optimum_profile is None
            ):
                raise ValueError(
                    "'supplied_payoffs.social_optimum_profile' is required when "
                    "target='social_optimum'."
                )
            if (
                self.target == "full_sharing"
                and self.supplied_payoffs.social_optimum_profile is not None
            ):
                raise ValueError(
                    "'supplied_payoffs.social_optimum_profile' is not applicable when "
                    "target='full_sharing'."
                )

        return self


class GrimTriggerThresholdRecord(StrictModel):
    """Grim Trigger threshold evaluation for one hospital and punishment equilibrium."""

    u_T: ResponseFiniteFloat
    u_C: ResponseFiniteFloat
    u_P: ResponseFiniteFloat
    numerator: ResponseFiniteFloat
    denominator: ResponseFiniteFloat
    threshold: ResponseFiniteFloat | None = None
    status: ThresholdStatus
    is_defined: bool
    is_valid_threshold: bool
    cooperation_is_best_response: bool
    explanation: str


class HospitalValidityChecksRecord(StrictModel):
    """Model 4 Prisoner's Dilemma validity flags using documented sucker payoff."""

    temptation_beats_coop: bool
    coop_beats_punishment: bool
    punishment_beats_sucker: bool
    mutual_coop_beats_alternating: bool
    denominator_nonzero: bool
    is_prisoners_dilemma: bool
    all_pd_checks_pass: bool
    redundancy_note: str


class SecurityPayoffRecord(StrictModel):
    """Pure-strategy security (maxmin) diagnostic for one hospital."""

    player: NonEmptyId
    u_security: ResponseFiniteFloat
    security_strategy: ResponseSharingLevel
    worst_case_profile: list[ResponseSharingLevel]


class HospitalRepeatedGameRecord(StrictModel):
    """Per-hospital repeated-game payoffs, sucker/security diagnostics, and delta*."""

    hospital: NonEmptyId
    target_action: ResponseSharingLevel
    punishment_action: ResponseSharingLevel
    u_T: ResponseFiniteFloat
    u_C: ResponseFiniteFloat
    u_P: ResponseFiniteFloat
    u_sucker: ResponseFiniteFloat
    u_security: ResponseFiniteFloat
    best_deviation_strategy: ResponseSharingLevel
    best_deviation_profile: list[ResponseSharingLevel]
    sucker_profile: list[ResponseSharingLevel]
    security_strategy: ResponseSharingLevel
    security_worst_case_profile: list[ResponseSharingLevel]
    validity: HospitalValidityChecksRecord
    threshold_result: GrimTriggerThresholdRecord


class PunishmentProfileRecord(StrictModel):
    """Grim Trigger analysis evaluated under a single pure-strategy Nash punishment."""

    punishment_profile: list[ResponseSharingLevel]
    punishment_payoffs: list[ResponseFiniteFloat]
    is_strict_equilibrium: bool
    hospital_results: dict[NonEmptyId, HospitalRepeatedGameRecord]
    system_threshold: ResponseFiniteFloat | None = None
    governing_hospitals: list[NonEmptyId]
    is_threshold_valid: bool
    all_pd_checks_pass: bool
    is_unconditionally_valid: bool
    status: PunishmentStatus
    status_reason: str


class RepeatedResponse(CoreResponseModel):
    """Complete Model 4 Grim Trigger report for ``POST /api/repeated``."""

    players: list[NonEmptyId]
    target_choice: RepeatedGameTarget
    target_profile: list[ResponseSharingLevel]
    punishment_equilibria: list[list[ResponseSharingLevel]]
    punishment_reports: list[PunishmentProfileRecord]
    security_payoffs: dict[NonEmptyId, SecurityPayoffRecord]
    sucker_payoffs: dict[NonEmptyId, ResponseFiniteFloat]
    headline_threshold: ResponseFiniteFloat | None = None
    headline_punishment_profile: list[ResponseSharingLevel] | None = None
    headline_governing_hospitals: list[NonEmptyId]
    overall_status: OverallRepeatedGameStatus
    overall_explanation: str
    discount_factor: OpenUnitIntervalFloat | None = None
    sustained_at_discount_factor: bool | None = None


# =============================================================================
# Scenario Generator Router (POST /api/scenarios/generate)
# =============================================================================


class ScenarioGenerateRequest(StrictModel):
    """Seeded Poisson surge-scenario generation request for ``POST /api/scenarios/generate``."""

    hospitals: list[NonEmptyId] = Field(min_length=1)
    base_demand: dict[NonEmptyId, dict[BloodGroup, NonNegativeFloat]]
    surge_hospital: NonEmptyId
    multi_surge_hospitals: list[NonEmptyId] = Field(min_length=2)
    surge_group: BloodGroup
    hospital_surge_multiplier: NonNegativeFloat = 2.0
    multi_surge_multiplier: NonNegativeFloat = 1.5
    group_surge_multiplier: NonNegativeFloat = 2.0
    probabilities: list[Probability] = Field(
        default_factory=lambda: [0.4, 0.25, 0.2, 0.15],
        min_length=4,
        max_length=4,
    )
    seed: NonNegativeInt

    @model_validator(mode="after")
    def _validate_generation_inputs(self) -> Self:
        hospital_ids = _validate_unique_ids(self.hospitals, "hospital")
        known_hospitals = set(hospital_ids)

        unknown_base = sorted(set(self.base_demand) - known_hospitals)
        if unknown_base:
            raise ValueError(f"base_demand references unknown hospitals: {unknown_base}.")
        if self.surge_hospital not in known_hospitals:
            raise ValueError(
                f"surge_hospital {self.surge_hospital!r} is not in hospitals {hospital_ids}."
            )

        multi_unique = _validate_unique_ids(self.multi_surge_hospitals, "multi_surge_hospital")
        unknown_multi = sorted(set(multi_unique) - known_hospitals)
        if unknown_multi:
            raise ValueError(
                f"multi_surge_hospitals references unknown hospitals: {unknown_multi}."
            )

        total_prob = sum(self.probabilities)
        if not math.isclose(total_prob, 1.0, rel_tol=0.0, abs_tol=PROBABILITY_SUM_TOLERANCE):
            raise ValueError(f"Scenario probabilities must sum to 1.0 (got {total_prob:.8g}).")

        return self


class GeneratedScenarioRecord(StrictModel):
    """Single realized scenario generated deterministically from synthetic surge rates."""

    id: NonEmptyId
    kind: ScenarioKind
    description: str
    probability: Probability
    demand: dict[NonEmptyId, dict[BloodGroup, NonNegativeInt]]
    surge_hospitals: list[NonEmptyId]
    surge_groups: list[BloodGroup]
    surge_multiplier: ResponseNonNegativeFloat


class ScenarioGenerateResponse(CoreResponseModel):
    """Generated synthetic scenario set for ``POST /api/scenarios/generate``."""

    seed: NonNegativeInt
    omega_set_id: str
    scenarios: list[GeneratedScenarioRecord]
    synthetic_data_notice: str = (
        "Generated from synthetic rates via seeded Poisson sampling; not a demand forecast."
    )


# =============================================================================
# Experiments Router (GET /api/experiments & GET /api/experiments/{run_id})
# =============================================================================


class ExperimentSummaryRecord(StrictModel):
    """Compact summary entry for a published experiment run."""

    run_id: NonEmptyId
    schema_version: str
    experiments: list[str]
    mechanisms: list[MechanismCode]
    config_hash: str
    master_seed: NonNegativeInt
    monte_carlo_draws: NonNegativeInt
    n_hospitals: int = Field(ge=1)
    n_scenarios: int = Field(ge=1)
    execution_mode: str
    completed_at: str
    runtime_seconds: ResponseNonNegativeFloat
    core_version: str


class ExperimentListResponse(CoreResponseModel):
    """List of published experiment runs for ``GET /api/experiments``."""

    runs: list[ExperimentSummaryRecord]


class ExperimentDetailResponse(CoreResponseModel):
    """Published experiment manifest and bundle for ``GET /api/experiments/{run_id}``."""

    manifest: RunManifest
    published: PublishedBundle
