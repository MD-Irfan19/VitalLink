import type { PublishedBundle } from "@/api/types";
import {
  asFiniteNumber,
  asNonEmptyString,
  formatNumber,
  orderMechanisms,
} from "@/features/results/utils/resultsPresentation";

export interface PublishedRepeatedHospitalRow {
  mechanism: string;
  targetChoice: string;
  punishmentProfile: string;
  hospital: string;
  uT: number | null;
  uC: number | null;
  uP: number | null;
  uSucker: number | null;
  uSecurity: number | null;
  deltaStar: number | null;
  deltaStarCiLow: number | null;
  deltaStarCiHigh: number | null;
  systemThreshold: number | null;
  valid: boolean;
  pdValidRate: number | null;
  thresholdDefinedRate: number | null;
  occurrenceRate: number | null;
  n: number;
  nTotal: number;
  ciStatus: string;
}

export type RepeatedThresholdValidityKind =
  | "valid_threshold"
  | "no_valid_punishment_threshold"
  | "no_pure_punishment_equilibrium"
  | "unavailable";

export interface RepeatedPunishmentGroupSummary {
  mechanism: string;
  targetChoice: string;
  punishmentProfile: string;
  hospitals: PublishedRepeatedHospitalRow[];
  systemThreshold: number | null;
  allHospitalsValid: boolean;
  thresholdDefined: boolean;
  validityKind: RepeatedThresholdValidityKind;
  validityLabel: string;
  validityReason: string;
}

export const TEACHING_PRISONERS_DILEMMA_EXAMPLE = {
  title: "Illustrative Teaching Payoff Example (Textbook Prisoner's Dilemma)",
  disclaimer:
    "Illustrative pedagogical example only — separate from VitalLink published hospital experiments.",
  uT: 10,
  uC: 8,
  uP: 5,
  uSucker: 3,
  formula: "δ* = (u_T − u_C) / (u_T − u_P) = (10 − 8) / (10 − 5)",
  threshold: 0.4,
} as const;

export function extractRepeatedGameRows(
  published: PublishedBundle,
): PublishedRepeatedHospitalRow[] {
  if (!Array.isArray(published.repeated_game)) return [];
  const rows: PublishedRepeatedHospitalRow[] = [];
  for (const raw of published.repeated_game) {
    if (!raw || typeof raw !== "object") continue;
    const mechanism = asNonEmptyString(raw.mechanism);
    const targetChoice = asNonEmptyString(raw.target_choice);
    const punishmentProfile = asNonEmptyString(raw.punishment_profile);
    const hospital = asNonEmptyString(raw.hospital);
    if (!mechanism || !targetChoice || !punishmentProfile || !hospital) continue;
    rows.push({
      mechanism,
      targetChoice,
      punishmentProfile,
      hospital,
      uT: asFiniteNumber(raw.u_T),
      uC: asFiniteNumber(raw.u_C),
      uP: asFiniteNumber(raw.u_P),
      uSucker: asFiniteNumber(raw.u_sucker),
      uSecurity: asFiniteNumber(raw.u_security),
      deltaStar: asFiniteNumber(raw.delta_star),
      deltaStarCiLow: asFiniteNumber(raw.delta_star_ci_low),
      deltaStarCiHigh: asFiniteNumber(raw.delta_star_ci_high),
      systemThreshold: asFiniteNumber(raw.system_threshold),
      valid: raw.valid === true,
      pdValidRate: asFiniteNumber(raw.pd_valid_rate),
      thresholdDefinedRate: asFiniteNumber(raw.threshold_defined_rate),
      occurrenceRate: asFiniteNumber(raw.occurrence_rate),
      n: asFiniteNumber(raw.n) ?? 0,
      nTotal: asFiniteNumber(raw.n_total) ?? 0,
      ciStatus: asNonEmptyString(raw.ci_status) ?? "unavailable",
    });
  }
  return rows;
}

