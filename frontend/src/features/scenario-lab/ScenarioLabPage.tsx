import { ShieldAlert } from "lucide-react";

import {
  BackendWakingState,
  Badge,
  Card,
  CardContent,
  ErrorState,
  LoadingIndicator,
  PageHeader,
} from "@/design/primitives";
import { HospitalNetwork } from "@/features/network/HospitalNetwork";
import { TransferList } from "@/features/network/TransferList";
import { ConfigurationPanel } from "./components/ConfigurationPanel";
import { ResultsSummary } from "./components/ResultsSummary";
import { ShortagePanel } from "./components/ShortagePanel";
import { WhatChangedPanel } from "./components/WhatChangedPanel";
import { useScenarioClear } from "./hooks/useScenarioClear";
import { useScenarioPresets } from "./hooks/useScenarioPresets";
import { useScenarioStore } from "./store/scenarioStore";

export function ScenarioLabPage() {
  const { query: presetsQuery, isPotentiallyWaking } = useScenarioPresets();

  const presets = useScenarioStore((s) => s.presets);
  const activePresetId = useScenarioStore((s) => s.activePresetId);
  const isCustomEdited = useScenarioStore((s) => s.isCustomEdited);
  const draftConfig = useScenarioStore((s) => s.draftConfig);
  const activeEditorTab = useScenarioStore((s) => s.activeEditorTab);
  const selectedHospitalId = useScenarioStore((s) => s.selectedHospitalId);
  const selectedTransferKey = useScenarioStore((s) => s.selectedTransferKey);

  const selectPreset = useScenarioStore((s) => s.selectPreset);
  const resetActivePreset = useScenarioStore((s) => s.resetActivePreset);
  const setMechanism = useScenarioStore((s) => s.setMechanism);
  const setHospitalSharing = useScenarioStore((s) => s.setHospitalSharing);
  const setAllHospitalsSharing = useScenarioStore((s) => s.setAllHospitalsSharing);
  const setBloodCellValue = useScenarioStore((s) => s.setBloodCellValue);
  const setTransportCost = useScenarioStore((s) => s.setTransportCost);
  const setWeightValue = useScenarioStore((s) => s.setWeightValue);
  const setActiveEditorTab = useScenarioStore((s) => s.setActiveEditorTab);
  const setSelectedHospitalId = useScenarioStore((s) => s.setSelectedHospitalId);
  const setSelectedTransferKey = useScenarioStore((s) => s.setSelectedTransferKey);

  const {
    status,
    validationIssues,
    latestSnapshot,
    previousSnapshot,
    error,
    runNow,
  } = useScenarioClear();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Phase 8C · Live Optimization Workspace"
        title="Scenario Lab & Network View"
        description="Configure up to three synthetic hospitals across eight ABO/Rh blood groups, toggle access mechanisms (M0–M3-pool) and sharing commitments (0, 0.5, 1), and inspect backend min-cost flow allocations."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex max-w-full items-center rounded-[var(--vl-radius-sm)] border border-[var(--vl-neutral-border)] bg-[var(--vl-neutral-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--vl-neutral-fg)]">
              Source: GET /api/presets · POST /api/clear
            </span>
            <Badge variant="warning" size="sm">
              <ShieldAlert className="mr-1 inline h-3 w-3" aria-hidden="true" />
              Synthetic simulation only
            </Badge>
          </div>
        }
      />

      {presetsQuery.isPending && !draftConfig && (
        <div className="flex flex-col gap-4">
          {isPotentiallyWaking ? (
            <BackendWakingState
              attemptCount={presetsQuery.failureCount}
              onRetry={() => {
                void presetsQuery.refetch();
              }}
            />
          ) : (
            <Card>
              <CardContent className="pt-5">
                <LoadingIndicator label="Loading Scenario Lab presets from FastAPI…" />
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {presetsQuery.isError && !draftConfig && (
        <ErrorState
          title="Unable to load Scenario Lab presets"
          message={
            presetsQuery.error?.message ||
            "Failed to reach GET /api/presets on the FastAPI backend."
          }
          onRetry={() => {
            void presetsQuery.refetch();
          }}
        />
      )}

      {draftConfig && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(360px,430px)_minmax(0,1fr)] xl:grid-cols-[450px_minmax(0,1fr)]">
          <div className="min-w-0">
            <ConfigurationPanel
              presets={presets}
              activePresetId={activePresetId}
              isCustomEdited={isCustomEdited}
              draftConfig={draftConfig}
              activeEditorTab={activeEditorTab}
              selectedHospitalId={selectedHospitalId}
              validationIssues={validationIssues}
              onSelectPreset={selectPreset}
              onResetPreset={resetActivePreset}
              onChangeMechanism={setMechanism}
              onChangeHospitalSharing={setHospitalSharing}
              onSetAllSharing={setAllHospitalsSharing}
              onSelectHospital={setSelectedHospitalId}
              onTabChange={setActiveEditorTab}
              onChangeBloodCell={setBloodCellValue}
              onChangeTransportCost={setTransportCost}
              onChangeWeight={setWeightValue}
            />
          </div>

          <div className="flex min-w-0 flex-col gap-5">
            {!latestSnapshot && (status === "debouncing" || status === "loading" || status === "idle") && (
              <Card>
                <CardContent className="pt-5">
                  <LoadingIndicator label="Running local-first and min-cost flow optimization via POST /api/clear…" />
                </CardContent>
              </Card>
            )}

            {!latestSnapshot && status === "error" && error && (
              <ErrorState
                title={`Initial clearing solve failed (${error.status ?? error.kind})`}
                message={error.message}
                onRetry={runNow}
              />
            )}

            {!latestSnapshot && status === "invalid" && (
              <ErrorState
                title="Configuration validation failed"
                message={
                  validationIssues[0]?.message ??
                  "Correct invalid configuration inputs before solving."
                }
              />
            )}

            {latestSnapshot && (
              <>
                <ResultsSummary
                  request={latestSnapshot.request}
                  response={latestSnapshot.response}
                  status={status}
                  error={error}
                  onRetry={runNow}
                />

                <HospitalNetwork
                  request={latestSnapshot.request}
                  response={latestSnapshot.response}
                  selectedHospitalId={selectedHospitalId}
                  selectedTransferKey={selectedTransferKey}
                  onSelectHospital={setSelectedHospitalId}
                  onSelectTransferKey={setSelectedTransferKey}
                />

                <WhatChangedPanel
                  previousSnapshot={previousSnapshot}
                  currentSnapshot={latestSnapshot}
                  hospitals={latestSnapshot.request.hospitals}
                />

                <TransferList
                  transfers={latestSnapshot.response.transfers}
                  mechanism={latestSnapshot.response.mechanism}
                  selectedTransferKey={selectedTransferKey}
                  onSelectTransferKey={setSelectedTransferKey}
                />

                <ShortagePanel
                  request={latestSnapshot.request}
                  response={latestSnapshot.response}
                  selectedHospitalId={selectedHospitalId}
                  onSelectHospital={setSelectedHospitalId}
                />
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default ScenarioLabPage;
