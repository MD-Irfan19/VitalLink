import type {
  AntigenCode,
  BloodGroupCode,
  CompatDerivationRecord,
  CompatResponse,
  CompatTheoremRecord,
} from "@/api/types";

/** Canonical eight-group PRBC ordering matching backend vitallink_core. */
export const CANONICAL_BLOOD_GROUPS: readonly BloodGroupCode[] = [
  "O-",
  "O+",
  "A-",
  "A+",
  "B-",
  "B+",
  "AB-",
  "AB+",
];

/** Display-only formatter replacing ASCII hyphen with proper minus sign (`O−`). */
export function formatBloodGroupLabel(group: string): string {
  return group.replace(/-/g, "−");
}

export function formatAntigenSet(antigens: readonly AntigenCode[]): string {
  if (antigens.length === 0) {
    return "∅";
  }
  return `{${antigens.join(", ")}}`;
}

export function pairKey(donor: BloodGroupCode, recipient: BloodGroupCode): string {
  return `${donor}::${recipient}`;
}

export function buildDerivationIndex(
  data: CompatResponse,
): Map<string, CompatDerivationRecord> {
  const index = new Map<string, CompatDerivationRecord>();
  for (const record of data.derivations) {
    index.set(pairKey(record.donor, record.recipient), record);
  }
  return index;
}

export interface LatticeNodeSpec {
  group: BloodGroupCode;
  label: string;
  antigens: readonly AntigenCode[];
  antigenLabel: string;
  level: number;
  x: number;
  y: number;
}

export interface LatticeEdgeSpec {
  id: string;
  source: BloodGroupCode;
  target: BloodGroupCode;
  addedAntigen: AntigenCode | null;
}

export interface HasseLatticeModel {
  nodes: readonly LatticeNodeSpec[];
  edges: readonly LatticeEdgeSpec[];
  coversOutByGroup: ReadonlyMap<BloodGroupCode, readonly BloodGroupCode[]>;
  coversInByGroup: ReadonlyMap<BloodGroupCode, readonly BloodGroupCode[]>;
}

const LAYER_Y: Record<number, number> = {
  3: 18,
  2: 122,
  1: 226,
  0: 330,
};

// Deterministic horizontal coordinates organizing the 3-element Boolean lattice
// cleanly into four layers (bottom empty set -> singletons -> pairs -> top universal set).
const GROUP_X: Record<BloodGroupCode, number> = {
  "O-": 250,
  "A-": 70,
  "O+": 250,
  "B-": 430,
  "A+": 70,
  "AB-": 250,
  "B+": 430,
  "AB+": 250,
};

/**
 * Derive presentation-only Hasse lattice coordinates and cover edges directly from
 * backend-computed antigen sets and kappa=1 substitution penalties (`penalty_kappa_1 === 1`).
 */
export function buildHasseLatticeModel(data: CompatResponse): HasseLatticeModel {
  const nodes: LatticeNodeSpec[] = CANONICAL_BLOOD_GROUPS.map((group) => {
    const groupAntigens = data.antigens[group] ?? [];
    const level = groupAntigens.length;
    return {
      group,
      label: formatBloodGroupLabel(group),
      antigens: groupAntigens,
      antigenLabel: formatAntigenSet(groupAntigens),
      level,
      x: GROUP_X[group],
      y: LAYER_Y[level] ?? 18,
    };
  });

  // Cover edges are strictly backend-compatible pairs differing by exactly 1 antigen.
  const edges: LatticeEdgeSpec[] = [];
  const coversOut = new Map<BloodGroupCode, BloodGroupCode[]>();
  const coversIn = new Map<BloodGroupCode, BloodGroupCode[]>();

  for (const g of CANONICAL_BLOOD_GROUPS) {
    coversOut.set(g, []);
    coversIn.set(g, []);
  }

  for (const d of data.derivations) {
    if (d.compatible && d.penalty_kappa_1 === 1) {
      const donorSet = new Set(d.donor_antigens);
      const added = d.recipient_antigens.find((ant) => !donorSet.has(ant)) ?? null;
      edges.push({
        id: `${d.donor}->${d.recipient}`,
        source: d.donor,
        target: d.recipient,
        addedAntigen: added,
      });
      coversOut.get(d.donor)?.push(d.recipient);
      coversIn.get(d.recipient)?.push(d.donor);
    }
  }

  return {
    nodes,
    edges,
    coversOutByGroup: coversOut,
    coversInByGroup: coversIn,
  };
}

