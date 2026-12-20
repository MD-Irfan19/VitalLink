import { Archive, Database, RefreshCw } from "lucide-react";

import type { ExperimentSummaryRecord } from "@/api/types";
import { Badge, Button, Card, CardContent, Select, ToggleGroup } from "@/design/primitives";
import type { ExperimentSourceMode } from "../hooks/usePublishedExperiments";

export interface ExperimentRunSelectorProps {
  sourceMode: ExperimentSourceMode;
  onChangeSourceMode: (mode: ExperimentSourceMode) => void;
  runs: readonly ExperimentSummaryRecord[];
  selectedRunId: string | null;
  onSelectRunId: (runId: string) => void;
  isFetching: boolean;
  onRefreshList: () => void;
}

export function ExperimentRunSelector({
  sourceMode,
  onChangeSourceMode,
  runs,
  selectedRunId,
  onSelectRunId,
  isFetching,
  onRefreshList,
}: ExperimentRunSelectorProps) {
  const runOptions = runs.map((run) => ({
    value: run.run_id,
    label: `${run.run_id} · Ω=${run.n_scenarios} · MC=${run.monte_carlo_draws} (${run.mechanisms.join(", ")})`,
  }));

  return (
    <Card variant="default" data-testid="experiment-run-selector-card">
      <CardContent className="flex flex-col gap-4 pt-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold tracking-[0.01em] text-[var(--vl-ink-primary)]">
              Artifact Source
            </span>
            <ToggleGroup
              ariaLabel="Published artifact source"
              value={sourceMode}
              onValueChange={(next) => onChangeSourceMode(next)}
              className="max-w-full flex-wrap"
              options={[
                {
                  value: "api" as ExperimentSourceMode,
                  label: "Published API (/api/experiments)",
                },
                {
                  value: "static_archive" as ExperimentSourceMode,
                  label: "Offline Static Archive (/data)",
                },
              ]}
              size="sm"
            />
          </div>

          {sourceMode === "api" ? (
            <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-end">
              <div className="min-w-0 flex-1">
                <Select
                  label="Published Experiment Run"
                  value={selectedRunId ?? ""}
                  options={
                    runOptions.length > 0
                      ? runOptions
                      : [{ value: "", label: "No published runs available" }]
                  }
                  disabled={runOptions.length === 0}
                  onChange={(e) => {
                    if (e.target.value) onSelectRunId(e.target.value);
                  }}
                  data-testid="experiment-run-select"
                />
              </div>

              <Button
                type="button"
                variant="secondary"
                size="md"
                leftIcon={
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`}
                    aria-hidden="true"
                  />
                }
                onClick={onRefreshList}
                data-testid="refresh-experiments-btn"
              >
                Refresh Runs
              </Button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2 rounded-[var(--vl-radius-sm)] border border-[var(--vl-info-border)] bg-[var(--vl-info-bg)] px-3 py-2 text-xs text-[var(--vl-info-fg)]">
              <Archive className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                Reading shipped static baseline bundle (<code className="font-mono">/data/baseline_published.json</code>) without requiring the FastAPI server.
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-[var(--vl-divider)] pt-2.5 text-xs text-[var(--vl-ink-secondary)]">
          <span className="inline-flex items-center gap-1 font-medium">
            <Database className="h-3.5 w-3.5 text-[var(--vl-brand-crimson-text)]" aria-hidden="true" />
            Historical archive:
          </span>
          <span>
            Only verified runs containing valid <code className="font-mono">manifest.json</code> and{" "}
            <code className="font-mono">published.json</code> are shown.
          </span>
          <Badge variant="neutral" size="sm">
            Never substituted with live /api/game/solve
          </Badge>
        </div>
      </CardContent>
    </Card>
  );
}
