"""Payoff tables, pure-strategy Nash equilibria, regret fallback, and dominance checks."""

from __future__ import annotations

import itertools
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from decimal import Decimal
from types import MappingProxyType

from vitallink_core.game_theory.future_exposure import FutureExposureCache
from vitallink_core.game_theory.strategies import (
    STRATEGY_LEVELS,
    StrategyTuple,
    enumerate_profiles,
    normalize_strategy_level,
    normalize_strategy_subset,
    profile_to_dict,
)
from vitallink_core.game_theory.utility import HospitalWeights, expected_utility
from vitallink_core.mechanisms.access_rules import AccessRule
from vitallink_core.optimization.allocator import clear
from vitallink_core.simulation.scenarios import ScenarioSet
from vitallink_core.types import Allocation, HospitalState, Weights


def _to_finite_decimal(value: Decimal | int | float, name: str) -> Decimal:
    if isinstance(value, bool) or not isinstance(value, (Decimal, int, float)):
        raise ValueError(f"{name} must be a finite number; got {value!r}.")
    dec = value if isinstance(value, Decimal) else Decimal(str(value))
    if not dec.is_finite():
        raise ValueError(f"{name} must be finite (not NaN/inf); got {value!r}.")
    return dec


@dataclass(frozen=True)
class PayoffTable:
    """Immutable strategic-form payoff table mapping every profile to expected utilities."""

    players: tuple[str, ...]
    strategy_sets: tuple[tuple[Decimal, ...], ...]
    payoffs: Mapping[StrategyTuple, tuple[Decimal, ...]]

    def __post_init__(self) -> None:
        if not self.players:
            raise ValueError("PayoffTable requires at least one player.")
        if len(set(self.players)) != len(self.players):
            raise ValueError("Player identifiers in PayoffTable must be unique.")
        for player in self.players:
            if not isinstance(player, str) or not player.strip():
                raise ValueError(f"Player identifier must be a non-empty string; got {player!r}.")

        if len(self.strategy_sets) != len(self.players):
            raise ValueError(
                f"strategy_sets count ({len(self.strategy_sets)}) must match "
                f"player count ({len(self.players)})."
            )
        clean_sets = tuple(normalize_strategy_subset(s) for s in self.strategy_sets)
        object.__setattr__(self, "strategy_sets", clean_sets)

        expected_profiles = tuple(itertools.product(*clean_sets))
        expected_set = set(expected_profiles)

        clean_payoffs: dict[StrategyTuple, tuple[Decimal, ...]] = {}
        for raw_profile, raw_vec in self.payoffs.items():
            if len(raw_profile) != len(self.players):
                raise ValueError(
                    f"Profile {raw_profile!r} length does not match player count "
                    f"({len(self.players)})."
                )
            norm_profile = tuple(normalize_strategy_level(v) for v in raw_profile)
            if norm_profile in clean_payoffs:
                raise ValueError(f"Duplicate profile {norm_profile!r} in PayoffTable.")
            if norm_profile not in expected_set:
                raise ValueError(f"Profile {norm_profile!r} is outside declared strategy_sets.")
            if len(raw_vec) != len(self.players):
                raise ValueError(
                    f"Payoff vector for {norm_profile!r} has length {len(raw_vec)}; "
                    f"expected {len(self.players)}."
                )
            clean_vec = tuple(
                _to_finite_decimal(val, f"payoff[{norm_profile!r}][{idx}]")
                for idx, val in enumerate(raw_vec)
            )
            clean_payoffs[norm_profile] = clean_vec

        missing = [prof for prof in expected_profiles if prof not in clean_payoffs]
        if missing:
            raise ValueError(f"PayoffTable is missing {len(missing)} expected profiles: {missing}.")

        ordered_payoffs = {prof: clean_payoffs[prof] for prof in expected_profiles}
        object.__setattr__(self, "payoffs", MappingProxyType(ordered_payoffs))

    @classmethod
    def from_mapping(
        cls,
        players: tuple[str, ...],
        raw_payoffs: Mapping[tuple[Decimal | int | float, ...], Sequence[Decimal | int | float]],
        *,
        strategy_sets: tuple[Sequence[Decimal | int | float], ...] | None = None,
    ) -> PayoffTable:
        """Construct a validated PayoffTable from numeric keys and payoff vectors."""
        resolved_sets: tuple[tuple[Decimal, ...], ...] = (
            tuple(STRATEGY_LEVELS for _ in players)
            if strategy_sets is None
            else tuple(normalize_strategy_subset(s) for s in strategy_sets)
        )
        normalized_map: dict[StrategyTuple, tuple[Decimal, ...]] = {}
        for raw_prof, raw_vec in raw_payoffs.items():
            norm_prof = tuple(normalize_strategy_level(v) for v in raw_prof)
            if norm_prof in normalized_map:
                raise ValueError(f"Duplicate profile {norm_prof!r} in PayoffTable.")
            normalized_map[norm_prof] = tuple(
                _to_finite_decimal(v, f"payoff[{norm_prof!r}]") for v in raw_vec
            )
        return cls(players=players, strategy_sets=resolved_sets, payoffs=normalized_map)

    def profiles(self) -> tuple[StrategyTuple, ...]:
        """Return all strategy profiles in canonical enumeration order."""
        return tuple(self.payoffs.keys())

    def payoff_vector(self, profile: Sequence[Decimal | int | float]) -> tuple[Decimal, ...]:
        """Return the ordered payoff tuple for ``profile``."""
        key = tuple(normalize_strategy_level(v) for v in profile)
        if key not in self.payoffs:
            raise KeyError(f"Profile {key!r} not found in PayoffTable.")
        return self.payoffs[key]

    def player_index(self, player: str) -> int:
        """Return the positional index of ``player``."""
        try:
            return self.players.index(player)
        except ValueError as exc:
            raise ValueError(f"Unknown player {player!r}; expected one of {self.players}.") from exc

    def payoff(self, profile: Sequence[Decimal | int | float], player: str) -> Decimal:
        """Return ``player``'s expected utility at ``profile``."""
        return self.payoff_vector(profile)[self.player_index(player)]

    def player_strategies(self, player: str) -> tuple[Decimal, ...]:
        """Return the available strategy levels for ``player``."""
        return self.strategy_sets[self.player_index(player)]