export interface DocumentedProofMeta {
  proofSketch: string;
  formalExpression: string;
  sourceRef: string;
}

/**
 * Exact proof sketches documented in `docs/PROJECT_OVERVIEW.md` (Section 7, Model 1)
 * paired with each backend-verified theorem ID T1-T7.
 */
export const DOCUMENTED_THEOREM_PROOFS: Record<
  CompatTheoremRecord["id"],
  DocumentedProofMeta
> = {
  T1: {
    formalExpression: "∀g ∈ G: Compat(g, g)",
    proofSketch:
      "For every antigen a ∈ Ant(g), membership a ∈ Ant(g) holds tautologically, so Ant(g) ⊆ Ant(g).",
    sourceRef: "PROJECT_OVERVIEW.md §7 Model 1 (T1)",
  },
  T2: {
    formalExpression: "Compat(g, h) ∧ Compat(h, r) ⇒ Compat(g, r)",
    proofSketch:
      "Take an arbitrary a ∈ Ant(g). By Ant(g) ⊆ Ant(h), a ∈ Ant(h); by Ant(h) ⊆ Ant(r), a ∈ Ant(r). Generalizing gives Ant(g) ⊆ Ant(r).",
    sourceRef: "PROJECT_OVERVIEW.md §7 Model 1 (T2)",
  },
  T3: {
    formalExpression: "Compat(g, r) ∧ Compat(r, g) ⇒ g = r",
    proofSketch:
      "Mutual inclusion Ant(g) ⊆ Ant(r) and Ant(r) ⊆ Ant(g) gives Ant(g) = Ant(r). Because the mapping from blood groups to subsets of {A, B, RhD} is injective, g = r.",
    sourceRef: "PROJECT_OVERVIEW.md §7 Model 1 (T3)",
  },
  T4: {
    formalExpression: "∀r ∈ G: Compat(O−, r)",
    proofSketch:
      "Ant(O−) = ∅, so a ∈ ∅ ⇒ a ∈ Ant(r) is vacuously true for every recipient group r.",
    sourceRef: "PROJECT_OVERVIEW.md §7 Model 1 (T4)",
  },
  T5: {
    formalExpression: "∀g ∈ G: Compat(g, AB+)",
    proofSketch:
      "Ant(AB+) = {A, B, RhD} = U, which contains every subset Ant(g) ⊆ U for all donor groups g.",
    sourceRef: "PROJECT_OVERVIEW.md §7 Model 1 (T5)",
  },
  T6: {
    formalExpression: "RhD ∈ Ant(g) ∧ Compat(g, r) ⇒ RhD ∈ Ant(r)",
    proofSketch:
      "If donor g carries RhD and Ant(g) ⊆ Ant(r), universal instantiation forces RhD ∈ Ant(r); equivalently, an Rh+ donor cannot satisfy Compat(g, r) for an Rh− recipient.",
    sourceRef: "PROJECT_OVERVIEW.md §7 Model 1 (T6)",
  },
  T7: {
    formalExpression: "|{(g, r) ∈ G × G : Compat(g, r)}| = 27",
    proofSketch:
      "A donor set with k = |Ant(g)| antigens has 2^(3 − k) supersets in U: summing across the eight groups gives 8 + 4 + 4 + 4 + 2 + 2 + 2 + 1 = 27 compatible pairs.",
    sourceRef: "PROJECT_OVERVIEW.md §7 Model 1 (T7)",
  },
};
