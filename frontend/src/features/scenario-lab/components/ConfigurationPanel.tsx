import { AlertCircle } from "lucide-react";

import type {
  BloodGroupCode,
  ClearMechanismCode,
  ClearRequest,
  DemoPreset,
  SharingLevel,
  WeightsConfig,
} from "@/api/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Divider } from "@/design/primitives";
import type { ScenarioEditorTab } from "../store/scenarioStore";
import type { ClearValidationIssue } from "../utils/scenarioPresentation";
import { HospitalEditor } from "./HospitalEditor";
import { MechanismSelector } from "./MechanismSelector";
import { ScenarioPresetSelector } from "./ScenarioPresetSelector";
import { StrategyControls } from "./StrategyControls";

export interface ConfigurationPanelProps {
  presets: readonly DemoPreset[];
  activePresetId: string | null;
  isCustomEdited: boolean;
  draftConfig: ClearRequest;
  activeEditorTab: ScenarioEditorTab;
  selectedHospitalId: string | null;
  validationIssues: readonly ClearValidationIssue[];
  onSelectPreset: (presetId: string) => void;
  onResetPreset: () => void;
  onChangeMechanism: (mechanism: ClearMechanismCode) => void;
  onChangeHospitalSharing: (hospitalId: string, level: SharingLevel) => void;
  onSetAllSharing: (level: SharingLevel) => void;
  onSelectHospital: (hospitalId: string) => void;
  onTabChange: (tab: ScenarioEditorTab) => void;
  onChangeBloodCell: (
    kind: "inventory" | "demand" | "reserve",
    hospitalId: string,
    group: BloodGroupCode,
    units: number,
  ) => void;
  onChangeTransportCost: (fromHospitalId: string, toHospitalId: string, cost: number) => void;
  onChangeWeight: (key: keyof WeightsConfig, value: number) => void;
}

export function ConfigurationPanel({
  presets,
  activePresetId,
  isCustomEdited,
  draftConfig,
  activeEditorTab,
  selectedHospitalId,
  validationIssues,
  onSelectPreset,
  onResetPreset,
  onChangeMechanism,
  onChangeHospitalSharing,
  onSetAllSharing,
  onSelectHospital,
  onTabChange,
  onChangeBloodCell,
  onChangeTransportCost,
  onChangeWeight,
}: ConfigurationPanelProps) {
  return (
    <Card variant="elevated" className="min-w-0">
      <CardHeader>
        <CardTitle>Scenario Configuration</CardTitle>
        <CardDescription>
          Adjust mechanism, hospital sharing commitments, inventories, demand, or reserves.
          Changes solve automatically through <code className="font-mono">POST /api/clear</code>.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <ScenarioPresetSelector
          presets={presets}
          activePresetId={activePresetId}
          isCustomEdited={isCustomEdited}
          onSelectPreset={onSelectPreset}
          onResetPreset={onResetPreset}
        />

        <Divider />

        <MechanismSelector value={draftConfig.mechanism} onChange={onChangeMechanism} />

        <Divider />

        <StrategyControls
          hospitals={draftConfig.hospitals}
          profile={draftConfig.profile}
          mechanism={draftConfig.mechanism}
          selectedHospitalId={selectedHospitalId}
          onChangeHospitalSharing={onChangeHospitalSharing}
          onSetAllSharing={onSetAllSharing}
          onSelectHospital={onSelectHospital}
        />

        <Divider />

        {validationIssues.length > 0 && (
          <div
            role="alert"
            data-testid="client-validation-errors"
            className="flex flex-col gap-1 rounded-[var(--vl-radius-sm)] border border-[var(--vl-danger-border)] bg-[var(--vl-danger-bg)] p-3 text-xs text-[var(--vl-danger-fg)]"
          >
            <div className="flex items-center gap-1.5 font-semibold">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Fix configuration inputs before solving</span>
            </div>
            <ul className="list-disc pl-4">
              {validationIssues.slice(0, 4).map((issue) => (
                <li key={issue.field}>{issue.message}</li>
              ))}
            </ul>
          </div>
        )}

        <HospitalEditor
          config={draftConfig}
          activeTab={activeEditorTab}
          selectedHospitalId={selectedHospitalId}
          onTabChange={onTabChange}
          onSelectHospital={onSelectHospital}
          onChangeBloodCell={onChangeBloodCell}
          onChangeTransportCost={onChangeTransportCost}
          onChangeWeight={onChangeWeight}
        />
      </CardContent>
    </Card>
  );
}
