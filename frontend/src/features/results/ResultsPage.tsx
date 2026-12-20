import { useMemo, useState } from "react";
import { Archive, ShieldAlert } from "lucide-react";

import { formatErrorDetail } from "@/api/client";
import {
  BackendWakingState,
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  ErrorState,
  LoadingIndicator,
  PageHeader,
  Tabs,
} from "@/design/primitives";
import { RepeatedGamePanel } from "@/features/repeated-game/components/RepeatedGamePanel";
import { ExperimentOverviewBanner } from "./components/ExperimentOverviewBanner";
import { ExperimentRunSelector } from "./components/ExperimentRunSelector";
import { MechanismComparisonSection } from "./components/MechanismComparisonSection";
import { PoaPosSection } from "./components/PoaPosSection";
import { SensitivitySection } from "./components/SensitivitySection";
import { usePublishedExperiments } from "./hooks/usePublishedExperiments";
import {
  assessBundleCompatibility,
  extractConfiguredDiscountFactor,
} from "./utils/resultsPresentation";

export function ResultsPage() {
  const {
    sourceMode,
    setSourceMode,
    listQuery,
    selectedRunId,
    setSelectedRunId,
    detailQuery,
    isListPotentiallyWaking,
    isDetailPotentiallyWaking,
  } = usePublishedExperiments();

  const [activeTab, setActiveTab] = useState("mechanisms");

  const runs = listQuery.data?.runs ?? [];
  const detail = detailQuery.data ?? null;

  const compatibility = useMemo(
    () => (detail ? assessBundleCompatibility(detail) : null),
    [detail],
  );

  const configuredDelta = useMemo(
    () => (detail ? extractConfiguredDiscountFactor(detail.manifest) : null),
    [detail],
  );

  const showListLoading = sourceMode === "api" && listQuery.isPending;
  const showDetailLoading =
    detailQuery.isPending && (sourceMode === "static_archive" || selectedRunId !== null);

  return (
    <div className="min-w-0 flex flex-col gap-6">
      <PageHeader
        eyebrow="Phase 8E · Empirical Results & Repeated Game"
        title="Results & Experiments"
        description="Explore verified published offline experiments: cross-mechanism comparisons with confidence intervals, Price of Anarchy / Stability, E7 CRN sensitivity heatmaps, and Model 4 Grim Trigger thresholds."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex max-w-full items-center rounded-[var(--vl-radius-sm)] border border-[var(--vl-neutral-border)] bg-[var(--vl-neutral-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--vl-neutral-fg)]">
              Source: {sourceMode === "api" ? "GET /api/experiments" : "Static /data archive"}
            </span>
            {detail && (
              <Badge variant="neutral" size="sm">
                core {detail.core_version ?? detail.published.core_version}
              </Badge>
            )}
            <Badge variant="warning" size="sm">
              <ShieldAlert className="mr-1 inline h-3 w-3" aria-hidden="true" />
              Simulated results only
            </Badge>
          </div>
        }
      />

      <ExperimentRunSelector
        sourceMode={sourceMode}
        onChangeSourceMode={setSourceMode}
        runs={runs}
        selectedRunId={selectedRunId}
        onSelectRunId={setSelectedRunId}
        isFetching={listQuery.isFetching || detailQuery.isFetching}
        onRefreshList={() => {
          void listQuery.refetch();
        }}
      />

      {/* List Loading / Waking / Error / Empty */}
      {showListLoading && !isListPotentiallyWaking && (
        <Card>
          <CardContent className="pt-5">
            <LoadingIndicator label="Discovering published experiment bundles via GET /api/experiments…" />
          </CardContent>
        </Card>
      )}

      {showListLoading && isListPotentiallyWaking && (
        <BackendWakingState
          attemptCount={listQuery.failureCount}
          onRetry={() => {
            void listQuery.refetch();
          }}
        />
      )}

      {sourceMode === "api" && listQuery.isError && (
        <div className="space-y-3">
          <ErrorState
            title={`Failed to list published runs (${listQuery.error.status ?? listQuery.error.kind})`}
            message={formatErrorDetail(listQuery.error.detail ?? listQuery.error.message)}
            details="Historical bundles remain viewable offline via the shipped static baseline archive (/data/baseline_published.json)."
            onRetry={() => {
              void listQuery.refetch();
            }}
            retryLabel="Retry experiment list"
          />
          <div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              leftIcon={<Archive className="h-3.5 w-3.5" aria-hidden="true" />}
              onClick={() => setSourceMode("static_archive")}
              data-testid="fallback-static-archive-btn"
            >
              Load Offline Static Archive
            </Button>
          </div>
        </div>
      )}

      {sourceMode === "api" && listQuery.isSuccess && runs.length === 0 && (
        <EmptyState
          title="No published experiment runs found"
          description="No verified runs with both manifest.json and published.json exist under the API results directory."
          action={
            <Button
              type="button"
              variant="secondary"
              size="sm"
              leftIcon={<Archive className="h-3.5 w-3.5" aria-hidden="true" />}
              onClick={() => setSourceMode("static_archive")}
              data-testid="empty-load-static-archive-btn"
            >
              Inspect Offline Static Baseline Bundle
            </Button>
          }
        />
      )}

      {/* Detail Loading / Waking / Error */}
      {showDetailLoading && !isDetailPotentiallyWaking && (
        <Card>
          <CardContent className="pt-5">
            <LoadingIndicator label="Loading published bundle artifacts…" />
          </CardContent>
        </Card>
      )}

      {showDetailLoading && isDetailPotentiallyWaking && (
        <BackendWakingState
          attemptCount={detailQuery.failureCount}
          onRetry={() => {
            void detailQuery.refetch();
          }}
        />
      )}

      {detailQuery.isError && (sourceMode === "static_archive" || selectedRunId !== null) && (
        <ErrorState
          title="Unable to load selected experiment bundle"
          message={
            detailQuery.error instanceof Error
              ? detailQuery.error.message
              : "Unexpected bundle retrieval error."
          }
          onRetry={() => {
            void detailQuery.refetch();
          }}
          retryLabel="Retry loading bundle"
        />
      )}

      {/* Active Published Bundle View */}
      {detail && compatibility && (
        <>
          <ExperimentOverviewBanner detail={detail} compatibility={compatibility} />

          {compatibility.canRenderMetrics ? (
            <Tabs
              ariaLabel="Published experiment analysis sections"
              value={activeTab}
              onValueChange={setActiveTab}
              items={[
                {
                  id: "mechanisms",
                  label: "Mechanisms & Confidence Intervals",
                  content: <MechanismComparisonSection published={detail.published} />,
                },
                {
                  id: "poa_pos",
                  label: "PoA & PoS Efficiency",
                  content: <PoaPosSection published={detail.published} />,
                },
                {
                  id: "sensitivity",
                  label: "Sensitivity Heatmaps (E7)",
                  content: <SensitivitySection published={detail.published} />,
                },
                {
                  id: "repeated",
                  label: "Repeated Game & Grim Trigger (E6)",
                  content: (
                    <RepeatedGamePanel
                      published={detail.published}
                      configuredDiscountFactor={configuredDelta}
                    />
                  ),
                },
              ]}
            />
          ) : (
            <Card variant="subtle" data-testid="incompatible-bundle-suppressed-card">
              <CardContent className="pt-5 text-xs text-[var(--vl-ink-secondary)]">
                Unverified mechanism charts, PoA/PoS ratios, sensitivity sweeps, and repeated-game thresholds are suppressed because bundle schema compatibility failed. Only verified top-level manifest/bundle metadata is shown above.
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

export default ResultsPage;
