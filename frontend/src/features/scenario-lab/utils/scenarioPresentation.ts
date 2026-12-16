import type {
  BloodGroupCode,
  ClearMechanismCode,
  ClearRequest,
  ClearResponse,
  DemoPreset,
  HospitalConfig,
  HospitalGroupQty,
  SharingLevel,
  WeightsConfig,
} from "@/api/types";

export const BLOOD_GROUPS: readonly BloodGroupCode[] = [
  "O-",
  "O+",
  "A-",
  "A+",
  "B-",
  "B+",
  "AB-",
  "AB+",
] as const;

export const CLEAR_MECHANISMS: readonly ClearMechanismCode[] = [
  "M0",
  "M1",
  "M2",
  "M3-pool",
] as const;

export const SHARING_LEVELS: readonly SharingLevel[] = [0, 0.5, 1] as const;

export const MAX_LIVE_HOSPITALS = 3;

export interface MechanismMeta {
  code: ClearMechanismCode;
  shortLabel: string;
  name: string;
  summary: string;
  capRule: string;
}

export const MECHANISM_METADATA: Readonly<Record<ClearMechanismCode, MechanismMeta>> = {
  M0: {
    code: "M0",
    shortLabel: "M0 · No Sharing",
    name: "M0 — Local-Only Baseline",
    summary:
      "Hospitals satisfy demand exclusively from their own starting stock and eligible local ABO/Rh substitutions.",
    capRule: "E = 0, V = 0 (all inter-hospital transfers disabled)",
  },
  M1: {
    code: "M1",
    shortLabel: "M1 · Open Access",
    name: "M1 — Open Access Sharing",
    summary:
      "Committed surplus above reserves is exported proportionally to sharing level a_i; eligible inflows are uncapped.",
    capRule: "E = floor(a_i * max(0, residual_stock - reserve)), V = unlimited",
  },
  M2: {
    code: "M2",
    shortLabel: "M2 · Reciprocity",
    name: "M2 — Reciprocal Access Sharing",
    summary:
      "Exports follow reserve-adjusted commitment E, while a hospital's inflows are capped symmetrically by its own commitment a_j.",
    capRule: "E = floor(a_i * surplus), V = floor(a_j * residual_demand)",
  },
  "M3-pool": {
    code: "M3-pool",
    shortLabel: "M3-pool · Cooperative Pool",
    name: "M3-pool — Cooperative Pool Benchmark",
    summary:
      "Evaluates pooled open-access network clearing at the configured sharing commitments (single-scenario /api/clear mode).",
    capRule: "Pooled reserve-adjusted open access (M3-opt multi-scenario in Game Explorer)",
  },
};

export function formatBloodGroupDisplay(group: BloodGroupCode): string {
  return group.replace("-", "\u2212");
}

export function formatSharingLabel(level: number): string {
  if (level === 0) return "0 (Retain)";
  if (level === 0.5) return "0.5 (Half)";
  if (level === 1) return "1 (Full)";
  return String(level);
}

export function formatNumber(value: number, maxFractionDigits = 2): string {
  if (!Number.isFinite(value)) return "—";
  if (Number.isInteger(value)) return value.toLocaleString("en-US");
  return value.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxFractionDigits,
  });
}

export function normalizeSharingLevel(value: number | undefined): SharingLevel {
  if (value === 1) return 1;
  if (value === 0.5) return 0.5;
  return 0;
}

function normalizeGroupMap(raw: Readonly<Record<string, number>> | undefined): Record<string, number> {
  const out: Record<string, number> = {};
  for (const group of BLOOD_GROUPS) {
    out[group] = raw?.[group] ?? 0;
  }
  return out;
}