@dataclass(frozen=True)
class GameEvaluation:
    """Complete strategic evaluation: PayoffTable plus cleared Allocation objects per profile."""

    payoff_table: PayoffTable
    allocations: Mapping[StrategyTuple, Mapping[str, Allocation]]

    def __post_init__(self) -> None:
        frozen_allocs = {
            prof: MappingProxyType(dict(scen_map)) for prof, scen_map in self.allocations.items()
        }
        object.__setattr__(self, "allocations", MappingProxyType(frozen_allocs))


@dataclass(frozen=True)
class Equilibrium:
    """A pure-strategy Nash equilibrium with strict/weak classification and deviation deltas."""

    profile: StrategyTuple
    payoffs: tuple[Decimal, ...]
    strict: bool
    deviations: Mapping[str, Mapping[Decimal, Decimal]]

    def __post_init__(self) -> None:
        frozen_devs = {p: MappingProxyType(dict(m)) for p, m in self.deviations.items()}
        object.__setattr__(self, "deviations", MappingProxyType(frozen_devs))


@dataclass(frozen=True)
class UnilateralDeviationOption:
    """One unilateral alternative strategy for a player from a given base profile."""

    strategy: Decimal
    alternative_payoff: Decimal
    delta: Decimal
    is_profitable: bool
    is_payoff_equivalent: bool


@dataclass(frozen=True)
class PlayerBestResponse:
    """Authoritative best-response and unilateral deviation record for one player."""

    player: str
    strategy: Decimal
    payoff: Decimal
    is_best_response: bool
    is_strict_best_response: bool
    has_profitable_deviation: bool
    has_payoff_equivalent_alternative: bool
    regret: Decimal
    alternatives: tuple[UnilateralDeviationOption, ...]


@dataclass(frozen=True)
class RegretResult:
    """Minimum-maximum-regret epsilon-equilibrium fallback result."""

    profile: StrategyTuple
    max_regret: Decimal
    player_regrets: tuple[Decimal, ...]
    is_pure_nash: bool = False
    is_epsilon_fallback: bool = True


@dataclass(frozen=True)
class EquilibriumAnalysis:
    """Combined pure-NE list plus epsilon-regret fallback iff no pure NE exists."""

    equilibria: tuple[Equilibrium, ...]
    epsilon_fallback: RegretResult | None


