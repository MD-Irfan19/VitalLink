"""Grim Trigger discount-factor thresholds and validity checks for repeated sharing (Model 4)."""

from __future__ import annotations

import itertools
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from decimal import Decimal
from types import MappingProxyType
from typing import Literal

from vitallink_core.evaluation.social_cost import SocialCostProfileEvaluation
from vitallink_core.game_theory.equilibrium import PayoffTable, find_pure_nash
from vitallink_core.game_theory.strategies import StrategyTuple, normalize_strategy_level

TargetChoice = Literal["full_sharing", "social_optimum"]
ThresholdStatus = Literal[
    "valid_threshold",
    "cooperation_already_best_response",
    "invalid_threshold",
    "undefined_zero_denominator",
]
PunishmentStatus = Literal[
    "valid_pd",
    "valid_with_non_pd_warnings",
    "invalid_threshold",
    "undefined_zero_denominator",
]
OverallRepeatedGameStatus = Literal[
    "valid_cooperation_threshold",
    "no_valid_punishment_threshold",
    "no_pure_equilibrium",
]

_REDUNDANCY_NOTE = (
    "PROJECT_OVERVIEW.md Model 4 lists both u^T > u^C > u^P > u^sucker and u^C > u^P; "
    "the duplicate condition is redundant and collapsed into coop_beats_punishment (u^C > u^P)."
)


def _to_finite_decimal(value: Decimal | int | float, name: str) -> Decimal:
    if isinstance(value, bool) or not isinstance(value, (Decimal, int, float)):
        raise ValueError(f"{name} must be a finite number; got {value!r}.")
    dec = value if isinstance(value, Decimal) else Decimal(str(value))
    if not dec.is_finite():
        raise ValueError(f"{name} must be finite (not NaN/inf); got {value!r}.")
    return dec


@dataclass(frozen=True)
class GrimTriggerThresholdResult:
    """Result of delta_i* = (u_T - u_C) / (u_T - u_P) with explicit validity status."""

    u_T: Decimal
    u_C: Decimal
    u_P: Decimal
    numerator: Decimal
    denominator: Decimal
    threshold: Decimal | None
    status: ThresholdStatus
    is_defined: bool
    is_valid_threshold: bool
    cooperation_is_best_response: bool
    explanation: str


@dataclass(frozen=True)
class HospitalValidityChecks:
    """Model 4 Prisoner's Dilemma validity checks using documented sucker payoff u_sucker."""

    temptation_beats_coop: bool
    coop_beats_punishment: bool
    punishment_beats_sucker: bool
    mutual_coop_beats_alternating: bool
    denominator_nonzero: bool
    is_prisoners_dilemma: bool
    all_pd_checks_pass: bool
    redundancy_note: str = _REDUNDANCY_NOTE


@dataclass(frozen=True)
class SecurityPayoffResult:
    """Pure-strategy security (maxmin) payoff over the finite stage-game PayoffTable."""

    player: str
    u_security: Decimal
    security_strategy: Decimal
    worst_case_profile: StrategyTuple


@dataclass(frozen=True)
class HospitalRepeatedGameResult:
    """Per-hospital Grim Trigger inputs, validity flags, and threshold for one punishment."""

    hospital: str
    target_action: Decimal
    punishment_action: Decimal
    u_T: Decimal
    u_C: Decimal
    u_P: Decimal
    u_sucker: Decimal
    u_security: Decimal
    best_deviation_strategy: Decimal
    best_deviation_profile: StrategyTuple
    sucker_profile: StrategyTuple
    security_strategy: Decimal
    security_worst_case_profile: StrategyTuple
    validity: HospitalValidityChecks
    threshold_result: GrimTriggerThresholdResult


@dataclass(frozen=True)
class PunishmentProfileReport:
    """Repeated-game threshold evaluation for a single stage-game pure Nash equilibrium."""

    punishment_profile: StrategyTuple
    punishment_payoffs: tuple[Decimal, ...]
    is_strict_equilibrium: bool
    hospital_results: Mapping[str, HospitalRepeatedGameResult]
    system_threshold: Decimal | None
    governing_hospitals: tuple[str, ...]
    is_threshold_valid: bool
    all_pd_checks_pass: bool
    is_unconditionally_valid: bool
    status: PunishmentStatus
    status_reason: str

    def __post_init__(self) -> None:
        object.__setattr__(
            self,
            "hospital_results",
            MappingProxyType(dict(self.hospital_results)),
        )


