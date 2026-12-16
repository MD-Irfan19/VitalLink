import { memo } from "react";
import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";

import { Badge } from "@/design/primitives";
import { cn } from "@/lib/cn";
import type { HospitalResultSummary } from "@/features/scenario-lab/utils/scenarioPresentation";

export interface HospitalFlowNodeData extends Record<string, unknown> {
  summary: HospitalResultSummary;
  selected: boolean;
  onSelect: (hospitalId: string) => void;
}

export type HospitalFlowNodeType = Node<HospitalFlowNodeData, "hospitalNode">;

export const HospitalNode = memo(function HospitalNode({
  data,
}: NodeProps<HospitalFlowNodeType>) {
  const { summary, selected, onSelect } = data;
  const hasUnmet = summary.unmetUnits > 0;

  return (
    <div
      data-testid={`network-node-${summary.hospitalId}`}
      data-selected={selected ? "true" : "false"}
      className={cn(
        "nopan pointer-events-auto w-[12.25rem] rounded-[var(--vl-radius-md)] border bg-[var(--vl-bg-surface)] px-3 py-2.5 shadow-[var(--vl-shadow-xs)] transition-[border-color,box-shadow,background-color] duration-[var(--vl-transition-fast)]",
        selected
          ? "border-[var(--vl-brand-crimson)] bg-[var(--vl-bg-accent-subtle)] shadow-[var(--vl-shadow-sm)] ring-2 ring-[color-mix(in_srgb,var(--vl-brand-crimson)_35%,transparent)]"
          : "border-[var(--vl-border-strong)] hover:border-[var(--vl-brand-crimson)]",
      )}
    >
      <Handle
        type="target"
        position={Position.Left}
        isConnectable={false}
        className="!h-2 !w-2 !border-0 !bg-[var(--vl-brand-crimson)]"
      />
      <Handle
        type="source"
        position={Position.Right}
        isConnectable={false}
        className="!h-2 !w-2 !border-0 !bg-[var(--vl-brand-crimson)]"
      />

      <button
        type="button"
        onClick={() => onSelect(summary.hospitalId)}
        aria-pressed={selected}
        aria-label={`Select hospital ${summary.hospitalName} (${summary.hospitalId}), sharing commitment ${summary.sharingLevel}, unmet units ${summary.unmetUnits}`}
        className="w-full cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--vl-focus-ring)] rounded-[var(--vl-radius-sm)]"
      >
        <div className="flex items-center justify-between gap-1.5">
          <span className="truncate text-xs font-semibold text-[var(--vl-ink-primary)]">
            {summary.hospitalName}
          </span>
          <Badge variant="neutral" size="sm">
            a={summary.sharingLevel}
          </Badge>
        </div>

        <div className="mt-1.5 grid grid-cols-2 gap-1 text-[11px] font-mono text-[var(--vl-ink-secondary)]">
          <span>Stock: {summary.totalInventory}</span>
          <span className="text-right">Dem: {summary.totalDemand}</span>
        </div>

        <div className="mt-1.5 flex items-center justify-between gap-1 border-t border-[var(--vl-divider)] pt-1.5">
          <Badge variant={hasUnmet ? "danger" : "success"} size="sm">
            {hasUnmet ? `${summary.unmetUnits} unmet` : "0 unmet"}
          </Badge>
          <span className="font-mono text-[11px] text-[var(--vl-ink-secondary)]">
            {summary.incomingTransferUnits > 0 && `+${summary.incomingTransferUnits}in`}
            {summary.incomingTransferUnits > 0 && summary.outgoingTransferUnits > 0 && " "}
            {summary.outgoingTransferUnits > 0 && `−${summary.outgoingTransferUnits}out`}
            {summary.incomingTransferUnits === 0 && summary.outgoingTransferUnits === 0 && "Local only"}
          </span>
        </div>
      </button>
    </div>
  );
});