export function cloneClearRequest(source: ClearRequest): ClearRequest {
  const hospitalIds = source.hospitals.map((h) => h.id);

  const hospitals: HospitalConfig[] = source.hospitals.map((h) => ({
    id: h.id,
    name: h.name,
    inventory: normalizeGroupMap(h.inventory),
    reserve: normalizeGroupMap(h.reserve),
    replenishment: h.replenishment ? { ...h.replenishment } : {},
  }));

  const demand: Record<string, Record<string, number>> = {};
  for (const hId of hospitalIds) {
    demand[hId] = normalizeGroupMap(source.scenario.demand?.[hId]);
  }

  const transportCosts: Record<string, Record<string, number>> = {};
  for (const fromId of hospitalIds) {
    transportCosts[fromId] = {};
    for (const toId of hospitalIds) {
      transportCosts[fromId][toId] =
        fromId === toId ? 0 : (source.transport_costs?.[fromId]?.[toId] ?? 0);
    }
  }

  const profile: Record<string, SharingLevel> = {};
  for (const hId of hospitalIds) {
    profile[hId] = normalizeSharingLevel(source.profile?.[hId]);
  }

  return {
    hospitals,
    weights: {
      lambda_s: source.weights.lambda_s,
      lambda_t: source.weights.lambda_t,
      lambda_p: source.weights.lambda_p,
      eta_bar: source.weights.eta_bar,
      kappa: source.weights.kappa,
      theta: source.weights.theta,
    },
    transport_costs: transportCosts,
    scenario: {
      id: source.scenario.id,
      name: source.scenario.name,
      probability: source.scenario.probability,
      demand,
    },
    mechanism: source.mechanism,
    profile,
  };
}

export function fingerprintClearRequest(req: ClearRequest): string {
  const sortedHospitals = [...req.hospitals]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((h) => ({
      id: h.id,
      name: h.name,
      inventory: BLOOD_GROUPS.map((g) => h.inventory?.[g] ?? 0),
      reserve: BLOOD_GROUPS.map((g) => h.reserve?.[g] ?? 0),
    }));

  const ids = sortedHospitals.map((h) => h.id);
  const canonicalDemand = ids.map((hId) =>
    BLOOD_GROUPS.map((g) => req.scenario.demand?.[hId]?.[g] ?? 0),
  );
  const canonicalCosts = ids.map((fromId) =>
    ids.map((toId) => (fromId === toId ? 0 : (req.transport_costs?.[fromId]?.[toId] ?? 0))),
  );
  const canonicalProfile = ids.map((hId) => req.profile?.[hId] ?? 0);

  return JSON.stringify({
    hospitals: sortedHospitals,
    weights: {
      lambda_s: req.weights.lambda_s,
      lambda_t: req.weights.lambda_t,
      lambda_p: req.weights.lambda_p,
      eta_bar: req.weights.eta_bar,
      kappa: req.weights.kappa,
      theta: req.weights.theta,
    },
    transport_costs: canonicalCosts,
    scenario: {
      id: req.scenario.id,
      name: req.scenario.name,
      probability: req.scenario.probability,
      demand: canonicalDemand,
    },
    mechanism: req.mechanism,
    profile: canonicalProfile,
  });
}

export interface ClearValidationIssue {
  field: string;
  message: string;
}

export function validateClearRequestDraft(req: ClearRequest): ClearValidationIssue[] {
  const issues: ClearValidationIssue[] = [];

  if (req.hospitals.length < 1) {
    issues.push({ field: "hospitals", message: "At least one hospital is required." });
  } else if (req.hospitals.length > MAX_LIVE_HOSPITALS) {
    issues.push({
      field: "hospitals",
      message: `Live Scenario Lab supports at most ${MAX_LIVE_HOSPITALS} hospitals (received ${req.hospitals.length}).`,
    });
  }

  for (const h of req.hospitals) {
    const share = req.profile?.[h.id];
    if (share !== 0 && share !== 0.5 && share !== 1) {
      issues.push({
        field: `profile.${h.id}`,
        message: `${h.name || h.id} sharing commitment must be 0, 0.5, or 1.`,
      });
    }

    for (const g of BLOOD_GROUPS) {
      const inv = h.inventory?.[g] ?? 0;
      const dem = req.scenario.demand?.[h.id]?.[g] ?? 0;
      const res = h.reserve?.[g] ?? 0;
      if (!Number.isInteger(inv) || inv < 0) {
        issues.push({
          field: `inventory.${h.id}.${g}`,
          message: `${h.name || h.id} ${formatBloodGroupDisplay(g)} inventory must be a non-negative integer.`,
        });
      }
      if (!Number.isInteger(dem) || dem < 0) {
        issues.push({
          field: `demand.${h.id}.${g}`,
          message: `${h.name || h.id} ${formatBloodGroupDisplay(g)} demand must be a non-negative integer.`,
        });
      }
      if (!Number.isInteger(res) || res < 0) {
        issues.push({
          field: `reserve.${h.id}.${g}`,
          message: `${h.name || h.id} ${formatBloodGroupDisplay(g)} reserve must be a non-negative integer.`,
        });
      }
    }
  }

  for (const fromH of req.hospitals) {
    for (const toH of req.hospitals) {
      const cost = req.transport_costs?.[fromH.id]?.[toH.id] ?? 0;
      if (!Number.isFinite(cost) || cost < 0) {
        issues.push({
          field: `transport.${fromH.id}.${toH.id}`,
          message: `Transport cost ${fromH.id} -> ${toH.id} must be non-negative.`,
        });
      }
    }
  }

  const weightKeys: readonly (keyof WeightsConfig)[] = [
    "lambda_s",
    "lambda_t",
    "lambda_p",
    "eta_bar",
    "kappa",
    "theta",
  ];
  for (const key of weightKeys) {
    const val = req.weights[key];
    if (!Number.isFinite(val) || val < 0) {
      issues.push({
        field: `weights.${key}`,
        message: `Weight ${key} must be a non-negative finite number.`,
      });
    }
  }

  return issues;
}