@dataclass(frozen=True)
class RepeatedGameReport:
    """Complete Model 4 Grim Trigger report across all pure Nash punishment profiles."""

    players: tuple[str, ...]
    target_choice: TargetChoice
    target_profile: StrategyTuple
    punishment_equilibria: tuple[StrategyTuple, ...]
    punishment_reports: tuple[PunishmentProfileReport, ...]
    security_payoffs: Mapping[str, SecurityPayoffResult]
    sucker_payoffs: Mapping[str, Decimal]
    headline_threshold: Decimal | None
    headline_punishment_profile: StrategyTuple | None
    headline_governing_hospitals: tuple[str, ...]
    overall_status: OverallRepeatedGameStatus
    overall_explanation: str

    def __post_init__(self) -> None:
        object.__setattr__(
            self,
            "security_payoffs",
            MappingProxyType(dict(self.security_payoffs)),
        )
        object.__setattr__(
            self,
            "sucker_payoffs",
            MappingProxyType(dict(self.sucker_payoffs)),
        )


def grim_trigger_threshold(
    u_T: Decimal | int | float,
    u_C: Decimal | int | float,
    u_P: Decimal | int | float,
) -> GrimTriggerThresholdResult:
    """Compute Grim Trigger threshold delta* = (u_T - u_C) / (u_T - u_P) in exact Decimal.

    Preserves unclamped ratios and distinguishes undefined zero-denominator cases,
    best-response cooperation (u_T <= u_C -> delta* <= 0), interior PD thresholds, and
    invalid orderings (such as u_C <= u_P or u_P > u_T).
    """
    ut_dec = _to_finite_decimal(u_T, "u_T")
    uc_dec = _to_finite_decimal(u_C, "u_C")
    up_dec = _to_finite_decimal(u_P, "u_P")

    numerator = ut_dec - uc_dec
    denominator = ut_dec - up_dec

    if denominator == Decimal("0"):
        br = ut_dec <= uc_dec
        extra = " Also u_T <= u_C (cooperation is at least as good as deviation)." if br else ""
        return GrimTriggerThresholdResult(
            u_T=ut_dec,
            u_C=uc_dec,
            u_P=up_dec,
            numerator=numerator,
            denominator=denominator,
            threshold=None,
            status="undefined_zero_denominator",
            is_defined=False,
            is_valid_threshold=False,
            cooperation_is_best_response=br,
            explanation=f"Undefined: zero denominator because u_T == u_P ({ut_dec}).{extra}",
        )

    ratio = numerator / denominator

    if denominator < Decimal("0"):
        return GrimTriggerThresholdResult(
            u_T=ut_dec,
            u_C=uc_dec,
            u_P=up_dec,
            numerator=numerator,
            denominator=denominator,
            threshold=ratio,
            status="invalid_threshold",
            is_defined=True,
            is_valid_threshold=False,
            cooperation_is_best_response=ut_dec <= uc_dec,
            explanation=(
                f"Invalid ordering: u_P ({up_dec}) > u_T ({ut_dec}) yields negative denominator "
                f"({denominator}); Grim Trigger incentive inequality does not form a lower bound."
            ),
        )

    if ut_dec <= uc_dec:
        return GrimTriggerThresholdResult(
            u_T=ut_dec,
            u_C=uc_dec,
            u_P=up_dec,
            numerator=numerator,
            denominator=denominator,
            threshold=ratio,
            status="cooperation_already_best_response",
            is_defined=True,
            is_valid_threshold=True,
            cooperation_is_best_response=True,
            explanation=(
                f"Cooperation is already a best response against target opponents "
                f"(u_T={ut_dec} <= u_C={uc_dec}); threshold delta*={ratio} <= 0."
            ),
        )

    if uc_dec <= up_dec:
        return GrimTriggerThresholdResult(
            u_T=ut_dec,
            u_C=uc_dec,
            u_P=up_dec,
            numerator=numerator,
            denominator=denominator,
            threshold=ratio,
            status="invalid_threshold",
            is_defined=True,
            is_valid_threshold=False,
            cooperation_is_best_response=False,
            explanation=(
                f"Invalid payoff ordering: u_C ({uc_dec}) <= u_P ({up_dec}); "
                f"ratio delta*={ratio} >= 1 leaves nothing below cooperation to punish."
            ),
        )

    return GrimTriggerThresholdResult(
        u_T=ut_dec,
        u_C=uc_dec,
        u_P=up_dec,
        numerator=numerator,
        denominator=denominator,
        threshold=ratio,
        status="valid_threshold",
        is_defined=True,
        is_valid_threshold=True,
        cooperation_is_best_response=False,
        explanation=f"Valid interior threshold delta*={ratio} in (0, 1).",
    )


