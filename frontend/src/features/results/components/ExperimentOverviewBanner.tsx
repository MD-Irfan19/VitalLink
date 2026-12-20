import { AlertTriangle, CheckCircle2, FileCheck2, ShieldAlert } from "lucide-react";

import type { ExperimentDetailResponse } from "@/api/types";
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/design/primitives";
import {
  formatNumber,
  orderMechanisms,
  type BundleCompatibilityReport,
} from "../utils/resultsPresentation";

export interface ExperimentOverviewBannerProps {
  detail: ExperimentDetailResponse;
  compatibility: BundleCompatibilityReport;
}

export function ExperimentOverviewBanner({
  detail,
  compatibility,
}: ExperimentOverviewBannerProps) {
  const { manifest, published } = detail;
  const mechanisms = orderMechanisms(published.mechanisms);

  const compatTotal =
    typeof published.compatibility_summary?.total_pairs === "number"
      ? published.compatibility_summary.total_pairs
      : null;
  const compatPairs =
    typeof published.compatibility_summary?.compatible_pairs === "number"
      ? published.compatibility_summary.compatible_pairs
      : null;

  const oracleInstances =
    typeof published.oracle_summary?.instances === "number"
      ? published.oracle_summary.instances
      : null;
  const oracleAllMatched =
    typeof published.oracle_summary?.all_matched === "boolean"
      ? published.oracle_summary.all_matched
      : null;

  const expConfig =
    manifest.config?.experiment && typeof manifest.config.experiment === "object"
      ? (manifest.config.experiment as Record<string, unknown>)
      : null;
  const discountFactor =
    expConfig && typeof expConfig.discount_factor === "number"
      ? expConfig.discount_factor
      : null;

  return (
    <div className="space-y-4">
      {compatibility.level !== "compatible" && (
        <div
          role="alert"
          data-testid="bundle-compatibility-warning"
          className={`flex items-start gap-3 rounded-[var(--vl-radius-md)] border px-4 py-3 text-xs ${
            compatibility.level === "incompatible"
              ? "border-[var(--vl-danger-border)] bg-[var(--vl-danger-bg)] text-[var(--vl-danger-fg)]"
              : "border-[var(--vl-warning-border)] bg-[var(--vl-warning-bg)] text-[var(--vl-warning-fg)]"
          }`}
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div className="space-y-1">
            <p className="text-sm font-semibold">{compatibility.title}</p>
            <p>{compatibility.message}</p>
            <p className="font-mono text-[11px]">
              supported={compatibility.supportedVersion} · manifest=
              {compatibility.manifestVersion ?? "missing"} · published=
              {compatibility.publishedVersion ?? "missing"}
            </p>
          </div>
        </div>
      )}

      <Card variant="elevated" data-testid="experiment-overview-card">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="font-mono text-base">{published.run_id}</CardTitle>
                <Badge variant="warning" size="sm" data-testid="simulated-results-badge">
                  <ShieldAlert className="mr-1 inline h-3 w-3" aria-hidden="true" />
                  Simulated results
                </Badge>
                <Badge variant="accent" size="sm" data-testid="scenario-count-badge">
                  Based on {published.n_scenarios} scenarios
                </Badge>
              </div>
              <CardDescription>
                {published.synthetic_data_notice} {published.clinical_boundary_notice}
              </CardDescription>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <Badge
                variant={compatibility.level === "incompatible" ? "danger" : "success"}
                size="sm"
                data-testid="bundle-version-badge"
              >
                <FileCheck2 className="mr-1 inline h-3 w-3" aria-hidden="true" />
                Bundle v{published.schema_version || "unknown"}
              </Badge>
              <Badge variant="neutral" size="sm">
                core {published.core_version}
              </Badge>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-2.5">
              <p className="text-[11px] font-semibold text-[var(--vl-ink-secondary)]">Scenarios (|Ω|)</p>
              <p className="mt-1 font-mono text-lg font-semibold text-[var(--vl-ink-primary)]" data-testid="overview-scenario-count">
                {published.n_scenarios}
              </p>
            </div>

            <div className="rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-2.5">
              <p className="text-[11px] font-semibold text-[var(--vl-ink-secondary)]">Hospitals (n)</p>
              <p className="mt-1 font-mono text-lg font-semibold text-[var(--vl-ink-primary)]">
                {published.n_hospitals}
              </p>
            </div>

            <div className="rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-2.5">
              <p className="text-[11px] font-semibold text-[var(--vl-ink-secondary)]">
                MC Replicates (N)
              </p>
              <p className="mt-1 font-mono text-lg font-semibold text-[var(--vl-ink-primary)]" data-testid="overview-mc-draws">
                {published.monte_carlo_draws === 0
                  ? "0 (Finite Ω)"
                  : published.monte_carlo_draws}
              </p>
            </div>

            <div className="rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-2.5">
              <p className="text-[11px] font-semibold text-[var(--vl-ink-secondary)]">Master Seed</p>
              <p className="mt-1 font-mono text-sm font-semibold text-[var(--vl-ink-primary)]">
                {published.master_seed}
              </p>
            </div>

            <div className="rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-2.5">
              <p className="text-[11px] font-semibold text-[var(--vl-ink-secondary)]">Execution</p>
              <p className="mt-1 font-mono text-xs font-semibold text-[var(--vl-ink-primary)]">
                {manifest.execution_mode} ({manifest.worker_count}w ·{" "}
                {formatNumber(manifest.runtime_seconds, 2)}s)
              </p>
            </div>

            <div className="rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-2.5">
              <p className="text-[11px] font-semibold text-[var(--vl-ink-secondary)]">Config SHA-256</p>
              <p className="mt-1 truncate font-mono text-xs font-semibold text-[var(--vl-ink-primary)]" title={published.config_hash}>
                {published.config_hash.slice(0, 12)}…
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--vl-divider)] pt-3 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-[var(--vl-ink-secondary)]">Mechanisms:</span>
              {mechanisms.map((m) => (
                <Badge key={m} variant={m === "M3-opt" ? "accent" : "neutral"} size="sm">
                  {m}
                </Badge>
              ))}
              <span className="ml-2 font-semibold text-[var(--vl-ink-secondary)]">Modules:</span>
              {published.experiments.map((e) => (
                <Badge key={e} variant="info" size="sm">
                  {e}
                </Badge>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--vl-ink-secondary)]">
              {compatPairs !== null && compatTotal !== null && (
                <span>
                  E1 Matrix: <strong className="font-mono">{compatPairs}/{compatTotal}</strong> compatible pairs
                </span>
              )}
              {oracleInstances !== null && oracleAllMatched !== null && (
                <span className="inline-flex items-center gap-1">
                  {oracleAllMatched && (
                    <CheckCircle2 className="h-3 w-3 text-[var(--vl-success-fg)]" aria-hidden="true" />
                  )}
                  E2 MILP Oracle:{" "}
                  <strong className="font-mono">
                    {oracleAllMatched ? "Matched" : "Mismatch"} ({oracleInstances} instances)
                  </strong>
                </span>
              )}
              {discountFactor !== null && (
                <span>
                  Configured δ: <strong className="font-mono">{discountFactor}</strong>
                </span>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