export function buildSnapshotLabel(
  req: ClearRequest,
  activePreset: DemoPreset | undefined,
  isCustomEdited: boolean,
): string {
  const baseName = activePreset ? activePreset.name : req.scenario.name || req.scenario.id;
  const profileSummary = req.hospitals.map((h) => `${h.id}=${req.profile[h.id] ?? 0}`).join(", ");
  const editTag = isCustomEdited ? "Custom" : "Preset";
  return `${req.mechanism} · ${baseName} (${editTag}: ${profileSummary})`;
}

export function sumQtyList(
  items: readonly HospitalGroupQty[],
  hospitalId?: string,
  bloodGroup?: BloodGroupCode,
): number {
  let total = 0;
  for (const item of items) {
    if (hospitalId && item.hospital !== hospitalId) continue;
    if (bloodGroup && item.blood_group !== bloodGroup) continue;
    total += item.units;
  }
  return total;
}

export interface HospitalResultSummary {
  hospitalId: string;
  hospitalName: string;
  sharingLevel: SharingLevel;
  totalInventory: number;
  totalDemand: number;
  totalReserve: number;
  localFirstUnits: number;
  localSubUnits: number;
  incomingTransferUnits: number;
  outgoingTransferUnits: number;
  fulfilledUnits: number;
  unmetUnits: number;
  leftoverUnits: number;
  exportCapUnits: number;
  inflowCapUnits: number | null;
  attributionShortageUnits: number;
  attributionTransportCost: number;
  attributionSubstitutionCost: number;
}

export function summarizeHospitalsFromClearResponse(
  request: ClearRequest,
  response: ClearResponse,
): HospitalResultSummary[] {
  const attrByHospital = new Map(
    response.hospital_attributions.map((attr) => [attr.hospital, attr] as const),
  );

  return request.hospitals.map((h) => {
    const totalInventory = BLOOD_GROUPS.reduce((sum, g) => sum + (h.inventory?.[g] ?? 0), 0);
    const totalDemand = BLOOD_GROUPS.reduce(
      (sum, g) => sum + (request.scenario.demand?.[h.id]?.[g] ?? 0),
      0,
    );
    const totalReserve = BLOOD_GROUPS.reduce((sum, g) => sum + (h.reserve?.[g] ?? 0), 0);

    const localFirstUnits = sumQtyList(response.local_first, h.id);
    const localSubUnits = response.local_subs
      .filter((r) => r.hospital === h.id)
      .reduce((sum, r) => sum + r.units, 0);
    const incomingTransferUnits = response.transfers
      .filter((r) => r.to_hospital === h.id)
      .reduce((sum, r) => sum + r.units, 0);
    const outgoingTransferUnits = response.transfers
      .filter((r) => r.from_hospital === h.id)
      .reduce((sum, r) => sum + r.units, 0);
    const unmetUnits = sumQtyList(response.unmet, h.id);
    const leftoverUnits = sumQtyList(response.leftover, h.id);
    const exportCapUnits = sumQtyList(response.export_caps, h.id);

    const inflowCapEntries = response.inflow_caps.filter((c) => c.hospital === h.id);
    const inflowCapUnits =
      response.mechanism === "M2" || response.mechanism === "M0"
        ? inflowCapEntries.reduce((sum, c) => sum + c.units, 0)
        : null;

    const attr = attrByHospital.get(h.id);

    return {
      hospitalId: h.id,
      hospitalName: h.name || h.id,
      sharingLevel: normalizeSharingLevel(response.profile?.[h.id] ?? request.profile[h.id]),
      totalInventory,
      totalDemand,
      totalReserve,
      localFirstUnits,
      localSubUnits,
      incomingTransferUnits,
      outgoingTransferUnits,
      fulfilledUnits: localFirstUnits + localSubUnits + incomingTransferUnits,
      unmetUnits,
      leftoverUnits,
      exportCapUnits,
      inflowCapUnits,
      attributionShortageUnits: attr?.shortage_units ?? unmetUnits,
      attributionTransportCost: attr?.transport_cost ?? 0,
      attributionSubstitutionCost: attr?.substitution_cost ?? 0,
    };
  });
}

