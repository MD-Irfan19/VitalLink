import "@xyflow/react/dist/style.css";

import { useMemo } from "react";
import {
  Background,
  MarkerType,
  ReactFlow,
  type Node,
} from "@xyflow/react";
import { ArrowRightLeft, Network } from "lucide-react";

import type { ClearRequest, ClearResponse } from "@/api/types";
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/design/primitives";
import {
  aggregateDirectedTransfers,
  summarizeHospitalsFromClearResponse,
} from "@/features/scenario-lab/utils/scenarioPresentation";
import { HospitalNode, type HospitalFlowNodeType } from "./HospitalNode";
import { TransferEdge, type TransferEdgeType } from "./TransferEdge";

const NODE_TYPES = { hospitalNode: HospitalNode };
const EDGE_TYPES = { transferFlow: TransferEdge };

export interface HospitalNetworkProps {
  request: ClearRequest;
  response: ClearResponse;
  selectedHospitalId: string | null;
  selectedTransferKey: string | null;
  onSelectHospital: (hospitalId: string) => void;
  onSelectTransferKey: (transferKey: string | null) => void;
}

function getLayoutPosition(index: number, count: number): { x: number; y: number } {
  if (count === 1) {
    return { x: 185, y: 112 };
  }
  if (count === 2) {
    return index === 0 ? { x: 28, y: 112 } : { x: 342, y: 112 };
  }
  const triangle: readonly { x: number; y: number }[] = [
    { x: 28, y: 24 },
    { x: 346, y: 112 },
    { x: 28, y: 204 },
  ];
  return triangle[index] ?? { x: 28 + index * 200, y: 112 };
}

export function HospitalNetwork({
  request,
  response,
  selectedHospitalId,
  selectedTransferKey,
  onSelectHospital,
  onSelectTransferKey,
}: HospitalNetworkProps) {
  const hospitalSummaries = useMemo(
    () => summarizeHospitalsFromClearResponse(request, response),
    [request, response],
  );

  const aggregatedFlows = useMemo(
    () => aggregateDirectedTransfers(response.transfers),
    [response.transfers],
  );

  const nodes = useMemo<HospitalFlowNodeType[]>(() => {
    const count = hospitalSummaries.length;
    return hospitalSummaries.map((summary, index) => ({
      id: summary.hospitalId,
      type: "hospitalNode",
      position: getLayoutPosition(index, count),
      selectable: true,
      draggable: false,
      data: {
        summary,
        selected: selectedHospitalId === summary.hospitalId,
        onSelect: onSelectHospital,
      },
    }));
  }, [hospitalSummaries, selectedHospitalId, onSelectHospital]);

  const edges = useMemo<TransferEdgeType[]>(() => {
    const flowKeys = new Set(aggregatedFlows.map((f) => f.key));
    return aggregatedFlows.map((flow) => {
      const reverseKey = `${flow.toHospital}->${flow.fromHospital}`;
      const hasReverse = flowKeys.has(reverseKey);
      const offset = hasReverse ? (flow.fromHospital < flow.toHospital ? 1 : -1) : 0;

      return {
        id: flow.key,
        source: flow.fromHospital,
        target: flow.toHospital,
        type: "transferFlow",
        selectable: true,
        markerEnd: {
          type: MarkerType.ArrowClosed,
          width: 16,
          height: 16,
          color: "var(--vl-brand-crimson-text)",
        },
        data: {
          flow,
          selected: selectedTransferKey === flow.key,
          bidirectionalOffset: offset,
          onSelectEdge: (key) =>
            onSelectTransferKey(selectedTransferKey === key ? null : key),
        },
      };
    });
  }, [aggregatedFlows, selectedTransferKey, onSelectTransferKey]);

  const totalTransferred = useMemo(
    () => response.transfers.reduce((sum, r) => sum + r.units, 0),
    [response.transfers],
  );

  return (
    <Card variant="default" className="min-w-0">
      <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Network className="h-4 w-4 text-[var(--vl-brand-crimson-text)]" aria-hidden="true" />
            <span>Inter-Hospital Transfer Network</span>
          </CardTitle>
          <CardDescription>
            Directed transfers solved by <code className="font-mono">{response.mechanism}</code>.
            Edge width scales with transferred PRBC units.
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={totalTransferred > 0 ? "accent" : "neutral"} size="sm">
            {totalTransferred} units transferred ({response.transfers.length} flow
            {response.transfers.length === 1 ? "" : "s"})
          </Badge>
          {selectedTransferKey && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onSelectTransferKey(null)}
            >
              Clear edge filter
            </Button>
          )}
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-3">
        {/* Hospital quick selector pills (keyboard-friendly across all viewports) */}
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Hospital focus selector">
          {hospitalSummaries.map((h) => {
            const active = selectedHospitalId === h.hospitalId;
            return (
              <button
                key={h.hospitalId}
                type="button"
                onClick={() => onSelectHospital(h.hospitalId)}
                aria-pressed={active}
                className={`cursor-pointer rounded-full border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--vl-focus-ring)] ${
                  active
                    ? "border-[var(--vl-brand-crimson)] bg-[var(--vl-brand-crimson)] text-[var(--vl-ink-inverse)]"
                    : "border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] text-[var(--vl-ink-primary)] hover:border-[var(--vl-brand-crimson)]"
                }`}
              >
                {h.hospitalId} · {h.hospitalName} ({h.unmetUnits} unmet)
              </button>
            );
          })}
        </div>

        {/* Desktop interactive ReactFlow network */}
        <div
          data-testid="hospital-network-canvas"
          className="relative hidden h-[21rem] w-full overflow-hidden rounded-[var(--vl-radius-md)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)]/50 md:block"
        >
          <ReactFlow<Node, TransferEdgeType>
            nodes={nodes}
            edges={edges}
            nodeTypes={NODE_TYPES}
            edgeTypes={EDGE_TYPES}
            fitView
            fitViewOptions={{ padding: 0.22 }}
            nodesDraggable={false}
            nodesConnectable={false}
            elementsSelectable
            panOnDrag={false}
            zoomOnScroll={false}
            zoomOnDoubleClick={false}
            preventScrolling={false}
            proOptions={{ hideAttribution: true }}
            onNodeClick={(_event, node) => onSelectHospital(node.id)}
            onEdgeClick={(_event, edge) =>
              onSelectTransferKey(selectedTransferKey === edge.id ? null : edge.id)
            }
          >
            <Background gap={20} size={1} color="var(--vl-border)" />
          </ReactFlow>

          {response.transfers.length === 0 && (
            <div
              role="status"
              data-testid="network-empty-transfers-banner"
              className="pointer-events-none absolute inset-x-4 bottom-3 flex items-center justify-center"
            >
              <div className="pointer-events-auto inline-flex items-center gap-2 rounded-[var(--vl-radius-sm)] border border-[var(--vl-border-strong)] bg-[var(--vl-bg-surface)]/95 px-3 py-1.5 text-xs font-medium text-[var(--vl-ink-secondary)] shadow-[var(--vl-shadow-xs)]">
                <ArrowRightLeft className="h-3.5 w-3.5 text-[var(--vl-ink-muted)]" aria-hidden="true" />
                <span>
                  No inter-hospital transfers needed under {response.mechanism} and current commitments.
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Mobile hint banner indicating the responsive list below */}
        <p className="text-xs text-[var(--vl-ink-secondary)] md:hidden">
          Compact view active on narrow screens: inspect every directed hospital transfer in the
          list below.
        </p>
      </CardContent>
    </Card>
  );
}
