"""Configuration schema and YAML loader for VitalLink experiments.

All schema constraints follow ``docs/PROJECT_OVERVIEW.md``:
- 3 to 5 hospitals
- 8 ABO/Rh PRBC blood groups
- Frozen strategy set {0, 0.5, 1}
- Non-negative inventory, reserves, and demand; reserves <= inventory
- Valid scenario probabilities summing to 1
- Unique hospital and scenario identifiers
"""

from __future__ import annotations

import math
from pathlib import Path
from typing import Annotated, Literal, Self

import yaml
from pydantic import (
    BaseModel,
    BeforeValidator,
    ConfigDict,
    Field,
    StringConstraints,
    field_validator,
    model_validator,
)

BloodGroup = Literal["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"]
MechanismCode = Literal["M0", "M1", "M2", "M3-pool", "M3-opt"]
ExperimentCode = Literal["E1", "E2", "E3", "E4", "E5", "E6", "E7"]
SweepParameter = Literal["reserve_scale", "theta", "transport_scale", "surge_scale", "eta_bar"]
RepeatedGameTarget = Literal["full_sharing", "social_optimum"]

BLOOD_GROUPS: tuple[BloodGroup, ...] = ("O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+")
FROZEN_SHARING_LEVELS: tuple[float, ...] = (0.0, 0.5, 1.0)
DEFAULT_MECHANISMS: tuple[MechanismCode, ...] = ("M0", "M1", "M2", "M3-pool", "M3-opt")
DEFAULT_EXPERIMENTS: tuple[ExperimentCode, ...] = ("E1", "E2", "E3", "E4", "E5", "E6", "E7")
DEFAULT_REPEATED_GAME_TARGETS: tuple[RepeatedGameTarget, ...] = (
    "full_sharing",
    "social_optimum",
)
MIN_HOSPITALS = 3
MAX_HOSPITALS = 5
PROBABILITY_SUM_TOLERANCE = 1e-6


def _reject_bool(value: object) -> object:
    """Reject boolean values before numeric validation (bool is a subclass of int)."""
    if isinstance(value, bool):
        raise ValueError("Boolean value is not valid for a numeric field.")
    return value


def _validate_sharing_level(value: object) -> float:
    """Validate that a sharing level belongs to the frozen strategy set {0, 0.5, 1}."""
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError(f"Sharing level must be one of {{0, 0.5, 1}}; got {value!r}.")
    numeric = float(value)
    if not math.isfinite(numeric) or numeric not in FROZEN_SHARING_LEVELS:
        raise ValueError(f"Sharing level must be one of {{0, 0.5, 1}}; got {value!r}.")
    return numeric


def _find_duplicates(values: list[str]) -> list[str]:
    """Return duplicate identifiers in first-seen duplicate order."""
    seen: set[str] = set()
    duplicates: list[str] = []
    for item in values:
        if item in seen and item not in duplicates:
            duplicates.append(item)
        seen.add(item)
    return duplicates


NonEmptyId = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]
NonNegativeInt = Annotated[int, BeforeValidator(_reject_bool), Field(ge=0)]
NonNegativeFloat = Annotated[
    float,
    BeforeValidator(_reject_bool),
    Field(ge=0.0, allow_inf_nan=False),
]
Probability = Annotated[
    float,
    BeforeValidator(_reject_bool),
    Field(ge=0.0, le=1.0, allow_inf_nan=False),
]
UnitIntervalFloat = Annotated[
    float,
    BeforeValidator(_reject_bool),
    Field(ge=0.0, le=1.0, allow_inf_nan=False),
]
OpenUnitIntervalFloat = Annotated[
    float,
    BeforeValidator(_reject_bool),
    Field(gt=0.0, lt=1.0, allow_inf_nan=False),
]
SharingLevel = Annotated[float, BeforeValidator(_validate_sharing_level)]


class StrictModel(BaseModel):
    """Base Pydantic model forbidding unknown fields."""

    model_config = ConfigDict(extra="forbid")


class InventoryReserveConfig(StrictModel):
    """Per-blood-group initial inventory, protected reserves, and replenishment."""

    inventory: dict[BloodGroup, NonNegativeInt] = Field(default_factory=dict)
    reserve: dict[BloodGroup, NonNegativeInt] = Field(default_factory=dict)
    replenishment: dict[BloodGroup, NonNegativeInt] = Field(default_factory=dict)

    @model_validator(mode="after")
    def _validate_reserves_against_inventory(self) -> Self:
        for group, reserve_qty in self.reserve.items():
            stock_qty = self.inventory.get(group, 0)
            if reserve_qty > stock_qty:
                raise ValueError(
                    f"Reserve for blood group {group} ({reserve_qty}) "
                    f"cannot exceed inventory ({stock_qty})."
                )
        return self


