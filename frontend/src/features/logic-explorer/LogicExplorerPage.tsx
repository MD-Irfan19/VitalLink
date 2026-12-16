import { useMemo, useState } from "react";

import { formatErrorDetail } from "@/api/client";
import { MAX_SAFE_GET_RETRIES } from "@/api/queries";
import type { BloodGroupCode } from "@/api/types";
import {
  BackendWakingState,
  Card,
  CardContent,
  Divider,
  ErrorState,
  LoadingIndicator,
  PageHeader,
  SectionHeader,
} from "@/design/primitives";
import { CompatibilityLegend } from "./components/CompatibilityLegend";
import { CompatibilityMatrix, type SelectedPair } from "./components/CompatibilityMatrix";
import { DerivationPanel } from "./components/DerivationPanel";
import { HasseLattice } from "./components/HasseLattice";
import { TheoremCards } from "./components/TheoremCards";
import { useCompatibility } from "./hooks/useCompatibility";
import { buildDerivationIndex, pairKey } from "./utils/compatibilityPresentation";

export function LogicExplorerPage() {
  const { query, isPotentiallyWaking } = useCompatibility();

  const [selectedPair, setSelectedPair] = useState<SelectedPair>({
    donor: "O-",
    recipient: "A+",
  });
  const [selectedLatticeGroup, setSelectedLatticeGroup] = useState<BloodGroupCode>("O-");

  const derivationIndex = useMemo(
    () => (query.data ? buildDerivationIndex(query.data) : new Map()),
    [query.data],
  );

  const selectedTrace = derivationIndex.get(
    pairKey(selectedPair.donor, selectedPair.recipient),
  );

  const handleSelectPair = (donor: BloodGroupCode, recipient: BloodGroupCode) => {
    setSelectedPair({ donor, recipient });
    setSelectedLatticeGroup(donor);
  };

  return (
    <div className="min-w-0 space-y-8">
      <PageHeader
        eyebrow="Phase 8B · Model 1 Predicate Logic"
        title="Logic Explorer"
        description="Inspect the ABO/Rh PRBC compatibility relation derived from antigen-set inclusion Ant(g) ⊆ Ant(r), examine step-by-step pair derivations, navigate the 8-group Hasse lattice, and review formal properties T1–T7."
      />

      {query.isPending && !isPotentiallyWaking && (
        <Card>
          <CardContent className="pt-5">
            <LoadingIndicator label="Loading derived compatibility matrix from /api/compat…" />
          </CardContent>
        </Card>
      )}

      {isPotentiallyWaking && (
        <BackendWakingState
          attemptCount={query.failureCount}
          maxRetries={MAX_SAFE_GET_RETRIES}
          onRetry={() => void query.refetch()}
        />
      )}

      {query.isError && (
        <ErrorState
          title="Unable to load compatibility model from /api/compat"
          message={formatErrorDetail(query.error.detail ?? query.error.message)}
          details="Logic Explorer renders server-verified mathematical compatibility strictly from vitallink_core without local fallback."
          onRetry={() => void query.refetch()}
          retryLabel="Retry compatibility request"
        />
      )}

      {query.data && (
        <>
          <CompatibilityLegend
            truePairCount={query.data.true_pair_count}
            coreVersion={query.data.core_version}
          />

          <section aria-labelledby="matrix-section-heading" className="space-y-4">
            <SectionHeader
              title={<span id="matrix-section-heading">8×8 Compatibility Matrix &amp; Pair Derivation</span>}
              description="Select any cell to trace donor and recipient antigen sets and examine substitution penalties or missing antigens."
            />

            <div className="grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(310px,1fr)] xl:items-start">
              <CompatibilityMatrix
                data={query.data}
                derivationIndex={derivationIndex}
                selectedPair={selectedPair}
                onSelectPair={handleSelectPair}
              />

              <DerivationPanel
                trace={selectedTrace}
                onSelectPreset={handleSelectPair}
              />
            </div>
          </section>

          <Divider label="Partial-Order Structure" />

          <section aria-labelledby="lattice-section-heading" className="space-y-4">
            <SectionHeader
              title={<span id="lattice-section-heading">Antigen-Subset Hasse Lattice</span>}
              description="Direct single-antigen subset covers forming the Boolean lattice over {A, B, RhD}."
            />

            <HasseLattice
              data={query.data}
              selectedGroup={selectedLatticeGroup}
              onSelectGroup={setSelectedLatticeGroup}
              onInspectAsDonor={(donor) =>
                setSelectedPair((prev) => ({ ...prev, donor }))
              }
              onInspectAsRecipient={(recipient) =>
                setSelectedPair((prev) => ({ ...prev, recipient }))
              }
            />
          </section>

          <Divider label="Formal Properties" />

          <section aria-labelledby="theorems-section-heading" className="space-y-4">
            <SectionHeader
              title={<span id="theorems-section-heading">Theorems &amp; Structural Properties (T1–T7)</span>}
              description="Automated verification flags returned by vitallink_core paired with formal proof sketches from PROJECT_OVERVIEW.md."
            />

            <TheoremCards theorems={query.data.theorems} />
          </section>
        </>
      )}
    </div>
  );
}

export default LogicExplorerPage;
