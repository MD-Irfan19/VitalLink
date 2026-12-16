import { ArrowRight, GitCompareArrows } from "lucide-react";

import type { HospitalConfig } from "@/api/types";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from "@/design/primitives";
import type { CompletedClearSnapshot } from "../hooks/useScenarioClear";
import {
  computeClearComparison,
  formatNumber,
} from "../utils/scenarioPresentation";

export interface WhatChangedPanelProps {
  previousSnapshot: CompletedClearSnapshot | null;
  currentSnapshot: CompletedClearSnapshot;
  hospitals: readonly HospitalConfig[];
}

function formatSignedDelta(delta: number, suffix = ""): string {
  if (delta === 0) return `0${suffix}`;
  const sign = delta > 0 ? "+" : "−";
  return `${sign}${formatNumber(Math.abs(delta))}${suffix}`;
}

function deltaBadgeVariant(
  delta: number,
  lowerIsBetter: boolean,
): "success" | "danger" | "neutral" {
  if (delta === 0) return "neutral";
  const improved = lowerIsBetter ? delta < 0 : delta > 0;
  return improved ? "success" : "danger";
}

export function WhatChangedPanel({
  previousSnapshot,
  currentSnapshot,
  hospitals,
}: WhatChangedPanelProps) {
  if (!previousSnapshot) {
    return (
      <Card variant="default" className="min-w-0" data-testid="what-changed-panel">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <GitCompareArrows className="h-4 w-4 text-[var(--vl-brand-crimson-text)]" aria-hidden="true" />
            <span>What Changed</span>
          </CardTitle>
          <CardDescription>
            Baseline anchored ({currentSnapshot.label}). Adjust sharing commitments, mechanism,
            or hospital stock/demand to inspect before-and-after outcome deltas.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const comparison = computeClearComparison(
    { label: previousSnapshot.label, response: previousSnapshot.response },
    { label: currentSnapshot.label, response: currentSnapshot.response },
    hospitals,
  );

  return (
    <Card variant="default" className="min-w-0" data-testid="what-changed-panel">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <GitCompareArrows className="h-4 w-4 text-[var(--vl-brand-crimson-text)]" aria-hidden="true" />
          <span>What Changed</span>
        </CardTitle>
        <CardDescription className="flex flex-col gap-1.5 sm:flex-row sm:flex-wrap sm:items-center">
          <span className="inline-flex max-w-full items-center rounded-[var(--vl-radius-sm)] border border-[var(--vl-neutral-border)] bg-[var(--vl-neutral-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--vl-neutral-fg)]">
            Before: {comparison.previousLabel}
          </span>
          <ArrowRight className="hidden h-3.5 w-3.5 shrink-0 text-[var(--vl-ink-muted)] sm:inline" aria-hidden="true" />
          <span className="inline-flex max-w-full items-center rounded-[var(--vl-radius-sm)] border border-[color-mix(in_srgb,var(--vl-brand-crimson)_35%,transparent)] bg-[var(--vl-bg-accent)] px-2 py-0.5 text-[11px] font-medium text-[var(--vl-brand-crimson-text)]">
            After: {comparison.currentLabel}
          </span>
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          <div className="rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-2.5">
            <p className="text-[11px] font-semibold text-[var(--vl-ink-secondary)]">Unmet Δ</p>
            <div className="mt-1 flex items-center gap-1.5">
              <Badge
                variant={deltaBadgeVariant(comparison.totalUnmetDelta, true)}
                size="sm"
                data-testid="delta-total-unmet"
              >
                {formatSignedDelta(comparison.totalUnmetDelta, "u")}
              </Badge>
            </div>
            <p className="mt-1 font-mono text-[11px] text-[var(--vl-ink-muted)]">
              {comparison.previousTotalUnmet}u → {comparison.currentTotalUnmet}u
            </p>
          </div>

          <div className="rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-2.5">
            <p className="text-[11px] font-semibold text-[var(--vl-ink-secondary)]">Fulfilled Δ</p>
            <div className="mt-1">
              <Badge
                variant={deltaBadgeVariant(comparison.totalFulfilledDelta, false)}
                size="sm"
                data-testid="delta-total-fulfilled"
              >
                {formatSignedDelta(comparison.totalFulfilledDelta, "u")}
              </Badge>
            </div>
            <p className="mt-1 font-mono text-[11px] text-[var(--vl-ink-muted)]">
              {comparison.previousTotalFulfilled}u → {comparison.currentTotalFulfilled}u
            </p>
          </div>

          <div className="rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-2.5">
            <p className="text-[11px] font-semibold text-[var(--vl-ink-secondary)]">Transferred Δ</p>
            <div className="mt-1">
              <Badge variant="neutral" size="sm" data-testid="delta-total-transferred">
                {formatSignedDelta(comparison.totalTransferredDelta, "u")}
              </Badge>
            </div>
            <p className="mt-1 font-mono text-[11px] text-[var(--vl-ink-muted)]">
              {comparison.previousTotalTransferred}u → {comparison.currentTotalTransferred}u
            </p>
          </div>

          <div className="rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-2.5">
            <p className="text-[11px] font-semibold text-[var(--vl-ink-secondary)]">Transport Δ</p>
            <div className="mt-1">
              <Badge variant={deltaBadgeVariant(comparison.transportCostDelta, true)} size="sm">
                {formatSignedDelta(comparison.transportCostDelta)}
              </Badge>
            </div>
            <p className="mt-1 font-mono text-[11px] text-[var(--vl-ink-muted)]">
              {formatNumber(comparison.previousTransportCost)} →{" "}
              {formatNumber(comparison.currentTransportCost)}
            </p>
          </div>

          <div className="rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-2.5">
            <p className="text-[11px] font-semibold text-[var(--vl-ink-secondary)]">Sub Cost Δ</p>
            <div className="mt-1">
              <Badge variant={deltaBadgeVariant(comparison.substitutionCostDelta, true)} size="sm">
                {formatSignedDelta(comparison.substitutionCostDelta)}
              </Badge>
            </div>
            <p className="mt-1 font-mono text-[11px] text-[var(--vl-ink-muted)]">
              {formatNumber(comparison.previousSubstitutionCost)} →{" "}
              {formatNumber(comparison.currentSubstitutionCost)}
            </p>
          </div>

          <div className="rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-2.5">
            <p className="text-[11px] font-semibold text-[var(--vl-ink-secondary)]">Objective Δ</p>
            <div className="mt-1">
              <Badge
                variant={deltaBadgeVariant(comparison.objectiveDelta, true)}
                size="sm"
                data-testid="delta-objective"
              >
                {formatSignedDelta(comparison.objectiveDelta)}
              </Badge>
            </div>
            <p className="mt-1 font-mono text-[11px] text-[var(--vl-ink-muted)]">
              {formatNumber(comparison.previousObjective)} →{" "}
              {formatNumber(comparison.currentObjective)}
            </p>
          </div>
        </div>

        <Table caption="Hospital-level before and after comparison" containerClassName="relative">
          <TableHead>
            <TableRow>
              <TableHeaderCell className="px-2.5 py-2">Hospital</TableHeaderCell>
              <TableHeaderCell align="right" className="px-2 py-2 text-right">
                Unmet (Before → After)
              </TableHeaderCell>
              <TableHeaderCell align="right" className="px-2 py-2 text-right">
                Unmet Δ
              </TableHeaderCell>
              <TableHeaderCell align="right" className="px-2 py-2 text-right">
                Recv Δ
              </TableHeaderCell>
              <TableHeaderCell align="right" className="px-2.5 py-2 text-right">
                Sent Δ
              </TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {comparison.hospitalDeltas.map((h) => (
              <TableRow key={h.hospitalId}>
                <TableCell className="px-2.5 py-2 whitespace-nowrap">
                  <span className="font-mono font-semibold">{h.hospitalId}</span> · {h.hospitalName}
                </TableCell>
                <TableCell align="right" className="px-2 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                  {h.previousUnmet}u → {h.currentUnmet}u
                </TableCell>
                <TableCell align="right" className="px-2 py-2 text-right font-mono tabular-nums">
                  <Badge variant={deltaBadgeVariant(h.unmetDelta, true)} size="sm">
                    {formatSignedDelta(h.unmetDelta, "u")}
                  </Badge>
                </TableCell>
                <TableCell align="right" className="px-2 py-2 text-right font-mono tabular-nums">
                  {formatSignedDelta(h.receivedDelta, "u")}
                </TableCell>
                <TableCell align="right" className="px-2.5 py-2 text-right font-mono tabular-nums">
                  {formatSignedDelta(h.sentDelta, "u")}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
