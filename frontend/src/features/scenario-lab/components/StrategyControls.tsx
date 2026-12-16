import type { ClearMechanismCode, HospitalConfig, SharingLevel } from "@/api/types";
import { Badge, Button, ToggleGroup } from "@/design/primitives";
import { SHARING_LEVELS, normalizeSharingLevel } from "../utils/scenarioPresentation";

export interface StrategyControlsProps {
  hospitals: readonly HospitalConfig[];
  profile: Readonly<Record<string, number>>;
  mechanism: ClearMechanismCode;
  selectedHospitalId: string | null;
  onChangeHospitalSharing: (hospitalId: string, level: SharingLevel) => void;
  onSetAllSharing: (level: SharingLevel) => void;
  onSelectHospital: (hospitalId: string) => void;
}

const SHARING_OPTIONS = SHARING_LEVELS.map((level) => ({
  value: level,
  label: level === 0.5 ? "0.5" : String(level),
}));

export function StrategyControls({
  hospitals,
  profile,
  mechanism,
  selectedHospitalId,
  onChangeHospitalSharing,
  onSetAllSharing,
  onSelectHospital,
}: StrategyControlsProps) {
  const isM0 = mechanism === "M0";

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--vl-ink-secondary)]">
          Sharing Commitments (a_i)
        </span>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onSetAllSharing(0)}
            data-testid="share-all-0"
          >
            All 0
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onSetAllSharing(0.5)}
            data-testid="share-all-0.5"
          >
            All 0.5
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onSetAllSharing(1)}
            data-testid="share-all-1"
          >
            All 1
          </Button>
        </div>
      </div>

      {isM0 && (
        <p className="rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] px-2.5 py-1.5 text-xs text-[var(--vl-ink-secondary)]">
          M0 disables all exports and inflows regardless of submitted strategy commitments.
        </p>
      )}

      <div className="flex flex-col gap-2">
        {hospitals.map((hospital) => {
          const currentLevel = normalizeSharingLevel(profile[hospital.id]);
          const isSelected = selectedHospitalId === hospital.id;

          return (
            <div
              key={hospital.id}
              data-testid={`strategy-row-${hospital.id}`}
              className={`flex flex-wrap items-center justify-between gap-2 rounded-[var(--vl-radius-sm)] border px-3 py-2 transition-colors ${
                isSelected
                  ? "border-[var(--vl-brand-crimson)] bg-[var(--vl-bg-accent-subtle)]"
                  : "border-[var(--vl-border)] bg-[var(--vl-bg-surface)]"
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectHospital(hospital.id)}
                className="flex min-w-0 flex-1 items-center gap-2 bg-transparent text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--vl-focus-ring)] rounded-[var(--vl-radius-sm)]"
              >
                <Badge variant={isSelected ? "accent" : "neutral"} size="sm">
                  {hospital.id}
                </Badge>
                <span className="truncate text-sm font-medium text-[var(--vl-ink-primary)]">
                  {hospital.name || hospital.id}
                </span>
              </button>

              <ToggleGroup
                ariaLabel={`Sharing commitment for ${hospital.name || hospital.id}`}
                options={SHARING_OPTIONS}
                value={currentLevel}
                onValueChange={(nextLevel) => onChangeHospitalSharing(hospital.id, nextLevel)}
                size="sm"
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
