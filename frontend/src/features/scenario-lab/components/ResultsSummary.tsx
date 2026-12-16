import { AlertTriangle, CheckCircle2, RefreshCw } from "lucide-react";

import type { ApiClientError } from "@/api/client";
import type { ClearRequest, ClearResponse } from "@/api/types";
import { Badge, Button, Card, CardContent } from "@/design/primitives";
import type { ClearExecutionStatus } from "../hooks/useScenarioClear";
import {
  formatNumber,
  sumQtyList,
} from "../utils/scenarioPresentation";

export interface ResultsSummaryProps {
  request: ClearRequest;
  response: ClearResponse;
  status: ClearExecutionStatus;
  error: ApiClientError | null;
  onRetry: () => void;
}

export function ResultsSummary({
  request,
  response,
  status,
  error,
  onRetry,
}: ResultsSummaryProps) {
  const totalDemand = request.hospitals.reduce((sum, h) => {
    const demandMap = request.scenario.demand?.[h.id] ?? {};
    return sum + Object.values(demandMap).reduce((s, v) => s + (v ?? 0), 0);
  }, 0);

  const localFirstUnits = sumQtyList(response.local_first);
  const localSubUnits = response.local_subs.reduce((s, r) => s + r.units, 0);
  const transferredUnits = response.transfers.reduce((s, r) => s + r.units, 0);
  const fulfilledUnits = localFirstUnits + localSubUnits + transferredUnits;
  const fulfillmentPct = totalDemand > 0 ? (fulfilledUnits / totalDemand) * 100 : 100;

  return (
    <div className="flex flex-col gap-3">
      {/* Status & Error feedback without wiping out previous valid results */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="accent" size="sm">
            {response.mechanism}
          </Badge>
          <Badge variant="neutral" size="sm">
            Scenario: {response.scenario_id}
          </Badge>
          <span className="font-mono text-xs text-[var(--vl-ink-muted)]">
            core {response.core_version}
          </span>
        </div>

        <div className="flex items-center gap-2" aria-live="polite">
          {(status === "debouncing" || status === "loading") && (
            <Badge variant="info" size="sm">
              {status === "debouncing" ? "Preparing solve…" : "Solving min-cost flow…"}
            </Badge>
          )}
          {status === "success" && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--vl-success-fg)]">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Solver synchronized
            </span>
          )}
          {status === "error" && (
            <Badge variant="danger" size="sm">
              Update failed — showing last valid result
            </Badge>
          )}
        </div>
      </div>

      {status === "error" && error && (
        <div
          role="alert"
          data-testid="clear-error-banner"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--vl-radius-sm)] border border-[var(--vl-danger-border)] bg-[var(--vl-danger-bg)] px-3.5 py-2.5 text-xs text-[var(--vl-danger-fg)]"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">
                Could not update clearing result ({error.status ?? error.kind})
              </p>
              <p className="mt-0.5">{error.message}</p>
            </div>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onRetry}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            Retry solve
          </Button>
        </div>
      )}

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card variant="default">
          <CardContent className="pt-4">
            <p className="text-xs font-semibold text-[var(--vl-ink-secondary)]">Total Unmet Demand</p>
            <p
              data-testid="kpi-total-unmet"
              className={`mt-1 font-mono text-2xl font-semibold ${
                response.total_unmet > 0
                  ? "text-[var(--vl-danger-fg)]"
                  : "text-[var(--vl-success-fg)]"
              }`}
            >
              {formatNumber(response.total_unmet)}u
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--vl-ink-muted)]">
              of {formatNumber(totalDemand)}u total demand
            </p>
          </CardContent>
        </Card>

        <Card variant="default">
          <CardContent className="pt-4">
            <p className="text-xs font-semibold text-[var(--vl-ink-secondary)]">Demand Fulfilled</p>
            <p data-testid="kpi-total-fulfilled" className="mt-1 font-mono text-2xl font-semibold text-[var(--vl-ink-primary)]">
              {formatNumber(fulfilledUnits)}u
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--vl-ink-muted)]">
              {formatNumber(fulfillmentPct, 1)}% ({localFirstUnits} exact · {localSubUnits} sub · {transferredUnits} xfer)
            </p>
          </CardContent>
        </Card>

        <Card variant="default">
          <CardContent className="pt-4">
            <p className="text-xs font-semibold text-[var(--vl-ink-secondary)]">Transferred Units</p>
            <p data-testid="kpi-transferred-units" className="mt-1 font-mono text-2xl font-semibold text-[var(--vl-brand-crimson-text)]">
              {formatNumber(transferredUnits)}u
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--vl-ink-muted)]">
              Transport cost {formatNumber(response.transport_cost)} · Sub cost {formatNumber(response.substitution_cost)}
            </p>
          </CardContent>
        </Card>

        <Card variant="default">
          <CardContent className="pt-4">
            <p className="text-xs font-semibold text-[var(--vl-ink-secondary)]">Network Objective</p>
            <p data-testid="kpi-objective" className="mt-1 font-mono text-2xl font-semibold text-[var(--vl-ink-primary)]">
              {formatNumber(response.objective)}
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--vl-ink-muted)]">
              λ_s used = {formatNumber(response.lambda_s_used)}
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
