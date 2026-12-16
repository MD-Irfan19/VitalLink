import type { BloodGroupCode, ClearRequest, WeightsConfig } from "@/api/types";
import { Input, Tabs, type TabItem } from "@/design/primitives";
import type { ScenarioEditorTab } from "../store/scenarioStore";
import { BLOOD_GROUPS, formatBloodGroupDisplay } from "../utils/scenarioPresentation";

export interface HospitalEditorProps {
  config: ClearRequest;
  activeTab: ScenarioEditorTab;
  selectedHospitalId: string | null;
  onTabChange: (tab: ScenarioEditorTab) => void;
  onSelectHospital: (hospitalId: string) => void;
  onChangeBloodCell: (
    kind: "inventory" | "demand" | "reserve",
    hospitalId: string,
    group: BloodGroupCode,
    units: number,
  ) => void;
  onChangeTransportCost: (fromHospitalId: string, toHospitalId: string, cost: number) => void;
  onChangeWeight: (key: keyof WeightsConfig, value: number) => void;
}

interface BloodMatrixEditorProps {
  kind: "inventory" | "demand" | "reserve";
  config: ClearRequest;
  selectedHospitalId: string | null;
  onSelectHospital: (hospitalId: string) => void;
  onChangeBloodCell: (
    kind: "inventory" | "demand" | "reserve",
    hospitalId: string,
    group: BloodGroupCode,
    units: number,
  ) => void;
}

function getMatrixCellValue(
  kind: "inventory" | "demand" | "reserve",
  config: ClearRequest,
  hospitalId: string,
  group: BloodGroupCode,
): number {
  if (kind === "demand") {
    return config.scenario.demand?.[hospitalId]?.[group] ?? 0;
  }
  const hospital = config.hospitals.find((h) => h.id === hospitalId);
  if (!hospital) return 0;
  return (kind === "inventory" ? hospital.inventory?.[group] : hospital.reserve?.[group]) ?? 0;
}

