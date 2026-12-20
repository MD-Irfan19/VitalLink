import { RefreshCw } from "lucide-react";

import type { GameMechanismCode, GameSolveRequest } from "@/api/types";
import { Badge, Button, Card, CardContent, Select, ToggleGroup } from "@/design/primitives";
import {
  GAME_SCENARIO_PRESETS,
  type GameScenarioPresetId,
} from "../utils/baselineGameConfigs";

export interface GameConfigBarProps {
  mechanism: GameMechanismCode;
  presetId: GameScenarioPresetId;
  hasLabDraft: boolean;
  activeRequest: GameSolveRequest | null;
  isFetching: boolean;
  onChangeMechanism: (mechanism: GameMechanismCode) => void;
  onChangePreset: (presetId: GameScenarioPresetId) => void;
  onSolveNow: () => void;
}

const MECHANISM_OPTIONS: ReadonlyArray<{ value: GameMechanismCode; label: string }> = [
  { value: "M1", label: "M1 · Open Access" },
  { value: "M2", label: "M2 · Reciprocity" },
];

export function GameConfigBar({
  mechanism,
  presetId,
  hasLabDraft,
  activeRequest,
  isFetching,
  onChangeMechanism,
  onChangePreset,
  onSolveNow,
}: GameConfigBarProps) {
  const presetMeta = GAME_SCENARIO_PRESETS.find((p) => p.id === presetId);
  const presetOptions = GAME_SCENARIO_PRESETS.map((p) => ({
    value: p.id,
    label: p.label,
    disabled: p.id === "lab_draft" && !hasLabDraft,
  }));

  return (
    <Card variant="elevated" className="min-w-0" data-testid="game-config-bar">
      <CardContent className="flex flex-col gap-4 pt-5">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(220px,280px)_minmax(0,1fr)_auto] lg:items-end">
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold tracking-[0.01em] text-[var(--vl-ink-primary)]">
              Access Mechanism
            </span>
            <ToggleGroup
              ariaLabel="Game mechanism"
              options={MECHANISM_OPTIONS}
              value={mechanism}
              onValueChange={onChangeMechanism}
              size="sm"
              className="w-full justify-between"
            />
          </div>

          <div className="min-w-0">
            <Select
              label="Scenario Set (Ω)"
              aria-label="Game scenario set"
              value={presetId}
              options={presetOptions}
              onChange={(e) => onChangePreset(e.target.value as GameScenarioPresetId)}
              data-testid="game-scenario-set-select"
            />
          </div>

          <Button
            type="button"
            variant="secondary"
            size="md"
            loading={isFetching}
            onClick={onSolveNow}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
            data-testid="game-solve-refresh-btn"
          >
            {isFetching ? "Solving…" : "Refresh Solve"}
          </Button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--vl-divider)] pt-3 text-xs">
          <p className="text-[var(--vl-ink-secondary)]">
            {presetMeta?.description}
          </p>
          {activeRequest && (
            <div className="flex flex-wrap items-center gap-1.5">
              {activeRequest.scenarios.map((sc) => (
                <Badge key={sc.id} variant="neutral" size="sm">
                  {sc.id}: P={sc.probability}
                </Badge>
              ))}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