export interface GroupAllocationRow {
  bloodGroup: BloodGroupCode;
  inventory: number;
  demand: number;
  reserve: number;
  localFirst: number;
  localSubsIn: number;
  transfersIn: number;
  transfersOut: number;
  unmet: number;
  leftover: number;
  exportCap: number;
  inflowCap: number | null;
}

export function buildHospitalGroupBreakdown(
  request: ClearRequest,
  response: ClearResponse,
  hospitalId: string,
): GroupAllocationRow[] {
  const hospital = request.hospitals.find((h) => h.id === hospitalId);

  return BLOOD_GROUPS.map((group) => {
    const inventory = hospital?.inventory?.[group] ?? 0;
    const demand = request.scenario.demand?.[hospitalId]?.[group] ?? 0;
    const reserve = hospital?.reserve?.[group] ?? 0;
    const localFirst = sumQtyList(response.local_first, hospitalId, group);
    const localSubsIn = response.local_subs
      .filter((r) => r.hospital === hospitalId && r.recipient_group === group)
      .reduce((sum, r) => sum + r.units, 0);
    const transfersIn = response.transfers
      .filter((r) => r.to_hospital === hospitalId && r.recipient_group === group)
      .reduce((sum, r) => sum + r.units, 0);
    const transfersOut = response.transfers
      .filter((r) => r.from_hospital === hospitalId && r.donor_group === group)
      .reduce((sum, r) => sum + r.units, 0);
    const unmet = sumQtyList(response.unmet, hospitalId, group);
    const leftover = sumQtyList(response.leftover, hospitalId, group);
    const exportCap = sumQtyList(response.export_caps, hospitalId, group);
    const inflowCapEntry = response.inflow_caps.find(
      (c) => c.hospital === hospitalId && c.blood_group === group,
    );
    const inflowCap =
      response.mechanism === "M2" || response.mechanism === "M0"
        ? (inflowCapEntry?.units ?? 0)
        : null;

    return {
      bloodGroup: group,
      inventory,
      demand,
      reserve,
      localFirst,
      localSubsIn,
      transfersIn,
      transfersOut,
      unmet,
      leftover,
      exportCap,
      inflowCap,
    };
  });
}

export interface AggregatedHospitalFlow {
  key: string;
  fromHospital: string;
  toHospital: string;
  totalUnits: number;
  records: ClearResponse["transfers"];
}

export function aggregateDirectedTransfers(
  transfers: readonly ClearResponse["transfers"][number][],
): AggregatedHospitalFlow[] {
  const byPair = new Map<string, AggregatedHospitalFlow>();

  for (const record of transfers) {
    const key = `${record.from_hospital}->${record.to_hospital}`;
    const existing = byPair.get(key);
    if (existing) {
      existing.totalUnits += record.units;
      existing.records = [...existing.records, record];
    } else {
      byPair.set(key, {
        key,
        fromHospital: record.from_hospital,
        toHospital: record.to_hospital,
        totalUnits: record.units,
        records: [record],
      });
    }
  }

  return [...byPair.values()].sort((a, b) => a.key.localeCompare(b.key));
}

export interface ClearHospitalDelta {
  hospitalId: string;
  hospitalName: string;
  previousUnmet: number;
  currentUnmet: number;
  unmetDelta: number;
  previousReceived: number;
  currentReceived: number;
  receivedDelta: number;
  previousSent: number;
  currentSent: number;
  sentDelta: number;
}

