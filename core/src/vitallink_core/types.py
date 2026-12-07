"""Core immutable domain types for VitalLink optimization and mechanisms."""

from __future__ import annotations

import math
from collections.abc import Mapping
from dataclasses import dataclass, field
from types import MappingProxyType

from vitallink_core.config import BLOOD_GROUPS, FROZEN_SHARING_LEVELS, BloodGroup

StrategyProfile = Mapping[str, float]


def _validate_non_negative_int(value: object, name: str) -> int:
    """Validate that a quantity is a non-negative integer (rejecting booleans)."""
    if isinstance(value, bool) or not isinstance(value, int):
        raise ValueError(f"{name} must be a non-negative integer; got {value!r}.")
    if value < 0:
        raise ValueError(f"{name} must be a non-negative integer; got {value!r}.")
    return value


def _validate_non_negative_number(value: object, name: str) -> int | float:
    """Validate that a numeric parameter is finite and non-negative (rejecting booleans)."""
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError(f"{name} must be a finite non-negative number; got {value!r}.")
    if not math.isfinite(float(value)) or value < 0:
        raise ValueError(f"{name} must be a finite non-negative number; got {value!r}.")
    return value


def validate_sharing_commitment(value: object, hospital: str | None = None) -> float:
    """Validate that sharing commitment a_i belongs to {0, 0.5, 1}."""
    target = f" for hospital {hospital!r}" if hospital is not None else ""
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError(f"Sharing commitment{target} must be in {{0, 0.5, 1}}; got {value!r}.")
    numeric = float(value)
    if not math.isfinite(numeric) or numeric not in FROZEN_SHARING_LEVELS:
        raise ValueError(f"Sharing commitment{target} must be in {{0, 0.5, 1}}; got {value!r}.")
    return numeric


def validate_strategy_profile(
    hospitals: tuple[str, ...], profile: StrategyProfile
) -> dict[str, float]:
    """Validate that a strategy profile covers every hospital with values in {0, 0.5, 1}."""
    missing = [h for h in hospitals if h not in profile]
    if missing:
        raise ValueError(f"Strategy profile is missing hospitals: {missing}.")
    extra = sorted(set(profile) - set(hospitals))
    if extra:
        raise ValueError(f"Strategy profile contains unknown hospitals: {extra}.")
    return {h: validate_sharing_commitment(profile[h], hospital=h) for h in hospitals}


@dataclass(frozen=True)
class HospitalState:
    """Immutable hospital network state (inventories, reserves, transport costs, replenishment)."""

    hospitals: tuple[str, ...]
    inventory: Mapping[tuple[str, BloodGroup], int]
    reserve: Mapping[tuple[str, BloodGroup], int] = field(default_factory=dict)
    transport_cost: Mapping[tuple[str, str], int | float] = field(default_factory=dict)
    replenishment: Mapping[tuple[str, BloodGroup], int] = field(default_factory=dict)

    def __post_init__(self) -> None:
        if not self.hospitals:
            raise ValueError("HospitalState requires at least one hospital.")
        if len(set(self.hospitals)) != len(self.hospitals):
            raise ValueError("Hospital identifiers in HospitalState must be unique.")
        for hospital in self.hospitals:
            if not isinstance(hospital, str) or not hospital.strip():
                raise ValueError(
                    f"Hospital identifier must be a non-empty string; got {hospital!r}."
                )

        known_hospitals = set(self.hospitals)
        known_groups = set(BLOOD_GROUPS)

        clean_inventory: dict[tuple[str, BloodGroup], int] = {}
        for (h, g), qty in self.inventory.items():
            if h not in known_hospitals:
                raise ValueError(f"Inventory references unknown hospital {h!r}.")
            if g not in known_groups:
                raise ValueError(f"Inventory references invalid blood group {g!r}.")
            clean_inventory[(h, g)] = _validate_non_negative_int(qty, f"inventory[({h!r}, {g!r})]")

        clean_reserve: dict[tuple[str, BloodGroup], int] = {}
        for (h, g), qty in self.reserve.items():
            if h not in known_hospitals:
                raise ValueError(f"Reserve references unknown hospital {h!r}.")
            if g not in known_groups:
                raise ValueError(f"Reserve references invalid blood group {g!r}.")
            clean_reserve[(h, g)] = _validate_non_negative_int(qty, f"reserve[({h!r}, {g!r})]")

        clean_replenishment: dict[tuple[str, BloodGroup], int] = {}
        for (h, g), qty in self.replenishment.items():
            if h not in known_hospitals:
                raise ValueError(f"Replenishment references unknown hospital {h!r}.")
            if g not in known_groups:
                raise ValueError(f"Replenishment references invalid blood group {g!r}.")
            clean_replenishment[(h, g)] = _validate_non_negative_int(
                qty, f"replenishment[({h!r}, {g!r})]"
            )

        clean_transport: dict[tuple[str, str], int | float] = {}
        for (origin, dest), cost in self.transport_cost.items():
            if origin not in known_hospitals or dest not in known_hospitals:
                raise ValueError(
                    f"Transport cost references unknown hospital pair ({origin!r}, {dest!r})."
                )
            valid_cost = _validate_non_negative_number(
                cost, f"transport_cost[({origin!r}, {dest!r})]"
            )
            if origin == dest and valid_cost != 0:
                raise ValueError(
                    f"Self-transport cost for hospital {origin!r} must be 0; got {valid_cost!r}."
                )
            clean_transport[(origin, dest)] = valid_cost

        object.__setattr__(self, "inventory", MappingProxyType(clean_inventory))
        object.__setattr__(self, "reserve", MappingProxyType(clean_reserve))
        object.__setattr__(self, "replenishment", MappingProxyType(clean_replenishment))
        object.__setattr__(self, "transport_cost", MappingProxyType(clean_transport))


