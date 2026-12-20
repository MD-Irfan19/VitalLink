import { RotateCcw } from "lucide-react";

import type { DemoPreset } from "@/api/types";
import { Badge, Button, Select } from "@/design/primitives";

export interface ScenarioPresetSelectorProps {
  presets: readonly DemoPreset[];
  activePresetId: string | null;
  isCustomEdited: boolean;
  onSelectPreset: (presetId: string) => void;
  onResetPreset: () => void;
}

export function ScenarioPresetSelector({
  presets,
  activePresetId,
  isCustomEdited,
  onSelectPreset,
  onResetPreset,
}: ScenarioPresetSelectorProps) {
  const activePreset = presets.find((p) => p.id === activePresetId);
  const selectValue = activePresetId ?? (presets.length > 0 ? "__custom_game__" : "");
  const options = [
    ...(activePresetId === null
      ? [{ value: "__custom_game__", label: "Imported from Game Explorer (Custom)" }]
      : []),
    ...presets.map((preset) => ({
      value: preset.id,
      label: preset.name,
    })),
  ];

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--vl-ink-secondary)]">
          Scenario Preset
        </span>
        {isCustomEdited ? (
          <Badge variant="warning" size="sm">
            Custom modified
          </Badge>
        ) : (
          <Badge variant="neutral" size="sm">
            Canonical preset
          </Badge>
        )}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <div className="min-w-0 flex-1">
          <Select
            label="Loaded benchmark preset"
            aria-label="Scenario preset"
            value={selectValue}
            options={options}
            disabled={presets.length === 0 && activePresetId !== null}
            onChange={(e) => {
              if (e.target.value !== "__custom_game__") {
                onSelectPreset(e.target.value);
              }
            }}
            data-testid="preset-selector"
          />
        </div>
        <Button
          type="button"
          variant="secondary"
          size="md"
          disabled={!isCustomEdited || presets.length === 0}
          onClick={onResetPreset}
          leftIcon={<RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />}
          data-testid="reset-preset-btn"
        >
          Reset
        </Button>
      </div>

      {activePreset && (
        <p className="text-xs leading-relaxed text-[var(--vl-ink-secondary)]">
          {activePreset.description}
        </p>
      )}
    </div>
  );
}