export interface ClearComparisonSummary {
  previousLabel: string;
  currentLabel: string;
  previousTotalUnmet: number;
  currentTotalUnmet: number;
  totalUnmetDelta: number;
  previousTotalFulfilled: number;
  currentTotalFulfilled: number;
  totalFulfilledDelta: number;
  previousTotalTransferred: number;
  currentTotalTransferred: number;
  totalTransferredDelta: number;
  previousTransportCost: number;
  currentTransportCost: number;
  transportCostDelta: number;
  previousSubstitutionCost: number;
  currentSubstitutionCost: number;
  substitutionCostDelta: number;
  previousObjective: number;
  currentObjective: number;
  objectiveDelta: number;
  hospitalDeltas: ClearHospitalDelta[];
}

function sumResponseFulfilled(response: ClearResponse): number {
  const localFirst = sumQtyList(response.local_first);
  const localSubs = response.local_subs.reduce((sum, r) => sum + r.units, 0);
  const transfers = response.transfers.reduce((sum, r) => sum + r.units, 0);
  return localFirst + localSubs + transfers;
}

function sumResponseTransferred(response: ClearResponse): number {
  return response.transfers.reduce((sum, r) => sum + r.units, 0);
}

export function computeClearComparison(
  previous: { label: string; response: ClearResponse },
  current: { label: string; response: ClearResponse },
  hospitals: readonly HospitalConfig[],
): ClearComparisonSummary {
  const prevRes = previous.response;
  const currRes = current.response;

  const previousTotalFulfilled = sumResponseFulfilled(prevRes);
  const currentTotalFulfilled = sumResponseFulfilled(currRes);
  const previousTotalTransferred = sumResponseTransferred(prevRes);
  const currentTotalTransferred = sumResponseTransferred(currRes);

  const hospitalIds = new Set<string>([
    ...hospitals.map((h) => h.id),
    ...prevRes.hospital_attributions.map((a) => a.hospital),
    ...currRes.hospital_attributions.map((a) => a.hospital),
  ]);
  const hospitalNameById = new Map(hospitals.map((h) => [h.id, h.name || h.id] as const));

  const hospitalDeltas: ClearHospitalDelta[] = [...hospitalIds].map((hospitalId) => {
    const previousUnmet = sumQtyList(prevRes.unmet, hospitalId);
    const currentUnmet = sumQtyList(currRes.unmet, hospitalId);
    const previousReceived = prevRes.transfers
      .filter((t) => t.to_hospital === hospitalId)
      .reduce((sum, t) => sum + t.units, 0);
    const currentReceived = currRes.transfers
      .filter((t) => t.to_hospital === hospitalId)
      .reduce((sum, t) => sum + t.units, 0);
    const previousSent = prevRes.transfers
      .filter((t) => t.from_hospital === hospitalId)
      .reduce((sum, t) => sum + t.units, 0);
    const currentSent = currRes.transfers
      .filter((t) => t.from_hospital === hospitalId)
      .reduce((sum, t) => sum + t.units, 0);

    return {
      hospitalId,
      hospitalName: hospitalNameById.get(hospitalId) ?? hospitalId,
      previousUnmet,
      currentUnmet,
      unmetDelta: currentUnmet - previousUnmet,
      previousReceived,
      currentReceived,
      receivedDelta: currentReceived - previousReceived,
      previousSent,
      currentSent,
      sentDelta: currentSent - previousSent,
    };
  });

  return {
    previousLabel: previous.label,
    currentLabel: current.label,
    previousTotalUnmet: prevRes.total_unmet,
    currentTotalUnmet: currRes.total_unmet,
    totalUnmetDelta: currRes.total_unmet - prevRes.total_unmet,
    previousTotalFulfilled,
    currentTotalFulfilled,
    totalFulfilledDelta: currentTotalFulfilled - previousTotalFulfilled,
    previousTotalTransferred,
    currentTotalTransferred,
    totalTransferredDelta: currentTotalTransferred - previousTotalTransferred,
    previousTransportCost: prevRes.transport_cost,
    currentTransportCost: currRes.transport_cost,
    transportCostDelta: currRes.transport_cost - prevRes.transport_cost,
    previousSubstitutionCost: prevRes.substitution_cost,
    currentSubstitutionCost: currRes.substitution_cost,
    substitutionCostDelta: currRes.substitution_cost - prevRes.substitution_cost,
    previousObjective: prevRes.objective,
    currentObjective: currRes.objective,
    objectiveDelta: currRes.objective - prevRes.objective,
    hospitalDeltas,
  };
}