@dataclass(frozen=True)
class DominanceCheck:
    """Result of testing whether ``candidate`` weakly dominates all alternatives for ``player``."""

    player: str
    candidate: Decimal
    weakly_dominant: bool
    weakly_best_everywhere: bool
    strict_advantage_over_each_alt: Mapping[Decimal, bool]
    counterexamples: Mapping[Decimal, tuple[StrategyTuple, Decimal]]


def evaluate_strategic_game(
    state: HospitalState,
    scenario_set: ScenarioSet,
    rule: AccessRule,
    weights: Weights,
    *,
    levels: Sequence[Decimal | int | float] = STRATEGY_LEVELS,
    future_scenarios: ScenarioSet | None = None,
    hospital_weights: Mapping[str, HospitalWeights] | None = None,
    exposure_cache: FutureExposureCache | None = None,
    use_cache: bool = True,
    cost_scale: int = 1,
    weight_scale: int = 1,
) -> GameEvaluation:
    """Enumerate all profiles and evaluate Phase 2 clearing + Phase 3 expected utilities."""
    hospitals = state.hospitals
    active_levels = normalize_strategy_subset(levels)
    profiles = enumerate_profiles(len(hospitals), levels=active_levels)

    allocations_by_profile: dict[StrategyTuple, dict[str, Allocation]] = {}
    payoffs_by_profile: dict[StrategyTuple, tuple[Decimal, ...]] = {}

    for profile in profiles:
        profile_dict = profile_to_dict(hospitals, profile)
        allocs_by_scenario = {
            ns.id: clear(
                state=state,
                scenario=ns.scenario,
                a=profile_dict,
                rule=rule,
                weights=weights,
                cost_scale=cost_scale,
                weight_scale=weight_scale,
            )
            for ns in scenario_set.scenarios
        }
        eu_map = expected_utility(
            state=state,
            scenario_set=scenario_set,
            allocations_by_scenario=allocs_by_scenario,
            weights=weights,
            future_scenarios=future_scenarios,
            hospital_weights=hospital_weights,
            exposure_cache=exposure_cache,
            use_cache=use_cache,
        )
        allocations_by_profile[profile] = allocs_by_scenario
        payoffs_by_profile[profile] = tuple(Decimal(str(eu_map[h])) for h in hospitals)

    table = PayoffTable(
        players=hospitals,
        strategy_sets=tuple(active_levels for _ in hospitals),
        payoffs=payoffs_by_profile,
    )
    return GameEvaluation(payoff_table=table, allocations=allocations_by_profile)


def build_payoff_table(
    state: HospitalState,
    scenario_set: ScenarioSet,
    rule: AccessRule,
    weights: Weights,
    *,
    levels: Sequence[Decimal | int | float] = STRATEGY_LEVELS,
    future_scenarios: ScenarioSet | None = None,
    hospital_weights: Mapping[str, HospitalWeights] | None = None,
    exposure_cache: FutureExposureCache | None = None,
    use_cache: bool = True,
    cost_scale: int = 1,
    weight_scale: int = 1,
) -> PayoffTable:
    """Build the complete strategic-form PayoffTable using Phase 2 and Phase 3 models."""
    return evaluate_strategic_game(
        state=state,
        scenario_set=scenario_set,
        rule=rule,
        weights=weights,
        levels=levels,
        future_scenarios=future_scenarios,
        hospital_weights=hospital_weights,
        exposure_cache=exposure_cache,
        use_cache=use_cache,
        cost_scale=cost_scale,
        weight_scale=weight_scale,
    ).payoff_table


def _validate_tol(tol: Decimal | int | float) -> Decimal:
    tol_dec = _to_finite_decimal(tol, "tol")
    if tol_dec < Decimal("0"):
        raise ValueError(f"tol must be non-negative; got {tol!r}.")
    return tol_dec