@dataclass(frozen=True)
class Scenario:
    """Single realized demand scenario omega with probability P(omega)."""

    demand: Mapping[tuple[str, BloodGroup], int]
    probability: float = 1.0

    def __post_init__(self) -> None:
        prob = self.probability
        if isinstance(prob, bool) or not isinstance(prob, (int, float)):
            raise ValueError(f"Scenario probability must be in [0, 1]; got {prob!r}.")
        if not math.isfinite(float(prob)) or not (0.0 <= float(prob) <= 1.0):
            raise ValueError(f"Scenario probability must be in [0, 1]; got {prob!r}.")

        known_groups = set(BLOOD_GROUPS)
        clean_demand: dict[tuple[str, BloodGroup], int] = {}
        for (h, g), qty in self.demand.items():
            if not isinstance(h, str) or not h.strip():
                raise ValueError(f"Demand references invalid hospital identifier {h!r}.")
            if g not in known_groups:
                raise ValueError(f"Demand references invalid blood group {g!r}.")
            clean_demand[(h, g)] = _validate_non_negative_int(qty, f"demand[({h!r}, {g!r})]")

        object.__setattr__(self, "probability", float(prob))
        object.__setattr__(self, "demand", MappingProxyType(clean_demand))


@dataclass(frozen=True)
class Weights:
    """Objective and cost-attribution weights for clearing and evaluation."""

    lambda_t: int | float
    lambda_p: int | float
    lambda_s: int | float | None = None
    eta_bar: int | float = 0
    kappa: int | float = 1
    theta: float = 0.5

    def __post_init__(self) -> None:
        _validate_non_negative_number(self.lambda_t, "lambda_t")
        _validate_non_negative_number(self.lambda_p, "lambda_p")
        if self.lambda_s is not None:
            _validate_non_negative_number(self.lambda_s, "lambda_s")
        _validate_non_negative_number(self.eta_bar, "eta_bar")
        _validate_non_negative_number(self.kappa, "kappa")
        if isinstance(self.theta, bool) or not isinstance(self.theta, (int, float)):
            raise ValueError(f"theta must be in [0, 1]; got {self.theta!r}.")
        if not math.isfinite(float(self.theta)) or not (0.0 <= float(self.theta) <= 1.0):
            raise ValueError(f"theta must be in [0, 1]; got {self.theta!r}.")
        object.__setattr__(self, "theta", float(self.theta))


@dataclass(frozen=True)
class Allocation:
    """Immutable cleared allocation and cost breakdown for a single scenario."""

    local_first: Mapping[tuple[str, BloodGroup], int]
    local_subs: Mapping[tuple[str, BloodGroup, BloodGroup], int]
    transfers: Mapping[tuple[str, str, BloodGroup, BloodGroup], int]
    unmet: Mapping[tuple[str, BloodGroup], int]
    leftover: Mapping[tuple[str, BloodGroup], int]
    export_caps: Mapping[tuple[str, BloodGroup], int]
    inflow_caps: Mapping[tuple[str, BloodGroup], int]
    transport_cost: int
    substitution_cost: int
    objective: int
    lambda_s_used: int
    cost_scale: int = 1
    weight_scale: int = 1

    def __post_init__(self) -> None:
        object.__setattr__(self, "local_first", MappingProxyType(dict(self.local_first)))
        object.__setattr__(self, "local_subs", MappingProxyType(dict(self.local_subs)))
        object.__setattr__(self, "transfers", MappingProxyType(dict(self.transfers)))
        object.__setattr__(self, "unmet", MappingProxyType(dict(self.unmet)))
        object.__setattr__(self, "leftover", MappingProxyType(dict(self.leftover)))
        object.__setattr__(self, "export_caps", MappingProxyType(dict(self.export_caps)))
        object.__setattr__(self, "inflow_caps", MappingProxyType(dict(self.inflow_caps)))
