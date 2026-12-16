import { memo, useState } from "react";
import { Check, Minus } from "lucide-react";

import type {
  BloodGroupCode,
  CompatDerivationRecord,
  CompatResponse,
} from "@/api/types";
import { cn } from "@/lib/cn";
import {
  CANONICAL_BLOOD_GROUPS,
  formatAntigenSet,
  formatBloodGroupLabel,
  pairKey,
} from "../utils/compatibilityPresentation";

export interface SelectedPair {
  donor: BloodGroupCode;
  recipient: BloodGroupCode;
}

interface MatrixCellProps {
  donor: BloodGroupCode;
  recipient: BloodGroupCode;
  compatible: boolean;
  penalty: number | null;
  isSelected: boolean;
  isCrossHighlighted: boolean;
  onSelect: (donor: BloodGroupCode, recipient: BloodGroupCode) => void;
  onInspect: (donor: BloodGroupCode, recipient: BloodGroupCode) => void;
  onLeave: () => void;
}

const MatrixCellButton = memo(function MatrixCellButton({
  donor,
  recipient,
  compatible,
  penalty,
  isSelected,
  isCrossHighlighted,
  onSelect,
  onInspect,
  onLeave,
}: MatrixCellProps) {
  const donorLabel = formatBloodGroupLabel(donor);
  const recipientLabel = formatBloodGroupLabel(recipient);
  const statusText = compatible ? "Compatible" : "Incompatible";
  const penaltyNote =
    compatible && penalty !== null ? `, substitution penalty ${penalty} at kappa=1` : "";

  return (
    <td className="p-1 text-center align-middle">
      <button
        type="button"
        data-testid={`compat-cell-${donor}-${recipient}`}
        data-compatible={compatible ? "true" : "false"}
        aria-pressed={isSelected}
        aria-label={`Donor ${donorLabel} to recipient ${recipientLabel}: ${statusText}${penaltyNote}`}
        onClick={() => onSelect(donor, recipient)}
        onMouseEnter={() => onInspect(donor, recipient)}
        onMouseLeave={onLeave}
        onFocus={() => onInspect(donor, recipient)}
        onBlur={onLeave}
        className={cn(
          "group relative flex h-10 w-full min-w-[2.6rem] flex-col items-center justify-center rounded-[var(--vl-radius-sm)] border text-xs font-medium tabular-nums cursor-pointer",
          "transition-[background-color,border-color,box-shadow,color] duration-[var(--vl-transition-fast)]",
          "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--vl-focus-ring)]",
          compatible
            ? "border-[color-mix(in_srgb,var(--vl-brand-crimson)_30%,transparent)] bg-[var(--vl-bg-accent)] text-[var(--vl-brand-crimson-text)] hover:border-[var(--vl-brand-crimson)]"
            : "border-[var(--vl-border)] bg-[var(--vl-bg-subtle)]/70 text-[var(--vl-ink-muted)] hover:border-[var(--vl-border-strong)]",
          isCrossHighlighted &&
            !isSelected &&
            (compatible
              ? "ring-1 ring-[color-mix(in_srgb,var(--vl-brand-crimson)_50%,transparent)]"
              : "bg-[var(--vl-bg-subtle)]"),
          isSelected &&
            "ring-2 ring-[var(--vl-brand-crimson)] border-[var(--vl-brand-crimson)] shadow-[var(--vl-shadow-xs)] font-semibold",
        )}
      >
        {compatible ? (
          <>
            <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="text-[10px] leading-none opacity-85">
              {penalty === 0 ? "p=0" : `p=${penalty ?? ""}`}
            </span>
          </>
        ) : (
          <Minus className="h-3.5 w-3.5 shrink-0 opacity-65" aria-hidden="true" />
        )}
        <span className="sr-only">{statusText}</span>
      </button>
    </td>
  );
});

export interface CompatibilityMatrixProps {
  data: CompatResponse;
  derivationIndex: ReadonlyMap<string, CompatDerivationRecord>;
  selectedPair: SelectedPair;
  onSelectPair: (donor: BloodGroupCode, recipient: BloodGroupCode) => void;
}