def compute_pure_security_payoff(
    payoff_table: PayoffTable,
    player: str,
) -> SecurityPayoffResult:
    """Compute pure-strategy maxmin security payoff max_{a_i} min_{a_{-i}} EU_i(a_i, a_{-i})."""
    p_idx = payoff_table.player_index(player)
    other_sets = payoff_table.strategy_sets[:p_idx] + payoff_table.strategy_sets[p_idx + 1 :]

    best_security: Decimal | None = None
    best_strategy: Decimal | None = None
    best_worst_profile: StrategyTuple | None = None

    for cand_a in payoff_table.strategy_sets[p_idx]:
        worst_u: Decimal | None = None
        worst_prof: StrategyTuple | None = None
        for opp in itertools.product(*other_sets):
            full_prof = (*opp[:p_idx], cand_a, *opp[p_idx:])
            u_val = payoff_table.payoff_vector(full_prof)[p_idx]
            if worst_u is None or u_val < worst_u:
                worst_u = u_val
                worst_prof = full_prof

        assert worst_u is not None and worst_prof is not None
        if best_security is None or worst_u > best_security:
            best_security = worst_u
            best_strategy = cand_a
            best_worst_profile = worst_prof

    assert best_security is not None and best_strategy is not None
    assert best_worst_profile is not None
    return SecurityPayoffResult(
        player=player,
        u_security=best_security,
        security_strategy=best_strategy,
        worst_case_profile=best_worst_profile,
    )


def compute_sucker_payoff(
    payoff_table: PayoffTable,
    player: str,
) -> tuple[Decimal, StrategyTuple]:
    """Compute sucker payoff u_i^sucker = EU_i(1, (0, ..., 0)_{-i}) (share while others retain)."""
    p_idx = payoff_table.player_index(player)
    zero = Decimal("0")
    one = Decimal("1")
    if one not in payoff_table.strategy_sets[p_idx]:
        raise ValueError(
            f"Cannot evaluate sucker payoff for {player!r}: share strategy 1 "
            f"is missing from {player!r}'s strategy set {payoff_table.strategy_sets[p_idx]}."
        )
    for idx, strat_set in enumerate(payoff_table.strategy_sets):
        if idx != p_idx and zero not in strat_set:
            other = payoff_table.players[idx]
            raise ValueError(
                f"Cannot evaluate sucker payoff for {player!r}: retain strategy 0 "
                f"is missing from {other!r}'s strategy set {strat_set}."
            )

    sucker_profile = tuple(
        one if idx == p_idx else zero for idx in range(len(payoff_table.players))
    )
    return payoff_table.payoff_vector(sucker_profile)[p_idx], sucker_profile


def compute_temptation_payoff(
    payoff_table: PayoffTable,
    player: str,
    target_profile: StrategyTuple,
) -> tuple[Decimal, Decimal, StrategyTuple]:
    """Compute best unilateral deviation u_i^T = max_{a_i in A_i} EU_i(a_i, a_{-i}^C)."""
    p_idx = payoff_table.player_index(player)
    best_u: Decimal | None = None
    best_a: Decimal | None = None
    best_profile: StrategyTuple | None = None

    for cand_a in payoff_table.strategy_sets[p_idx]:
        dev_profile = (*target_profile[:p_idx], cand_a, *target_profile[p_idx + 1 :])
        u_val = payoff_table.payoff_vector(dev_profile)[p_idx]
        if best_u is None or u_val > best_u:
            best_u = u_val
            best_a = cand_a
            best_profile = dev_profile

    assert best_u is not None and best_a is not None and best_profile is not None
    return best_u, best_a, best_profile


def evaluate_validity_checks(
    u_T: Decimal,
    u_C: Decimal,
    u_P: Decimal,
    u_sucker: Decimal,
) -> HospitalValidityChecks:
    """Evaluate Model 4 Prisoner's Dilemma inequalities for a single hospital."""
    t_gt_c = u_T > u_C
    c_gt_p = u_C > u_P
    p_gt_s = u_P > u_sucker
    coop_beats_alt = (Decimal("2") * u_C) > (u_T + u_sucker)
    denom_nz = u_T != u_P
    is_pd = t_gt_c and c_gt_p and p_gt_s
    return HospitalValidityChecks(
        temptation_beats_coop=t_gt_c,
        coop_beats_punishment=c_gt_p,
        punishment_beats_sucker=p_gt_s,
        mutual_coop_beats_alternating=coop_beats_alt,
        denominator_nonzero=denom_nz,
        is_prisoners_dilemma=is_pd,
        all_pd_checks_pass=is_pd and coop_beats_alt,
    )