function BloodMatrixEditor({
  kind,
  config,
  selectedHospitalId,
  onSelectHospital,
  onChangeBloodCell,
}: BloodMatrixEditorProps) {
  const kindTitle =
    kind === "inventory"
      ? "Starting inventory (units)"
      : kind === "demand"
        ? `Scenario demand (${config.scenario.name || config.scenario.id})`
        : "Protected reserve floor (units)";

  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs text-[var(--vl-ink-secondary)]">{kindTitle}</p>
      <div className="relative overflow-x-auto rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)]">
        <table className="w-full border-collapse text-xs">
          <caption className="sr-only">{kindTitle} by blood group and hospital</caption>
          <thead>
            <tr className="border-b border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] text-[var(--vl-ink-secondary)]">
              <th scope="col" className="px-2 py-1.5 text-left font-semibold">
                Group
              </th>
              {config.hospitals.map((h) => (
                <th
                  key={h.id}
                  scope="col"
                  className={`px-2 py-1.5 text-right font-semibold ${
                    selectedHospitalId === h.id ? "text-[var(--vl-brand-crimson-text)]" : ""
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectHospital(h.id)}
                    className="cursor-pointer underline-offset-2 hover:underline"
                    title={h.name || h.id}
                  >
                    {h.id}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {BLOOD_GROUPS.map((group) => (
              <tr
                key={group}
                className="border-b border-[var(--vl-divider)] last:border-b-0 odd:bg-[var(--vl-bg-surface)] even:bg-[var(--vl-bg-subtle)]/40"
              >
                <th
                  scope="row"
                  className="px-2 py-1 text-left font-mono font-semibold text-[var(--vl-ink-primary)]"
                >
                  {formatBloodGroupDisplay(group)}
                </th>
                {config.hospitals.map((h) => {
                  const val = getMatrixCellValue(kind, config, h.id, group);
                  return (
                    <td key={h.id} className="px-1.5 py-1 text-right">
                      <input
                        type="number"
                        min={0}
                        step={1}
                        inputMode="numeric"
                        aria-label={`${h.name || h.id} ${group} ${kind}`}
                        data-testid={`${kind}-input-${h.id}-${group}`}
                        value={Number.isFinite(val) ? String(val) : "0"}
                        onChange={(e) => {
                          const raw = e.target.value.trim();
                          if (raw === "") {
                            onChangeBloodCell(kind, h.id, group, 0);
                            return;
                          }
                          const parsed = Number(raw);
                          onChangeBloodCell(kind, h.id, group, parsed);
                        }}
                        className="h-7 w-16 rounded-[var(--vl-radius-sm)] border border-[var(--vl-border-strong)] bg-[var(--vl-bg-surface)] px-1.5 text-right font-mono text-xs text-[var(--vl-ink-primary)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--vl-focus-ring)]"
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function HospitalEditor({
  config,
  activeTab,
  selectedHospitalId,
  onTabChange,
  onSelectHospital,
  onChangeBloodCell,
  onChangeTransportCost,
  onChangeWeight,
}: HospitalEditorProps) {
  const tabItems: TabItem[] = [
    {
      id: "inventory",
      label: "Inventory",
      content: (
        <BloodMatrixEditor
          kind="inventory"
          config={config}
          selectedHospitalId={selectedHospitalId}
          onSelectHospital={onSelectHospital}
          onChangeBloodCell={onChangeBloodCell}
        />
      ),
    },
    {
      id: "demand",
      label: "Demand",
      content: (
        <BloodMatrixEditor
          kind="demand"
          config={config}
          selectedHospitalId={selectedHospitalId}
          onSelectHospital={onSelectHospital}
          onChangeBloodCell={onChangeBloodCell}
        />
      ),
    },
    {
      id: "reserve",
      label: "Reserve",
      content: (
        <BloodMatrixEditor
          kind="reserve"
          config={config}
          selectedHospitalId={selectedHospitalId}
          onSelectHospital={onSelectHospital}
          onChangeBloodCell={onChangeBloodCell}
        />
      ),
    },
    {
      id: "costs",
      label: "Weights & Costs",
      content: (
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2.5">
            <Input
              label="Shortage weight (λ_s)"
              type="number"
              min={0}
              step="1"
              value={String(config.weights.lambda_s)}
              onChange={(e) => onChangeWeight("lambda_s", Number(e.target.value || 0))}
              data-testid="weight-lambda-s"
            />
            <Input
              label="Transport weight (λ_t)"
              type="number"
              min={0}
              step="0.5"
              value={String(config.weights.lambda_t)}
              onChange={(e) => onChangeWeight("lambda_t", Number(e.target.value || 0))}
              data-testid="weight-lambda-t"
            />
            <Input
              label="Substitution (λ_p)"
              type="number"
              min={0}
              step="0.5"
              value={String(config.weights.lambda_p)}
              onChange={(e) => onChangeWeight("lambda_p", Number(e.target.value || 0))}
              data-testid="weight-lambda-p"
            />
            <Input
              label="Holding cost (η̄)"
              type="number"
              min={0}
              step="0.5"
              value={String(config.weights.eta_bar)}
              onChange={(e) => onChangeWeight("eta_bar", Number(e.target.value || 0))}
              data-testid="weight-eta-bar"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[var(--vl-ink-primary)]">
              Pairwise Transport Costs (c_ij)
            </span>
            <div className="relative overflow-x-auto rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)]">
              <table className="w-full border-collapse text-xs">
                <caption className="sr-only">Pairwise transport cost matrix</caption>
                <thead>
                  <tr className="border-b border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] text-[var(--vl-ink-secondary)]">
                    <th scope="col" className="px-2 py-1 text-left font-semibold">
                      From \ To
                    </th>
                    {config.hospitals.map((toH) => (
                      <th key={toH.id} scope="col" className="px-2 py-1 text-right font-semibold">
                        {toH.id}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {config.hospitals.map((fromH) => (
                    <tr
                      key={fromH.id}
                      className="border-b border-[var(--vl-divider)] last:border-b-0"
                    >
                      <th
                        scope="row"
                        className="px-2 py-1 text-left font-mono font-semibold text-[var(--vl-ink-primary)]"
                      >
                        {fromH.id}
                      </th>
                      {config.hospitals.map((toH) => {
                        const isSelf = fromH.id === toH.id;
                        const cost = isSelf ? 0 : (config.transport_costs?.[fromH.id]?.[toH.id] ?? 0);
                        return (
                          <td key={toH.id} className="px-1.5 py-1 text-right">
                            {isSelf ? (
                              <span className="font-mono text-[var(--vl-ink-muted)]">0</span>
                            ) : (
                              <input
                                type="number"
                                min={0}
                                step="0.5"
                                aria-label={`Transport cost ${fromH.id} to ${toH.id}`}
                                data-testid={`transport-cost-${fromH.id}-${toH.id}`}
                                value={String(cost)}
                                onChange={(e) =>
                                  onChangeTransportCost(
                                    fromH.id,
                                    toH.id,
                                    Number(e.target.value || 0),
                                  )
                                }
                                className="h-7 w-16 rounded-[var(--vl-radius-sm)] border border-[var(--vl-border-strong)] bg-[var(--vl-bg-surface)] px-1.5 text-right font-mono text-xs text-[var(--vl-ink-primary)]"
                              />
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--vl-ink-secondary)]">
        Hospital Parameters (8 Blood Groups × {config.hospitals.length} Hospitals)
      </span>
      <Tabs
        ariaLabel="Scenario parameter editors"
        items={tabItems}
        value={activeTab}
        onValueChange={(next) => onTabChange(next as ScenarioEditorTab)}
      />
    </div>
  );
}
