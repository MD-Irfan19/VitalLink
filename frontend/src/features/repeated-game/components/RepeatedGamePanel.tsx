import { useEffect, useId, useMemo, useState } from "react";
import { AlertTriangle, BookOpen, CheckCircle2, Infinity as InfinityIcon, ShieldAlert } from "lucide-react";

import type { PublishedBundle } from "@/api/types";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Divider,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from "@/design/primitives";
import { formatNumber } from "@/features/results/utils/resultsPresentation";
import {
  TEACHING_PRISONERS_DILEMMA_EXAMPLE,
  evaluateDiscountSustainability,
  groupRepeatedGamePunishments,
} from "../utils/repeatedGamePresentation";
import { GrimTriggerDiagram } from "./GrimTriggerDiagram";

export interface RepeatedGamePanelProps {
  published: PublishedBundle;
  configuredDiscountFactor: number | null;
}

const TARGET_LABELS: Readonly<Record<string, string>> = {
  full_sharing: "Full Sharing Target a^C = (1, …, 1)",
  social_optimum: "M3-opt Social Optimum Target a^C = a^SO",
};

export function RepeatedGamePanel({
  published,
  configuredDiscountFactor,
}: RepeatedGamePanelProps) {
  const sliderId = useId();
  const teachingSliderId = useId();

  const grouped = useMemo(() => groupRepeatedGamePunishments(published), [published]);

  const [selectedMechanism, setSelectedMechanism] = useState<string>(
    () => grouped.mechanisms[0] ?? "M1",
  );
  const [selectedTarget, setSelectedTarget] = useState<string>(
    () => grouped.targets[0] ?? "full_sharing",
  );
  const [selectedPunishment, setSelectedPunishment] = useState<string>("");

  const [publishedDelta, setPublishedDelta] = useState<number>(() =>
    configuredDiscountFactor !== null &&
    configuredDiscountFactor >= 0 &&
    configuredDiscountFactor <= 1
      ? configuredDiscountFactor
      : 0.85,
  );
  const [teachingDelta, setTeachingDelta] = useState<number>(0.35);

  useEffect(() => {
    if (
      configuredDiscountFactor !== null &&
      configuredDiscountFactor >= 0 &&
      configuredDiscountFactor <= 1
    ) {
      setPublishedDelta(configuredDiscountFactor);
    }
  }, [published.run_id, configuredDiscountFactor]);

  const effectiveMechanism = grouped.mechanisms.includes(selectedMechanism)
    ? selectedMechanism
    : (grouped.mechanisms[0] ?? "M1");

  const effectiveTarget = grouped.targets.includes(selectedTarget)
    ? selectedTarget
    : (grouped.targets[0] ?? "full_sharing");

  const matchingGroups = useMemo(
    () =>
      grouped.groups.filter(
        (g) => g.mechanism === effectiveMechanism && g.targetChoice === effectiveTarget,
      ),
    [grouped.groups, effectiveMechanism, effectiveTarget],
  );

  const activeGroup = useMemo(
    () =>
      matchingGroups.find((g) => g.punishmentProfile === selectedPunishment) ??
      matchingGroups.find((g) => g.allHospitalsValid) ??
      matchingGroups[0] ??
      null,
    [matchingGroups, selectedPunishment],
  );

  const publishedHasNoEquilibria =
    Array.isArray(published.repeated_game) &&
    published.repeated_game.length === 0 &&
    published.experiments.includes("E6");

  const sustainabilityStatus = activeGroup
    ? evaluateDiscountSustainability(
        publishedDelta,
        activeGroup.systemThreshold,
        activeGroup.allHospitalsValid,
      )
    : "inapplicable";

  const teachingStatus = evaluateDiscountSustainability(
    teachingDelta,
    TEACHING_PRISONERS_DILEMMA_EXAMPLE.threshold,
    true,
  );

  const thresholdMarkerPct =
    activeGroup && activeGroup.systemThreshold !== null
      ? Math.max(0, Math.min(100, activeGroup.systemThreshold * 100))
      : null;

  return (
    <div className="space-y-6" data-testid="repeated-game-panel">
      {/* 1. Published Repeated-Game Analysis from Artifact */}
      <Card variant="default" data-testid="published-repeated-game-card">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <InfinityIcon className="h-4 w-4 text-[var(--vl-brand-crimson-text)]" aria-hidden="true" />
                <span>Published Repeated-Game Analysis (Model 4 Grim Trigger)</span>
              </CardTitle>
              <CardDescription>
                Sourced directly from <code className="font-mono">repeated_game.parquet</code> in bundle{" "}
                <code className="font-mono">{published.run_id}</code>. Uses documented sucker payoff{" "}
                <code className="font-mono">u_sucker = EU_i(1, (0,…,0)_-i)</code> separately from pure-strategy security payoff <code className="font-mono">u_security</code>.
              </CardDescription>
            </div>

            {activeGroup ? (
              <Badge
                variant={activeGroup.allHospitalsValid ? "success" : "warning"}
                size="sm"
                data-testid="published-validity-badge"
              >
                {activeGroup.validityLabel}
              </Badge>
            ) : (
              <Badge
                variant={publishedHasNoEquilibria ? "warning" : "neutral"}
                size="sm"
                data-testid="published-validity-badge"
              >
                {publishedHasNoEquilibria
                  ? "No applicable pure punishment equilibrium"
                  : "Unavailable data"}
              </Badge>
            )}
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          {grouped.groups.length === 0 ? (
            <div
              data-testid="published-repeated-empty"
              className="rounded-[var(--vl-radius-sm)] border border-[var(--vl-warning-border)] bg-[var(--vl-warning-bg)] p-4 text-xs text-[var(--vl-warning-fg)]"
            >
              {publishedHasNoEquilibria
                ? "E6 (Repeated Game) ran for this bundle, but zero stage-game pure Nash punishment equilibria existed. Grim Trigger cannot establish a valid punishment threshold."
                : "No repeated-game records are present in this published bundle (E6 was not executed or no repeated-game rows were published)."}
            </div>
          ) : (
            <>
              {/* Selectors */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Select
                  label="Access Mechanism"
                  value={effectiveMechanism}
                  onChange={(e) => setSelectedMechanism(e.target.value)}
                  options={grouped.mechanisms.map((m) => ({ value: m, label: m }))}
                  data-testid="repeated-mechanism-select"
                />

                <Select
                  label="Cooperation Target Profile (a^C)"
                  value={effectiveTarget}
                  onChange={(e) => setSelectedTarget(e.target.value)}
                  options={grouped.targets.map((t) => ({
                    value: t,
                    label: TARGET_LABELS[t] ?? t,
                  }))}
                  data-testid="repeated-target-select"
                />

                <Select
                  label="Stage-Nash Punishment Profile (a^P)"
                  value={activeGroup?.punishmentProfile ?? ""}
                  onChange={(e) => setSelectedPunishment(e.target.value)}
                  options={matchingGroups.map((g) => ({
                    value: g.punishmentProfile,
                    label: `(${g.punishmentProfile}) · ${g.validityLabel}`,
                  }))}
                  data-testid="repeated-punishment-select"
                />
              </div>

              {/* Validity Summary Banner */}
              {activeGroup && (
                <div
                  role="status"
                  data-testid="repeated-validity-reason"
                  className={`flex items-start gap-2.5 rounded-[var(--vl-radius-sm)] border px-3.5 py-2.5 text-xs ${
                    activeGroup.allHospitalsValid
                      ? "border-[var(--vl-success-border)] bg-[var(--vl-success-bg)] text-[var(--vl-success-fg)]"
                      : "border-[var(--vl-warning-border)] bg-[var(--vl-warning-bg)] text-[var(--vl-warning-fg)]"
                  }`}
                >
                  {activeGroup.allHospitalsValid ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  <div className="space-y-1">
                    <p className="font-semibold">
                      {activeGroup.validityLabel} — Target:{" "}
                      <code className="font-mono">{activeGroup.targetChoice}</code> · Punishment:{" "}
                      <code className="font-mono">({activeGroup.punishmentProfile})</code>
                    </p>
                    <p>{activeGroup.validityReason}</p>
                  </div>
                </div>
              )}

              {/* Controlled Published Discount-Factor Slider */}
              {activeGroup && (
                <div
                  className="rounded-[var(--vl-radius-md)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-4 space-y-3"
                  data-testid="published-delta-slider-box"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <label
                        htmlFor={sliderId}
                        className="text-xs font-semibold text-[var(--vl-ink-primary)]"
                      >
                        Discount Factor δ Sensitivity Check (0 ≤ δ ≤ 1)
                      </label>
                      <p className="text-[11px] text-[var(--vl-ink-secondary)]">
                        Grim Trigger sustains cooperation when δ ≥ δ* against a valid published threshold.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="neutral" size="sm">
                        Current δ = <span className="ml-1 font-mono">{publishedDelta.toFixed(2)}</span>
                      </Badge>
                      <Badge variant="info" size="sm" data-testid="published-threshold-readout">
                        Published δ* ={" "}
                        <span className="ml-1 font-mono">
                          {activeGroup.systemThreshold !== null
                            ? formatNumber(activeGroup.systemThreshold, 4)
                            : "Unavailable"}
                        </span>
                      </Badge>
                      {sustainabilityStatus === "sustainable" && (
                        <Badge variant="success" size="sm" data-testid="published-sustainability-badge">
                          Cooperation Sustainable (δ ≥ δ*)
                        </Badge>
                      )}
                      {sustainabilityStatus === "unsustainable" && (
                        <Badge variant="danger" size="sm" data-testid="published-sustainability-badge">
                          Cooperation Not Sustainable (δ &lt; δ*)
                        </Badge>
                      )}
                      {sustainabilityStatus === "inapplicable" && (
                        <Badge variant="warning" size="sm" data-testid="published-sustainability-badge">
                          Slider Inapplicable (Invalid / Undefined δ*)
                        </Badge>
                      )}
                    </div>
                  </div>

                  <div className="relative pt-4 pb-1">
                    {thresholdMarkerPct !== null && (
                      <div
                        className="pointer-events-none absolute top-0 flex -translate-x-1/2 flex-col items-center"
                        style={{ left: `${thresholdMarkerPct}%` }}
                        data-testid="published-threshold-marker"
                      >
                        <span className="rounded bg-[var(--vl-brand-crimson)] px-1 py-0.5 font-mono text-[10px] font-semibold text-white">
                          δ*={formatNumber(activeGroup.systemThreshold, 3)}
                        </span>
                        <span className="h-2.5 w-0.5 bg-[var(--vl-brand-crimson)]" aria-hidden="true" />
                      </div>
                    )}
                    <input
                      id={sliderId}
                      type="range"
                      min={0}
                      max={1}
                      step={0.01}
                      value={publishedDelta}
                      disabled={sustainabilityStatus === "inapplicable"}
                      onChange={(e) => setPublishedDelta(Number(e.target.value))}
                      aria-label="Published experiment discount factor delta"
                      data-testid="published-delta-slider"
                      className="h-2 w-full cursor-pointer accent-[var(--vl-brand-crimson)] disabled:cursor-not-allowed disabled:opacity-50"
                    />
                    <div className="mt-1 flex justify-between font-mono text-[10px] text-[var(--vl-ink-muted)]">
                      <span>0.00</span>
                      <span>0.50</span>
                      <span>1.00</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Per-Hospital Published Payoff Quadruples & Threshold Table */}
              {activeGroup && (
                <div className="overflow-x-auto rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)]">
                  <Table data-testid="published-repeated-table">
                    <TableHead>
                      <TableRow>
                        <TableHeaderCell>Hospital</TableHeaderCell>
                        <TableHeaderCell align="right">u_C (Coop)</TableHeaderCell>
                        <TableHeaderCell align="right">u_T (Temptation)</TableHeaderCell>
                        <TableHeaderCell align="right">u_P (Punish)</TableHeaderCell>
                        <TableHeaderCell align="right">u_sucker (Share vs 0)</TableHeaderCell>
                        <TableHeaderCell align="right">u_security (Maxmin)</TableHeaderCell>
                        <TableHeaderCell align="right">Hospital δ_i* (95% CI)</TableHeaderCell>
                        <TableHeaderCell align="right">PD Rate / Def Rate</TableHeaderCell>
                        <TableHeaderCell>Valid</TableHeaderCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {activeGroup.hospitals.map((h) => (
                        <TableRow key={h.hospital} data-testid={`repeated-row-${h.hospital}`}>
                          <TableCell className="font-mono text-xs font-semibold">
                            {h.hospital}
                          </TableCell>
                          <TableCell align="right" className="font-mono text-xs tabular-nums">
                            {formatNumber(h.uC, 2)}
                          </TableCell>
                          <TableCell align="right" className="font-mono text-xs tabular-nums">
                            {formatNumber(h.uT, 2)}
                          </TableCell>
                          <TableCell align="right" className="font-mono text-xs tabular-nums">
                            {formatNumber(h.uP, 2)}
                          </TableCell>
                          <TableCell align="right" className="font-mono text-xs tabular-nums">
                            {formatNumber(h.uSucker, 2)}
                          </TableCell>
                          <TableCell align="right" className="font-mono text-xs tabular-nums text-[var(--vl-ink-secondary)]">
                            {formatNumber(h.uSecurity, 2)}
                          </TableCell>
                          <TableCell align="right" className="font-mono text-xs font-semibold tabular-nums">
                            {h.deltaStar !== null ? (
                              <span>
                                {formatNumber(h.deltaStar, 4)}
                                {h.ciStatus === "estimated" &&
                                h.deltaStarCiLow !== null &&
                                h.deltaStarCiHigh !== null
                                  ? ` [${formatNumber(h.deltaStarCiLow, 3)}, ${formatNumber(h.deltaStarCiHigh, 3)}]`
                                  : ""}
                              </span>
                            ) : (
                              <span className="font-normal text-[var(--vl-ink-muted)]">Unavailable</span>
                            )}
                          </TableCell>
                          <TableCell align="right" className="font-mono text-xs tabular-nums">
                            {h.pdValidRate !== null ? `${formatNumber(h.pdValidRate * 100, 0)}%` : "—"} /{" "}
                            {h.thresholdDefinedRate !== null
                              ? `${formatNumber(h.thresholdDefinedRate * 100, 0)}%`
                              : "—"}
                          </TableCell>
                          <TableCell>
                            <Badge variant={h.valid ? "success" : "danger"} size="sm">
                              {h.valid ? "Valid" : "Invalid"}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <Divider label="Illustrative Pedagogy & Automaton Reference" />

      {/* 2. Isolated Teaching Example (u_T=10, u_C=8, u_P=5 -> delta*=0.4) */}
      <Card variant="elevated" data-testid="teaching-example-card">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-[var(--vl-brand-crimson-text)]" aria-hidden="true" />
                <span>{TEACHING_PRISONERS_DILEMMA_EXAMPLE.title}</span>
              </CardTitle>
              <CardDescription>{TEACHING_PRISONERS_DILEMMA_EXAMPLE.disclaimer}</CardDescription>
            </div>
            <Badge variant="warning" size="sm">
              <ShieldAlert className="mr-1 inline h-3 w-3" aria-hidden="true" />
              Pedagogical Example (Not Empirical Result)
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-2.5">
              <p className="text-[11px] font-semibold text-[var(--vl-ink-secondary)]">Temptation (u_T)</p>
              <p className="mt-0.5 font-mono text-base font-semibold text-[var(--vl-ink-primary)]">
                {TEACHING_PRISONERS_DILEMMA_EXAMPLE.uT}
              </p>
            </div>
            <div className="rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-2.5">
              <p className="text-[11px] font-semibold text-[var(--vl-ink-secondary)]">Cooperation (u_C)</p>
              <p className="mt-0.5 font-mono text-base font-semibold text-[var(--vl-ink-primary)]">
                {TEACHING_PRISONERS_DILEMMA_EXAMPLE.uC}
              </p>
            </div>
            <div className="rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-2.5">
              <p className="text-[11px] font-semibold text-[var(--vl-ink-secondary)]">Punishment (u_P)</p>
              <p className="mt-0.5 font-mono text-base font-semibold text-[var(--vl-ink-primary)]">
                {TEACHING_PRISONERS_DILEMMA_EXAMPLE.uP}
              </p>
            </div>
            <div className="rounded-[var(--vl-radius-sm)] border border-[var(--vl-brand-crimson)]/40 bg-[var(--vl-bg-accent-subtle)] p-2.5">
              <p className="text-[11px] font-semibold text-[var(--vl-brand-crimson-text)]">
                Threshold (δ*)
              </p>
              <p
                className="mt-0.5 font-mono text-base font-semibold text-[var(--vl-brand-crimson-text)]"
                data-testid="teaching-threshold-value"
              >
                0.4
              </p>
            </div>
          </div>

          <p className="font-mono text-xs text-[var(--vl-ink-secondary)]">
            {TEACHING_PRISONERS_DILEMMA_EXAMPLE.formula} = <strong>0.4</strong> (u_sucker ={" "}
            {TEACHING_PRISONERS_DILEMMA_EXAMPLE.uSucker})
          </p>

          <div className="rounded-[var(--vl-radius-md)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor={teachingSliderId}
                className="text-xs font-semibold text-[var(--vl-ink-primary)]"
              >
                Interactive Teaching δ Slider (Test Condition δ ≥ 0.4)
              </label>

              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="neutral" size="sm" data-testid="teaching-delta-readout">
                  δ = <span className="ml-1 font-mono">{teachingDelta.toFixed(2)}</span>
                </Badge>
                <Badge variant="info" size="sm">
                  δ* = <span className="ml-1 font-mono">0.4</span>
                </Badge>
                <Badge
                  variant={teachingStatus === "sustainable" ? "success" : "danger"}
                  size="sm"
                  data-testid="teaching-sustainability-badge"
                >
                  {teachingStatus === "sustainable"
                    ? "Sustainable (δ ≥ 0.4)"
                    : "Not sustainable (δ < 0.4)"}
                </Badge>
              </div>
            </div>

            <div className="relative pt-4 pb-1">
              <div
                className="pointer-events-none absolute top-0 flex -translate-x-1/2 flex-col items-center"
                style={{ left: "40%" }}
              >
                <span className="rounded bg-[var(--vl-brand-crimson)] px-1 py-0.5 font-mono text-[10px] font-semibold text-white">
                  δ*=0.4
                </span>
                <span className="h-2.5 w-0.5 bg-[var(--vl-brand-crimson)]" aria-hidden="true" />
              </div>
              <input
                id={teachingSliderId}
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={teachingDelta}
                onChange={(e) => setTeachingDelta(Number(e.target.value))}
                aria-label="Teaching example discount factor delta"
                data-testid="teaching-delta-slider"
                className="h-2 w-full cursor-pointer accent-[var(--vl-brand-crimson)]"
              />
              <div className="mt-1 flex justify-between font-mono text-[10px] text-[var(--vl-ink-muted)]">
                <span>0.00</span>
                <span>0.40</span>
                <span>1.00</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 3. Grim Trigger State-Machine Diagram */}
      <GrimTriggerDiagram />
    </div>
  );
}