class HospitalWeightsConfig(StrictModel):
    """Optional per-hospital utility weights; omitted fields inherit system weights."""

    alpha: NonNegativeFloat | None = None
    beta: NonNegativeFloat | None = None
    gamma: NonNegativeFloat | None = None
    eta: NonNegativeFloat | None = None


class HospitalConfig(InventoryReserveConfig):
    """Configuration for a single hospital node."""

    id: NonEmptyId
    name: str = ""
    weights: HospitalWeightsConfig = Field(default_factory=HospitalWeightsConfig)


class WeightsConfig(StrictModel):
    """System-level cost, penalty, and social-cost weights."""

    lambda_s: NonNegativeFloat
    lambda_t: NonNegativeFloat
    lambda_p: NonNegativeFloat
    eta_bar: NonNegativeFloat
    kappa: NonNegativeFloat = 1.0
    theta: UnitIntervalFloat = 0.5


class DemandScenarioConfig(StrictModel):
    """A single demand realization omega with probability P(omega)."""

    id: NonEmptyId
    name: str = ""
    probability: Probability
    demand: dict[NonEmptyId, dict[BloodGroup, NonNegativeInt]] = Field(default_factory=dict)


def _validate_scenario_collection(scenarios: list[DemandScenarioConfig]) -> None:
    """Validate uniqueness of scenario IDs and probability normalization."""
    if not scenarios:
        raise ValueError("At least one demand scenario must be configured.")

    duplicate_ids = _find_duplicates([scenario.id for scenario in scenarios])
    if duplicate_ids:
        raise ValueError(f"Duplicate scenario identifiers are not allowed: {duplicate_ids}.")

    total_probability = sum(scenario.probability for scenario in scenarios)
    if not math.isclose(total_probability, 1.0, rel_tol=0.0, abs_tol=PROBABILITY_SUM_TOLERANCE):
        raise ValueError(f"Scenario probabilities must sum to 1.0 (got {total_probability:.8g}).")


class ScenarioSetConfig(StrictModel):
    """Validated finite set Omega of demand scenarios."""

    scenarios: list[DemandScenarioConfig]

    @model_validator(mode="after")
    def _validate_scenarios(self) -> Self:
        _validate_scenario_collection(self.scenarios)
        return self


class SensitivityGrid2DConfig(StrictModel):
    """Optional two-parameter Cartesian sweep specification for E7."""

    param1: SweepParameter
    values1: list[NonNegativeFloat] = Field(min_length=1)
    param2: SweepParameter
    values2: list[NonNegativeFloat] = Field(min_length=1)

    @model_validator(mode="after")
    def _validate_grid(self) -> Self:
        if self.param1 == self.param2:
            raise ValueError("2D sweep param1 and param2 must be distinct parameters.")
        for pname, vals in ((self.param1, self.values1), (self.param2, self.values2)):
            if pname == "theta" and any(v > 1.0 for v in vals):
                raise ValueError(f"Sweep values for theta must lie in [0, 1]; got {vals}.")
        return self


class SensitivityConfig(StrictModel):
    """Optional E7 one-parameter-at-a-time and 2D sensitivity sweep definitions."""

    reserve_scale: list[NonNegativeFloat] | None = Field(default=None, min_length=1)
    theta: list[UnitIntervalFloat] | None = Field(default=None, min_length=1)
    transport_scale: list[NonNegativeFloat] | None = Field(default=None, min_length=1)
    surge_scale: list[NonNegativeFloat] | None = Field(default=None, min_length=1)
    eta_bar: list[NonNegativeFloat] | None = Field(default=None, min_length=1)
    grid_2d: SensitivityGrid2DConfig | None = None