export const CompatibilityMatrix = memo(function CompatibilityMatrix({
  data,
  derivationIndex,
  selectedPair,
  onSelectPair,
}: CompatibilityMatrixProps) {
  const [inspectedPair, setInspectedPair] = useState<SelectedPair | null>(null);

  const activeHover = inspectedPair ?? selectedPair;
  const activeHoverTrace = derivationIndex.get(
    pairKey(activeHover.donor, activeHover.recipient),
  );

  return (
    <div className="min-w-0 space-y-3">
      <div className="relative w-full overflow-x-auto rounded-[var(--vl-radius-lg)] border border-[var(--vl-border)] bg-[var(--vl-bg-surface)]">
        <table
          data-testid="compatibility-matrix"
          className="w-full min-w-[32rem] border-collapse text-xs"
        >
          <caption className="sr-only">
            8 by 8 ABO and Rh PRBC blood compatibility matrix. Rows are donor blood groups and
            columns are recipient blood groups.
          </caption>
          <thead>
            <tr className="border-b border-[var(--vl-border)] bg-[var(--vl-bg-subtle)]">
              <th
                scope="col"
                className="sticky left-0 z-20 border-r border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] px-2.5 py-2 text-left text-[10px] font-semibold uppercase tracking-[0.04em] text-[var(--vl-ink-secondary)]"
              >
                Donor ↓ / Recip →
              </th>
              {CANONICAL_BLOOD_GROUPS.map((recipient) => {
                const isColActive =
                  activeHover.recipient === recipient || selectedPair.recipient === recipient;
                return (
                  <th
                    key={recipient}
                    scope="col"
                    className={cn(
                      "px-1 py-2 text-center font-mono text-xs font-semibold transition-colors duration-[var(--vl-transition-fast)]",
                      isColActive
                        ? "bg-[var(--vl-bg-accent)] text-[var(--vl-brand-crimson-text)]"
                        : "text-[var(--vl-ink-primary)]",
                    )}
                  >
                    <div>{formatBloodGroupLabel(recipient)}</div>
                    <div className="text-[10px] font-normal text-[var(--vl-ink-muted)]">
                      {formatAntigenSet(data.antigens[recipient] ?? [])}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--vl-divider)]">
            {CANONICAL_BLOOD_GROUPS.map((donor) => {
              const isRowActive = activeHover.donor === donor || selectedPair.donor === donor;
              return (
                <tr key={donor}>
                  <th
                    scope="row"
                    className={cn(
                      "sticky left-0 z-10 border-r border-[var(--vl-border)] px-2.5 py-1.5 text-left font-mono text-xs font-semibold whitespace-nowrap transition-colors duration-[var(--vl-transition-fast)]",
                      isRowActive
                        ? "bg-[var(--vl-bg-accent)] text-[var(--vl-brand-crimson-text)]"
                        : "bg-[var(--vl-bg-surface)] text-[var(--vl-ink-primary)]",
                    )}
                  >
                    <span>{formatBloodGroupLabel(donor)}</span>{" "}
                    <span className="font-sans text-[10px] font-normal text-[var(--vl-ink-muted)]">
                      {formatAntigenSet(data.antigens[donor] ?? [])}
                    </span>
                  </th>

                  {CANONICAL_BLOOD_GROUPS.map((recipient) => {
                    const trace = derivationIndex.get(pairKey(donor, recipient));
                    const isCompatible = Boolean(
                      trace ? trace.compatible : data.matrix[donor]?.[recipient],
                    );
                    const isSelected =
                      selectedPair.donor === donor && selectedPair.recipient === recipient;
                    const isCrossHighlighted =
                      inspectedPair !== null &&
                      (inspectedPair.donor === donor || inspectedPair.recipient === recipient);

                    return (
                      <MatrixCellButton
                        key={`${donor}-${recipient}`}
                        donor={donor}
                        recipient={recipient}
                        compatible={isCompatible}
                        penalty={trace?.penalty_kappa_1 ?? null}
                        isSelected={isSelected}
                        isCrossHighlighted={isCrossHighlighted}
                        onSelect={onSelectPair}
                        onInspect={(d, r) => setInspectedPair({ donor: d, recipient: r })}
                        onLeave={() => setInspectedPair(null)}
                      />
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Placed below the matrix so hover/focus text changes never shift cell coordinates mid-click */}
      <div
        aria-live="polite"
        className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--vl-radius-md)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] px-3.5 py-2 text-xs"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-[var(--vl-ink-primary)]">
            {inspectedPair ? "Inspecting:" : "Selected:"}{" "}
            <span className="font-mono">
              {formatBloodGroupLabel(activeHover.donor)} →{" "}
              {formatBloodGroupLabel(activeHover.recipient)}
            </span>
          </span>
          {activeHoverTrace && (
            <span className="text-[var(--vl-ink-secondary)]">
              {activeHoverTrace.compatible
                ? `Compatible (${formatAntigenSet(activeHoverTrace.donor_antigens)} ⊆ ${formatAntigenSet(activeHoverTrace.recipient_antigens)}, p=${activeHoverTrace.penalty_kappa_1 ?? 0})`
                : `Incompatible (missing ${formatAntigenSet(activeHoverTrace.missing_antigens)})`}
            </span>
          )}
        </div>
        <span className="text-[11px] text-[var(--vl-ink-muted)]">
          Rows = donor (g) · Columns = recipient (r)
        </span>
      </div>
    </div>
  );
});
