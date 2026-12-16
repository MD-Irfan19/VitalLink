import type { ClearMechanismCode } from "@/api/types";
import { Badge, ToggleGroup } from "@/design/primitives";
import { CLEAR_MECHANISMS, MECHANISM_METADATA } from "../utils/scenarioPresentation";

export interface MechanismSelectorProps {
  value: ClearMechanismCode;
  onChange: (mechanism: ClearMechanismCode) => void;
}

export function MechanismSelector({ value, onChange }: MechanismSelectorProps) {
  const meta = MECHANISM_METADATA[value];

  const options = CLEAR_MECHANISMS.map((code) => ({
    value: code,
    label: code,
  }));

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--vl-ink-secondary)]">
          Access Mechanism
        </span>
        <Badge variant={value === "M0" ? "neutral" : "accent"} size="sm">
          {meta.shortLabel}
        </Badge>
      </div>

      <ToggleGroup
        ariaLabel="Access mechanism"
        options={options}
        value={value}
        onValueChange={onChange}
        size="sm"
        className="w-full max-w-full flex-wrap justify-between"
      />

      <div className="rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] px-3 py-2 text-xs">
        <p className="font-semibold text-[var(--vl-ink-primary)]">{meta.name}</p>
        <p className="mt-0.5 leading-relaxed text-[var(--vl-ink-secondary)]">{meta.summary}</p>
        <p className="mt-1 font-mono text-[11px] text-[var(--vl-ink-secondary)]">
          Cap rule: {meta.capRule}
        </p>
      </div>
    </div>
  );
}