def _punishment_threshold_or_zero(report: PunishmentProfileReport) -> Decimal:
    return Decimal("0") if report.system_threshold is None else report.system_threshold


def _resolve_target_profile(
    payoff_table: PayoffTable,
    target: TargetChoice,
    social_optimum: SocialCostProfileEvaluation | Sequence[Decimal | int | float] | None,
) -> StrategyTuple:
    if target == "full_sharing":
        prof = tuple(Decimal("1") for _ in payoff_table.players)
        _ = payoff_table.payoff_vector(prof)
        return prof

    if target == "social_optimum":
        if social_optimum is None:
            raise ValueError(
                "social_optimum (M3-opt profile or SocialCostProfileEvaluation) is required "
                "when target='social_optimum'."
            )
        raw_opt = (
            social_optimum.m3_opt_profile
            if isinstance(social_optimum, SocialCostProfileEvaluation)
            else tuple(social_optimum)
        )
        if len(raw_opt) != len(payoff_table.players):
            raise ValueError(
                f"social_optimum length ({len(raw_opt)}) does not match player count "
                f"({len(payoff_table.players)})."
            )
        norm_opt = tuple(normalize_strategy_level(v) for v in raw_opt)
        _ = payoff_table.payoff_vector(norm_opt)
        return norm_opt

    raise ValueError(f"target must be 'full_sharing' or 'social_optimum'; got {target!r}.")