class ExperimentConfig(StrictModel):
    """Experiment-level execution and strategy-space parameters."""

    name: NonEmptyId
    seed: NonNegativeInt = 20261207
    sharing_levels: list[SharingLevel] = Field(
        default_factory=lambda: list(FROZEN_SHARING_LEVELS),
        min_length=1,
    )
    mechanisms: list[MechanismCode] = Field(
        default_factory=lambda: list(DEFAULT_MECHANISMS),
        min_length=1,
    )
    experiments: list[ExperimentCode] = Field(
        default_factory=lambda: list(DEFAULT_EXPERIMENTS),
        min_length=1,
    )
    oracle_instances: NonNegativeInt = 10
    repeated_game_targets: list[RepeatedGameTarget] = Field(
        default_factory=lambda: list(DEFAULT_REPEATED_GAME_TARGETS),
        min_length=1,
    )
    sweeps: SensitivityConfig | None = None
    monte_carlo_draws: NonNegativeInt = 0
    discount_factor: OpenUnitIntervalFloat | None = None
    fixed_profile: dict[NonEmptyId, SharingLevel] | None = None

    @field_validator("sharing_levels")
    @classmethod
    def _validate_unique_sharing_levels(cls, levels: list[float]) -> list[float]:
        if len(set(levels)) != len(levels):
            raise ValueError("Sharing levels must not contain duplicates.")
        return levels

    @field_validator("mechanisms")
    @classmethod
    def _validate_unique_mechanisms(cls, mechanisms: list[MechanismCode]) -> list[MechanismCode]:
        if len(set(mechanisms)) != len(mechanisms):
            raise ValueError("Mechanisms must not contain duplicates.")
        return mechanisms

    @field_validator("experiments")
    @classmethod
    def _validate_unique_experiments(
        cls, experiments: list[ExperimentCode]
    ) -> list[ExperimentCode]:
        if len(set(experiments)) != len(experiments):
            raise ValueError("Experiments must not contain duplicates.")
        return experiments

    @field_validator("repeated_game_targets")
    @classmethod
    def _validate_unique_rg_targets(
        cls, targets: list[RepeatedGameTarget]
    ) -> list[RepeatedGameTarget]:
        if len(set(targets)) != len(targets):
            raise ValueError("Repeated-game targets must not contain duplicates.")
        return targets


class ProjectConfig(StrictModel):
    """Top-level configuration schema for a VitalLink experiment."""

    experiment: ExperimentConfig
    hospitals: list[HospitalConfig]
    weights: WeightsConfig
    transport_costs: dict[NonEmptyId, dict[NonEmptyId, NonNegativeFloat]] = Field(
        default_factory=dict
    )
    scenarios: list[DemandScenarioConfig]

    @model_validator(mode="after")
    def _validate_project(self) -> Self:
        n_hospitals = len(self.hospitals)
        if not (MIN_HOSPITALS <= n_hospitals <= MAX_HOSPITALS):
            raise ValueError(
                f"Hospital count must be between {MIN_HOSPITALS} and {MAX_HOSPITALS} "
                f"(got {n_hospitals})."
            )

        hospital_ids = [hospital.id for hospital in self.hospitals]
        duplicate_hospitals = _find_duplicates(hospital_ids)
        if duplicate_hospitals:
            raise ValueError(
                f"Duplicate hospital identifiers are not allowed: {duplicate_hospitals}."
            )
        known_hospitals = set(hospital_ids)

        _validate_scenario_collection(self.scenarios)

        for scenario in self.scenarios:
            unknown_demand_hospitals = sorted(set(scenario.demand) - known_hospitals)
            if unknown_demand_hospitals:
                raise ValueError(
                    f"Scenario {scenario.id!r} references unknown hospitals: "
                    f"{unknown_demand_hospitals}."
                )

        for origin, destinations in self.transport_costs.items():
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

        if self.experiment.fixed_profile is not None:
            unknown_profile_hospitals = sorted(set(self.experiment.fixed_profile) - known_hospitals)
            if unknown_profile_hospitals:
                raise ValueError(
                    "Experiment fixed_profile references unknown hospitals: "
                    f"{unknown_profile_hospitals}."
                )

        return self


def load_config_from_yaml(yaml_text: str) -> ProjectConfig:
    """Parse YAML text and validate it against ``ProjectConfig``."""
    raw = yaml.safe_load(yaml_text)
    if not isinstance(raw, dict):
        raise ValueError("Configuration YAML root must be a mapping.")
    return ProjectConfig.model_validate(raw)


def load_config(path: str | Path) -> ProjectConfig:
    """Load and validate a YAML configuration file from disk."""
    config_path = Path(path)
    text = config_path.read_text(encoding="utf-8")
    return load_config_from_yaml(text)
