import { memo } from "react";
import { BaseEdge, EdgeLabelRenderer, type Edge, type EdgeProps } from "@xyflow/react";

import { cn } from "@/lib/cn";
import {
  formatBloodGroupDisplay,
  type AggregatedHospitalFlow,
} from "@/features/scenario-lab/utils/scenarioPresentation";

export interface TransferEdgeData extends Record<string, unknown> {
  flow: AggregatedHospitalFlow;
  selected: boolean;
  bidirectionalOffset: number;
  onSelectEdge: (edgeKey: string) => void;
}

export type TransferEdgeType = Edge<TransferEdgeData, "transferFlow">;

export const TransferEdge = memo(function TransferEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  markerEnd,
  data,
}: EdgeProps<TransferEdgeType>) {
  const units = data?.flow.totalUnits ?? 0;
  const strokeWidth = Math.min(8, Math.max(2.25, 2 + Math.log2(units + 1) * 1.45));
  const selected = Boolean(data?.selected);
  const offset = data?.bidirectionalOffset ?? 0;

  const dx = targetX - sourceX;
  const dy = targetY - sourceY;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;

  // Curvature offset keeps bidirectional edges clearly separated and labels non-overlapping.
  const curveShift = offset !== 0 ? offset * 28 : 16;
  const cx = (sourceX + targetX) / 2 + nx * curveShift;
  const cy = (sourceY + targetY) / 2 + ny * curveShift;

  const path = `M ${sourceX} ${sourceY} Q ${cx} ${cy} ${targetX} ${targetY}`;
  const labelX = 0.25 * sourceX + 0.5 * cx + 0.25 * targetX;
  const labelY = 0.25 * sourceY + 0.5 * cy + 0.25 * targetY;

  const groupPreview =
    data?.flow.records.length === 1
      ? `${formatBloodGroupDisplay(data.flow.records[0]!.donor_group)}→${formatBloodGroupDisplay(data.flow.records[0]!.recipient_group)}`
      : `${data?.flow.records.length ?? 0} flows`;

  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        markerEnd={markerEnd}
        style={{
          stroke: selected ? "var(--vl-brand-crimson)" : "var(--vl-brand-crimson-text)",
          strokeWidth: selected ? strokeWidth + 1.5 : strokeWidth,
          strokeOpacity: selected ? 1 : 0.84,
        }}
      />
      {data && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: "absolute",
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
              pointerEvents: "all",
            }}
            className="nodrag nopan"
          >
            <button
              type="button"
              onClick={() => data.onSelectEdge(data.flow.key)}
              data-testid={`transfer-edge-${data.flow.fromHospital}-${data.flow.toHospital}`}
              aria-pressed={selected}
              aria-label={`Transfer ${data.flow.fromHospital} to ${data.flow.toHospital}: ${units} units (${groupPreview})`}
              className={cn(
                "cursor-pointer rounded-full border px-2 py-0.5 font-mono text-[11px] font-semibold shadow-[var(--vl-shadow-xs)] transition-colors",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--vl-focus-ring)]",
                selected
                  ? "border-[var(--vl-brand-crimson)] bg-[var(--vl-brand-crimson)] text-[var(--vl-ink-inverse)]"
                  : "border-[var(--vl-brand-crimson)] bg-[var(--vl-bg-surface)] text-[var(--vl-brand-crimson-text)] hover:bg-[var(--vl-bg-accent)]",
              )}
            >
              {units}u · {groupPreview}
            </button>
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
});