def repeated_game_report(
    payoff_table: PayoffTable,
    target: TargetChoice = "full_sharing",
    social_optimum: SocialCostProfileEvaluation | Sequence[Decimal | int | float] | None = None,
    *,
    tol: Decimal = Decimal("0"),
) -> RepeatedGameReport:
    """Compute Grim Trigger thresholds and Model 4 validity checks for all pure NE punishments."""
    target_profile = _resolve_target_profile(payoff_table, target, social_optimum)
    players = payoff_table.players
    target_payoffs = payoff_table.payoff_vector(target_profile)

    equilibria = find_pure_nash(payoff_table, tol=tol)
    security_map = {p: compute_pure_security_payoff(payoff_table, p) for p in players}
    sucker_pairs = {p: compute_sucker_payoff(payoff_table, p) for p in players}
    sucker_payoff_map = {p: sucker_pairs[p][0] for p in players}
    temptations = {p: compute_temptation_payoff(payoff_table, p, target_profile) for p in players}

    if not equilibria:
        return RepeatedGameReport(
            players=players,
            target_choice=target,
            target_profile=target_profile,
            punishment_equilibria=(),
            punishment_reports=(),
            security_payoffs=security_map,
            sucker_payoffs=sucker_payoff_map,
            headline_threshold=None,
            headline_punishment_profile=None,
            headline_governing_hospitals=(),
            overall_status="no_pure_equilibrium",
            overall_explanation=(
                "Stage game has no pure-strategy Nash equilibrium; no valid punishment profile "
                "is available (minimum-regret fallback is intentionally excluded)."
            ),
        )

    punishment_reports: list[PunishmentProfileReport] = []
    for eq in equilibria:
        hosp_results: dict[str, HospitalRepeatedGameResult] = {}
        invalid_reasons: list[str] = []
        non_pd_reasons: list[str] = []
        has_undefined = False
        has_invalid_threshold = False

        for idx, player in enumerate(players):
            u_c = target_payoffs[idx]
            u_p = eq.payoffs[idx]
            u_t, best_dev_a, best_dev_prof = temptations[player]
            u_s, sucker_prof = sucker_pairs[player]
            sec = security_map[player]

            validity = evaluate_validity_checks(u_t, u_c, u_p, u_s)
            thresh_res = grim_trigger_threshold(u_t, u_c, u_p)

            if not thresh_res.is_defined:
                has_undefined = True
                invalid_reasons.append(f"{player}: {thresh_res.explanation}")
            elif not thresh_res.is_valid_threshold:
                has_invalid_threshold = True
                invalid_reasons.append(f"{player}: {thresh_res.explanation}")

            if not validity.all_pd_checks_pass:
                failed = [
                    name
                    for name, ok in (
                        ("u_T > u_C", validity.temptation_beats_coop),
                        ("u_C > u_P", validity.coop_beats_punishment),
                        ("u_P > u_sucker", validity.punishment_beats_sucker),
                        ("2*u_C > u_T + u_sucker", validity.mutual_coop_beats_alternating),
                    )
                    if not ok
                ]
                non_pd_reasons.append(f"{player} failed {', '.join(failed)}")

            hosp_results[player] = HospitalRepeatedGameResult(
                hospital=player,
                target_action=target_profile[idx],
                punishment_action=eq.profile[idx],
                u_T=u_t,
                u_C=u_c,
                u_P=u_p,
                u_sucker=u_s,
                u_security=sec.u_security,
                best_deviation_strategy=best_dev_a,
                best_deviation_profile=best_dev_prof,
                sucker_profile=sucker_prof,
                security_strategy=sec.security_strategy,
                security_worst_case_profile=sec.worst_case_profile,
                validity=validity,
                threshold_result=thresh_res,
            )

        if has_undefined:
            sys_thresh: Decimal | None = None
            governing: tuple[str, ...] = ()
        else:
            defined_values: dict[str, Decimal] = {}
            for p in players:
                val = hosp_results[p].threshold_result.threshold
                assert val is not None
                defined_values[p] = val
            max_val = max(defined_values.values())
            sys_thresh = max_val
            governing = tuple(p for p in players if defined_values[p] == max_val)

        all_pd = all(hosp_results[p].validity.all_pd_checks_pass for p in players)
        thresh_valid = not has_undefined and not has_invalid_threshold
        uncond_valid = thresh_valid and all_pd

        status: PunishmentStatus
        if has_undefined:
            status = "undefined_zero_denominator"
            reason = "; ".join(invalid_reasons)
        elif has_invalid_threshold:
            status = "invalid_threshold"
            reason = "; ".join(invalid_reasons)
        elif not all_pd:
            status = "valid_with_non_pd_warnings"
            reason = "Defined Grim Trigger threshold, but PD checks failed: " + "; ".join(
                non_pd_reasons
            )
        else:
            status = "valid_pd"
            reason = f"All Model 4 PD checks and thresholds valid; delta*={sys_thresh}."

        punishment_reports.append(
            PunishmentProfileReport(
                punishment_profile=eq.profile,
                punishment_payoffs=eq.payoffs,
                is_strict_equilibrium=eq.strict,
                hospital_results=hosp_results,
                system_threshold=sys_thresh,
                governing_hospitals=governing,
                is_threshold_valid=thresh_valid,
                all_pd_checks_pass=all_pd,
                is_unconditionally_valid=uncond_valid,
                status=status,
                status_reason=reason,
            )
        )

    valid_headline_candidates = [
        rep
        for rep in punishment_reports
        if rep.is_unconditionally_valid and rep.system_threshold is not None
    ]
    if valid_headline_candidates:
        headline_rep = max(
            valid_headline_candidates,
            key=_punishment_threshold_or_zero,
        )
        headline_threshold = headline_rep.system_threshold
        headline_profile = headline_rep.punishment_profile
        headline_governing = headline_rep.governing_hospitals
        overall_status: OverallRepeatedGameStatus = "valid_cooperation_threshold"
        overall_explanation = (
            f"Conservative headline threshold delta*={headline_threshold} governed by "
            f"{headline_governing} under punishment profile {headline_profile}."
        )
    else:
        headline_threshold = None
        headline_profile = None
        headline_governing = ()
        overall_status = "no_valid_punishment_threshold"
        overall_explanation = (
            "No punishment equilibrium satisfies all Model 4 Prisoner's Dilemma validity checks "
            "and defined threshold bounds; Grim Trigger cannot be certified as sustaining "
            "the cooperation target."
        )

    return RepeatedGameReport(
        players=players,
        target_choice=target,
        target_profile=target_profile,
        punishment_equilibria=tuple(eq.profile for eq in equilibria),
        punishment_reports=tuple(punishment_reports),
        security_payoffs=security_map,
        sucker_payoffs=sucker_payoff_map,
        headline_threshold=headline_threshold,
        headline_punishment_profile=headline_profile,
        headline_governing_hospitals=headline_governing,
        overall_status=overall_status,
        overall_explanation=overall_explanation,
    )