def _evaluate_player_deviations(
    payoff_table: PayoffTable,
    profile: StrategyTuple,
    base_payoffs: tuple[Decimal, ...],
    player_idx: int,
    tol_dec: Decimal,
    *,
    stop_on_profitable: bool = False,
) -> tuple[PlayerBestResponse, bool]:
    """Evaluate unilateral deviations for one player at ``profile``.

    Returns ``(player_best_response, completed_full_scan)``. When
    ``stop_on_profitable`` is True and a deviation exceeds ``tol_dec``, scanning
    terminates early and ``completed_full_scan`` is False.
    """
    player = payoff_table.players[player_idx]
    current_strategy = profile[player_idx]
    u_base = base_payoffs[player_idx]
    alternatives: list[UnilateralDeviationOption] = []
    has_profitable = False
    has_equivalent = False
    max_gain = Decimal("0")

    for alt in payoff_table.strategy_sets[player_idx]:
        if alt == current_strategy:
            continue
        dev_profile = (*profile[:player_idx], alt, *profile[player_idx + 1 :])
        u_dev = payoff_table.payoff_vector(dev_profile)[player_idx]
        delta = u_dev - u_base
        is_profitable = delta > tol_dec
        is_payoff_equivalent = abs(delta) <= tol_dec

        if delta > max_gain:
            max_gain = delta
        if is_profitable:
            has_profitable = True
        if is_payoff_equivalent:
            has_equivalent = True

        alternatives.append(
            UnilateralDeviationOption(
                strategy=alt,
                alternative_payoff=u_dev,
                delta=delta,
                is_profitable=is_profitable,
                is_payoff_equivalent=is_payoff_equivalent,
            )
        )
        if stop_on_profitable and is_profitable:
            return (
                PlayerBestResponse(
                    player=player,
                    strategy=current_strategy,
                    payoff=u_base,
                    is_best_response=False,
                    is_strict_best_response=False,
                    has_profitable_deviation=True,
                    has_payoff_equivalent_alternative=has_equivalent,
                    regret=max_gain,
                    alternatives=tuple(alternatives),
                ),
                False,
            )

    is_best_response = not has_profitable
    is_strict_best_response = is_best_response and not has_equivalent
    return (
        PlayerBestResponse(
            player=player,
            strategy=current_strategy,
            payoff=u_base,
            is_best_response=is_best_response,
            is_strict_best_response=is_strict_best_response,
            has_profitable_deviation=has_profitable,
            has_payoff_equivalent_alternative=has_equivalent,
            regret=max_gain,
            alternatives=tuple(alternatives),
        ),
        True,
    )


def evaluate_profile_best_responses(
    payoff_table: PayoffTable,
    *,
    tol: Decimal = Decimal("0"),
) -> dict[StrategyTuple, tuple[PlayerBestResponse, ...]]:
    """Evaluate unilateral best-response status and deviations for every profile and player."""
    tol_dec = _validate_tol(tol)
    results: dict[StrategyTuple, tuple[PlayerBestResponse, ...]] = {}
    player_count = len(payoff_table.players)

    for profile in payoff_table.profiles():
        base_payoffs = payoff_table.payoff_vector(profile)
        player_records = tuple(
            _evaluate_player_deviations(
                payoff_table,
                profile,
                base_payoffs,
                idx,
                tol_dec,
                stop_on_profitable=False,
            )[0]
            for idx in range(player_count)
        )
        results[profile] = player_records

    return results


def find_pure_nash(
    payoff_table: PayoffTable,
    *,
    tol: Decimal = Decimal("0"),
) -> tuple[Equilibrium, ...]:
    """Find all pure-strategy Nash equilibria and classify each as strict or weak."""
    tol_dec = _validate_tol(tol)

    equilibria: list[Equilibrium] = []
    players = payoff_table.players

    for profile in payoff_table.profiles():
        base_payoffs = payoff_table.payoff_vector(profile)
        is_equilibrium = True
        is_strict = True
        deviations: dict[str, dict[Decimal, Decimal]] = {}

        for idx, player in enumerate(players):
            player_br, completed = _evaluate_player_deviations(
                payoff_table,
                profile,
                base_payoffs,
                idx,
                tol_dec,
                stop_on_profitable=True,
            )
            if not completed or not player_br.is_best_response:
                is_equilibrium = False
                break
            if not player_br.is_strict_best_response:
                is_strict = False
            deviations[player] = {opt.strategy: opt.delta for opt in player_br.alternatives}

        if is_equilibrium:
            equilibria.append(
                Equilibrium(
                    profile=profile,
                    payoffs=base_payoffs,
                    strict=is_strict,
                    deviations=deviations,
                )
            )

    return tuple(equilibria)