export function groupRepeatedGamePunishments(
  published: PublishedBundle,
): {
  mechanisms: string[];
  targets: string[];
  groups: RepeatedPunishmentGroupSummary[];
} {
  const rows = extractRepeatedGameRows(published);
  const mechSet = new Set<string>();
  const targetSet = new Set<string>();
  const grouped = new Map<string, PublishedRepeatedHospitalRow[]>();

  for (const row of rows) {
    mechSet.add(row.mechanism);
    targetSet.add(row.targetChoice);
    const key = `${row.mechanism}||${row.targetChoice}||${row.punishmentProfile}`;
    const list = grouped.get(key) ?? [];
    list.push(row);
    grouped.set(key, list);
  }

  const groups: RepeatedPunishmentGroupSummary[] = [];
  for (const [, hospitals] of grouped.entries()) {
    const first = hospitals[0]!;
    const allValid = hospitals.every((h) => h.valid);
    const systemThresholds = hospitals
      .map((h) => h.systemThreshold)
      .filter((v): v is number => v !== null);
    const sharedSysThreshold =
      systemThresholds.length === hospitals.length && systemThresholds.length > 0
        ? systemThresholds[0]!
        : null;
    const thresholdDefined = sharedSysThreshold !== null;

    const failedPdHospitals = hospitals
      .filter((h) => !h.valid && (h.pdValidRate ?? 0) < 1)
      .map((h) => h.hospital);
    const undefinedDeltaHospitals = hospitals
      .filter((h) => h.deltaStar === null || (h.thresholdDefinedRate ?? 0) < 1)
      .map((h) => h.hospital);

    let validityKind: RepeatedThresholdValidityKind;
    let validityLabel: string;
    let validityReason: string;

    if (allValid && sharedSysThreshold !== null) {
      validityKind = "valid_threshold";
      validityLabel = "Valid threshold";
      validityReason = `Published bundle certifies all Model 4 Prisoner's Dilemma checks and threshold bounds (system δ* = ${formatNumber(sharedSysThreshold, 4)}).`;
    } else if (sharedSysThreshold === null && undefinedDeltaHospitals.length > 0) {
      validityKind = "no_valid_punishment_threshold";
      validityLabel = "No valid punishment threshold";
      validityReason = `Undefined threshold or Model 4 check failure for ${undefinedDeltaHospitals.join(", ")} (threshold_defined_rate < 1 or u_T == u_P); ${failedPdHospitals.length > 0 ? `PD validity checks failed on ${failedPdHospitals.join(", ")}.` : "punishment equilibrium cannot deter unilateral deviation."}`;
    } else {
      validityKind = "no_valid_punishment_threshold";
      validityLabel = "No valid punishment threshold";
      validityReason =
        failedPdHospitals.length > 0
          ? `Model 4 Prisoner's Dilemma validity checks did not hold for ${failedPdHospitals.join(", ")} (pd_valid_rate < 1).`
          : "Published repeated-game artifact reports valid=false for this punishment profile.";
    }

    groups.push({
      mechanism: first.mechanism,
      targetChoice: first.targetChoice,
      punishmentProfile: first.punishmentProfile,
      hospitals,
      systemThreshold: sharedSysThreshold,
      allHospitalsValid: allValid,
      thresholdDefined,
      validityKind,
      validityLabel,
      validityReason,
    });
  }

  return {
    mechanisms: orderMechanisms([...mechSet]),
    targets: [...targetSet].sort(),
    groups,
  };
}

/**
 * Presentation-only inclusive inequality comparison against an already backend-computed threshold.
 */
export function evaluateDiscountSustainability(
  delta: number,
  threshold: number | null,
  isValidThreshold: boolean,
): "sustainable" | "unsustainable" | "inapplicable" {
  if (!isValidThreshold || threshold === null || !Number.isFinite(threshold)) {
    return "inapplicable";
  }
  return delta >= threshold ? "sustainable" : "unsustainable";
}
