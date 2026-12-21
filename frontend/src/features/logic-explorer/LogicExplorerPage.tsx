import { useMemo, useState } from "react";
import { Archive, RefreshCw } from "lucide-react";

import { ApiClientError, formatErrorDetail } from "@/api/client";
import { MAX_SAFE_GET_RETRIES } from "@/api/queries";
import type { BloodGroupCode } from "@/api/types";
import {
  BackendWakingState,
  Badge,
  Button,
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
  const { sourceMode, setSourceMode, query, isPotentiallyWaking } = useCompatibility();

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

  const errorMessage =
    query.error instanceof ApiClientError
      ? formatErrorDetail(query.error.detail ?? query.error.message)
      : query.error instanceof Error
        ? query.error.message
        : "Unable to load compatibility derivation data.";

  return (
    <div className="min-w-0 space-y-8">
      <PageHeader
        eyebrow="Phase 8B · Model 1 Predicate Logic"
        title="Logic Explorer"
        description="Inspect the ABO/Rh PRBC compatibility relation derived from antigen-set inclusion Ant(g) ⊆ Ant(r), examine step-by-step pair derivations, navigate the 8-group Hasse lattice, and review formal properties T1–T7."
        actions={
          <Badge variant={sourceMode === "static_reference" ? "info" : "neutral"} size="sm">
            {sourceMode === "static_reference"
              ? "Canonical Reference (/data)"
              : "Source: GET /api/compat"}
          </Badge>
        }
      />

      {sourceMode === "static_reference" && query.data && (
        <div
          role="status"
          data-testid="compat-reference-banner"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--vl-radius-md)] border border-[var(--vl-info-border)] bg-[var(--vl-info-bg)] px-4 py-3 text-xs text-[var(--vl-info-fg)]"
        >
          <div className="flex items-center gap-2">
            <Archive className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              <strong>Canonical Offline Reference:</strong> Displaying verbatim{" "}
              <code className="font-mono">vitallink_core</code> compatibility output from{" "}
              <code className="font-mono">/data/compat_reference.json</code> while live API is not
              connected.
            </span>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            leftIcon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
            onClick={() => setSourceMode("api")}
            data-testid="try-live-compat-btn"
          >
            Try Live /api/compat
          </Button>
        </div>
      )}

      {query.isPending && !isPotentiallyWaking && (
        <Card>
          <CardContent className="pt-5">
            <LoadingIndicator
              label={
                sourceMode === "static_reference"
                  ? "Loading canonical vitallink_core reference compatibility artifact…"
                  : "Loading derived compatibility matrix from /api/compat…"
              }
            />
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
        <div className="space-y-3">
          <ErrorState
            title={
              sourceMode === "static_reference"
                ? "Unable to load canonical compatibility reference"
                : "Unable to load compatibility model from /api/compat"
            }
            message={errorMessage}
            details="Logic Explorer renders server-verified mathematical compatibility strictly from vitallink_core without local fallback."
            onRetry={() => void query.refetch()}
            retryLabel="Retry compatibility request"
          />
          {sourceMode === "api" && (
            <div
              data-testid="compat-offline-reference-fallback"
              className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] px-4 py-2.5 text-xs text-[var(--vl-ink-secondary)]"
            >
              <span>
                API offline? You can inspect the exported canonical{" "}
                <code className="font-mono">vitallink_core</code> compatibility artifact without
                recomputing logic in the browser.
              </span>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                leftIcon={<Archive className="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={() => setSourceMode("static_reference")}
                data-testid="load-compat-reference-btn"
              >
                Load Canonical Offline Reference
              </Button>
            </div>
          )}
        </div>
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