def min_regret_profile(payoff_table: PayoffTable) -> RegretResult:
    """Compute the minimum-maximum-regret epsilon-equilibrium fallback profile."""
    players = payoff_table.players
    best_profile: StrategyTuple | None = None
    best_max_regret: Decimal | None = None
    best_player_regrets: tuple[Decimal, ...] = ()

    for profile in payoff_table.profiles():
        base_payoffs = payoff_table.payoff_vector(profile)
        regrets: list[Decimal] = []
        for idx in range(len(players)):
            u_base = base_payoffs[idx]
            max_gain = Decimal("0")
            for alt in payoff_table.strategy_sets[idx]:
                if alt == profile[idx]:
                    continue
                dev_profile = (*profile[:idx], alt, *profile[idx + 1 :])
                gain = payoff_table.payoff_vector(dev_profile)[idx] - u_base
                if gain > max_gain:
                    max_gain = gain
            regrets.append(max_gain)

        profile_max_regret = max(regrets)
        if best_max_regret is None or profile_max_regret < best_max_regret:
            best_profile = profile
            best_max_regret = profile_max_regret
            best_player_regrets = tuple(regrets)

    assert best_profile is not None and best_max_regret is not None
    return RegretResult(
        profile=best_profile,
        max_regret=best_max_regret,
        player_regrets=best_player_regrets,
        is_pure_nash=False,
        is_epsilon_fallback=True,
    )


def analyze_equilibria(
    payoff_table: PayoffTable,
    *,
    tol: Decimal = Decimal("0"),
) -> EquilibriumAnalysis:
    """Return all pure Nash equilibria, activating regret fallback only when none exist."""
    equilibria = find_pure_nash(payoff_table, tol=tol)
    fallback = None if equilibria else min_regret_profile(payoff_table)
    return EquilibriumAnalysis(equilibria=equilibria, epsilon_fallback=fallback)


def check_weak_dominance(
    payoff_table: PayoffTable,
    player: str,
    candidate: Decimal | int | float,
    *,
    tol: Decimal = Decimal("0"),
) -> DominanceCheck:
    """Check whether ``candidate`` weakly dominates all alternatives for ``player``."""
    tol_dec = _to_finite_decimal(tol, "tol")
    if tol_dec < Decimal("0"):
        raise ValueError(f"tol must be non-negative; got {tol!r}.")

    p_idx = payoff_table.player_index(player)
    cand_dec = normalize_strategy_level(candidate)
    player_strats = payoff_table.strategy_sets[p_idx]
    if cand_dec not in player_strats:
        raise ValueError(
            f"Strategy {cand_dec} is not in {player!r}'s strategy set {player_strats}."
        )

    other_sets = payoff_table.strategy_sets[:p_idx] + payoff_table.strategy_sets[p_idx + 1 :]
    alternatives = [alt for alt in player_strats if alt != cand_dec]

    weakly_best_everywhere = True
    strict_advantage: dict[Decimal, bool] = {alt: False for alt in alternatives}
    counterexamples: dict[Decimal, tuple[StrategyTuple, Decimal]] = {}

    for opp_profile in itertools.product(*other_sets):
        cand_profile = (*opp_profile[:p_idx], cand_dec, *opp_profile[p_idx:])
        u_cand = payoff_table.payoff_vector(cand_profile)[p_idx]

        for alt in alternatives:
            alt_profile = (*opp_profile[:p_idx], alt, *opp_profile[p_idx:])
            u_alt = payoff_table.payoff_vector(alt_profile)[p_idx]
            diff = u_cand - u_alt
            if diff < -tol_dec:
                weakly_best_everywhere = False
                if alt not in counterexamples:
                    counterexamples[alt] = (alt_profile, u_alt - u_cand)
            elif diff > tol_dec:
                strict_advantage[alt] = True

    weakly_dominant = (
        bool(alternatives) and weakly_best_everywhere and all(strict_advantage.values())
    )
    return DominanceCheck(
        player=player,
        candidate=cand_dec,
        weakly_dominant=weakly_dominant,
        weakly_best_everywhere=weakly_best_everywhere,
        strict_advantage_over_each_alt=strict_advantage,
        counterexamples=counterexamples,
    )
