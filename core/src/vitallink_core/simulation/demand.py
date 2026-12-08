"""Seeded Poisson demand sampling and rate scaling (PROJECT_OVERVIEW.md §7, Model 5)."""

from __future__ import annotations

import math
from collections.abc import Mapping
from decimal import ROUND_HALF_UP, Decimal

import numpy as np

from vitallink_core.config import BLOOD_GROUPS, BloodGroup


def _validate_non_negative_finite(value: object, name: str) -> float:
    """Validate that a rate or surge multiplier is finite and non-negative (no bools)."""
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError(f"{name} must be a finite non-negative number; got {value!r}.")
    numeric = float(value)
    if not math.isfinite(numeric) or numeric < 0.0:
        raise ValueError(f"{name} must be a finite non-negative number; got {value!r}.")
    return numeric


def _validate_hospitals(hospitals: tuple[str, ...]) -> set[str]:
    if not hospitals:
        raise ValueError("At least one hospital is required.")
    if len(set(hospitals)) != len(hospitals):
        raise ValueError("Hospital identifiers must be unique.")
    for h in hospitals:
        if not isinstance(h, str) or not h.strip():
            raise ValueError(f"Hospital identifier must be a non-empty string; got {h!r}.")
    return set(hospitals)


def make_rng(rng_or_seed: np.random.Generator | int) -> np.random.Generator:
    """Return a ``numpy.random.Generator`` from an explicit Generator or non-negative int seed."""
    if isinstance(rng_or_seed, np.random.Generator):
        return rng_or_seed
    if isinstance(rng_or_seed, bool) or not isinstance(rng_or_seed, int) or rng_or_seed < 0:
        raise ValueError(f"Seed must be a non-negative integer or Generator; got {rng_or_seed!r}.")
    return np.random.default_rng(rng_or_seed)


def _validate_multipliers(
    hospitals: set[str],
    hospital_multipliers: Mapping[str, int | float] | None,
    group_multipliers: Mapping[BloodGroup, int | float] | None,
) -> tuple[dict[str, float], dict[BloodGroup, float]]:
    known_groups = set(BLOOD_GROUPS)
    h_mults: dict[str, float] = {}
    if hospital_multipliers is not None:
        for h, mult in hospital_multipliers.items():
            if h not in hospitals:
                raise ValueError(f"hospital_multipliers references unknown hospital {h!r}.")
            h_mults[h] = _validate_non_negative_finite(mult, f"hospital_multipliers[{h!r}]")

    g_mults: dict[BloodGroup, float] = {}
    if group_multipliers is not None:
        for g, mult in group_multipliers.items():
            if g not in known_groups:
                raise ValueError(f"group_multipliers references invalid blood group {g!r}.")
            g_mults[g] = _validate_non_negative_finite(mult, f"group_multipliers[{g!r}]")

    return h_mults, g_mults


def sample_poisson_demand(
    hospitals: tuple[str, ...],
    base_rates: Mapping[tuple[str, BloodGroup], int | float],
    *,
    rng: np.random.Generator | int,
    hospital_multipliers: Mapping[str, int | float] | None = None,
    group_multipliers: Mapping[BloodGroup, int | float] | None = None,
) -> dict[tuple[str, BloodGroup], int]:
    """Sample Poisson demand q_{ir} ~ Poisson(mu_{ir} * xi_i * xi_r) deterministically.

    Iterates in canonical ``(hospital, blood_group)`` order so identical seeds and inputs
    always yield identical integer demand dictionaries. Zero effective rates yield 0.
    """
    known_hospitals = _validate_hospitals(hospitals)
    known_groups = set(BLOOD_GROUPS)

    clean_rates: dict[tuple[str, BloodGroup], float] = {}
    for (h, g), rate in base_rates.items():
        if h not in known_hospitals:
            raise ValueError(f"base_rates references unknown hospital {h!r}.")
        if g not in known_groups:
            raise ValueError(f"base_rates references invalid blood group {g!r}.")
        clean_rates[(h, g)] = _validate_non_negative_finite(rate, f"base_rates[({h!r}, {g!r})]")

    h_mults, g_mults = _validate_multipliers(
        known_hospitals, hospital_multipliers, group_multipliers
    )
    generator = make_rng(rng)

    demand: dict[tuple[str, BloodGroup], int] = {}
    for h in hospitals:
        h_mult = h_mults.get(h, 1.0)
        for g in BLOOD_GROUPS:
            key = (h, g)
            rate = clean_rates.get(key, 0.0)
            g_mult = g_mults.get(g, 1.0)
            effective_rate = rate * h_mult * g_mult
            if effective_rate == 0.0:
                demand[key] = 0
            else:
                demand[key] = int(generator.poisson(effective_rate))
    return demand


def scale_deterministic_demand(
    hospitals: tuple[str, ...],
    base_demand: Mapping[tuple[str, BloodGroup], int | float],
    *,
    hospital_multipliers: Mapping[str, int | float] | None = None,
    group_multipliers: Mapping[BloodGroup, int | float] | None = None,
) -> dict[tuple[str, BloodGroup], int]:
    """Deterministically scale baseline demand quantities using Decimal half-up rounding."""
    known_hospitals = _validate_hospitals(hospitals)
    known_groups = set(BLOOD_GROUPS)

    clean_base: dict[tuple[str, BloodGroup], float] = {}
    for (h, g), qty in base_demand.items():
        if h not in known_hospitals:
            raise ValueError(f"base_demand references unknown hospital {h!r}.")
        if g not in known_groups:
            raise ValueError(f"base_demand references invalid blood group {g!r}.")
        clean_base[(h, g)] = _validate_non_negative_finite(qty, f"base_demand[({h!r}, {g!r})]")

    h_mults, g_mults = _validate_multipliers(
        known_hospitals, hospital_multipliers, group_multipliers
    )

    scaled: dict[tuple[str, BloodGroup], int] = {}
    for h in hospitals:
        h_dec = Decimal(str(h_mults.get(h, 1.0)))
        for g in BLOOD_GROUPS:
            key = (h, g)
            g_dec = Decimal(str(g_mults.get(g, 1.0)))
            base_dec = Decimal(str(clean_base.get(key, 0.0)))
            value = (base_dec * h_dec * g_dec).to_integral_value(rounding=ROUND_HALF_UP)
            scaled[key] = int(value)
    return scaled
