import "@xyflow/react/dist/style.css";

import { memo, useMemo } from "react";
import {
  Background,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import { ArrowUpRight } from "lucide-react";

import type { BloodGroupCode, CompatResponse } from "@/api/types";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@/design/primitives";
import { cn } from "@/lib/cn";
import {
  buildHasseLatticeModel,
  formatAntigenSet,
  formatBloodGroupLabel,
} from "../utils/compatibilityPresentation";

interface LatticeNodeData extends Record<string, unknown> {
  group: BloodGroupCode;
  label: string;
  antigenLabel: string;
  selected: boolean;
  isCoverNeighbor: boolean;
  onSelectNode: (group: BloodGroupCode) => void;
}

type HasseNodeType = Node<LatticeNodeData, "hasseGroup">;

const HasseGroupNode = memo(function HasseGroupNode({ data }: NodeProps<HasseNodeType>) {
  return (
    <div
      data-testid={`hasse-node-${data.group}`}
      data-selected={data.selected ? "true" : "false"}
      className={cn(
        "nopan pointer-events-auto min-w-[6.75rem] rounded-[var(--vl-radius-md)] border px-3 py-2 text-center transition-[border-color,box-shadow,background-color] duration-[var(--vl-transition-fast)]",
        data.selected
          ? "border-[var(--vl-brand-crimson)] bg-[var(--vl-bg-accent)] shadow-[var(--vl-shadow-sm)] ring-2 ring-[color-mix(in_srgb,var(--vl-brand-crimson)_40%,transparent)]"
          : data.isCoverNeighbor
            ? "border-[var(--vl-border-strong)] bg-[var(--vl-bg-surface)] shadow-[var(--vl-shadow-xs)]"
            : "border-[var(--vl-border)] bg-[var(--vl-bg-surface)]",
      )}
    >
      <Handle
        type="target"
        position={Position.Bottom}
        isConnectable={false}
        className="!h-1.5 !w-1.5 !border-0 !bg-[var(--vl-border-strong)]"
      />
      <button
        type="button"
        onClick={() => data.onSelectNode(data.group)}
        aria-pressed={data.selected}
        aria-label={`Select blood group ${data.label}, antigen set ${data.antigenLabel}`}
        className="w-full cursor-pointer text-center focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--vl-focus-ring)] rounded-[var(--vl-radius-sm)]"
      >
        <div
          className={cn(
            "font-mono text-sm font-semibold",
            data.selected
              ? "text-[var(--vl-brand-crimson-text)]"
              : "text-[var(--vl-ink-primary)]",
          )}
        >
          {data.label}
        </div>
        <div className="font-mono text-[11px] text-[var(--vl-ink-secondary)]">
          {data.antigenLabel}
        </div>
      </button>
      <Handle
        type="source"
        position={Position.Top}
        isConnectable={false}
        className="!h-1.5 !w-1.5 !border-0 !bg-[var(--vl-border-strong)]"
      />
    </div>
  );
});

const NODE_TYPES = { hasseGroup: HasseGroupNode };

export interface HasseLatticeProps {
  data: CompatResponse;
  selectedGroup: BloodGroupCode;
  onSelectGroup: (group: BloodGroupCode) => void;
  onInspectAsDonor: (group: BloodGroupCode) => void;
  onInspectAsRecipient: (group: BloodGroupCode) => void;
}

export function HasseLattice({
  data,
  selectedGroup,
  onSelectGroup,
  onInspectAsDonor,
  onInspectAsRecipient,
}: HasseLatticeProps) {
  const model = useMemo(() => buildHasseLatticeModel(data), [data]);

  const directChildren = useMemo(
    () => model.coversOutByGroup.get(selectedGroup) ?? [],
    [model, selectedGroup],
  );
  const directParents = useMemo(
    () => model.coversInByGroup.get(selectedGroup) ?? [],
    [model, selectedGroup],
  );
  const neighborSet = useMemo(
    () => new Set<BloodGroupCode>([...directChildren, ...directParents]),
    [directChildren, directParents],
  );

  const flowNodes: HasseNodeType[] = useMemo(
    () =>
      model.nodes.map((node) => ({
        id: node.group,
        type: "hasseGroup",
        position: { x: node.x, y: node.y },
        data: {
          group: node.group,
          label: node.label,
          antigenLabel: node.antigenLabel,
          selected: node.group === selectedGroup,
          isCoverNeighbor: neighborSet.has(node.group),
          onSelectNode: onSelectGroup,
        },
        draggable: false,
        selectable: true,
      })),
    [model.nodes, selectedGroup, neighborSet, onSelectGroup],
  );

  const flowEdges: Edge[] = useMemo(
    () =>
      model.edges.map((edge) => {
        const isAdjacent = edge.source === selectedGroup || edge.target === selectedGroup;
        return {
          id: edge.id,
          source: edge.source,
          target: edge.target,
          type: "straight",
          animated: false,
          markerEnd: {
            type: MarkerType.ArrowClosed,
            width: 14,
            height: 14,
            color: isAdjacent ? "var(--vl-brand-crimson)" : "var(--vl-border-strong)",
          },
          label: edge.addedAntigen ? `+${edge.addedAntigen}` : undefined,
          labelStyle: {
            fontSize: 10,
            fontFamily: "var(--vl-font-mono)",
            fill: isAdjacent ? "var(--vl-brand-crimson-text)" : "var(--vl-ink-muted)",
            fontWeight: isAdjacent ? 600 : 400,
          },
          labelBgStyle: {
            fill: "var(--vl-bg-surface)",
            fillOpacity: 0.9,
          },
          style: {
            stroke: isAdjacent ? "var(--vl-brand-crimson)" : "var(--vl-border-strong)",
            strokeWidth: isAdjacent ? 2 : 1.25,
          },
        };
      }),
    [model.edges, selectedGroup],
  );

  const selectedAntigens = data.antigens[selectedGroup] ?? [];

  return (
    <Card variant="default" data-testid="hasse-lattice-card" className="min-w-0">
      <CardHeader className="border-b border-[var(--vl-divider)] pb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <CardTitle>Antigen-Subset Hasse Lattice (Partial Order)</CardTitle>
            <p className="max-w-2xl text-xs leading-relaxed text-[var(--vl-ink-secondary)]">
              Unlike the 8×8 donor–recipient compatibility matrix above, this Boolean lattice shows
              strictly the <strong>12 direct single-antigen cover inclusions</strong> upward from{" "}
              <span className="font-mono">∅ (O−)</span> to{" "}
              <span className="font-mono">{"{A, B, RhD}"} (AB+)</span>. Full compatibility is the
              reflexive-transitive closure of these cover edges.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge variant="neutral">
              <span className="tabular-nums">{model.nodes.length} nodes</span>
            </Badge>
            <Badge variant="neutral">
              <span className="tabular-nums">{model.edges.length} cover edges</span>
            </Badge>
          </div>
        </div>
      </CardHeader>

      <CardContent className="min-w-0 space-y-4 pt-4">
        {/* Accessible quick node selector (doubles as clean mobile & keyboard control) */}
        <div
          role="group"
          aria-label="Blood group lattice selector"
          className="flex flex-wrap items-center gap-1.5"
        >
          {model.nodes.map((node) => {
            const active = node.group === selectedGroup;
            return (
              <button
                key={node.group}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectGroup(node.group)}
                className={cn(
                  "rounded-[var(--vl-radius-sm)] border px-2.5 py-1 font-mono text-xs cursor-pointer transition-colors duration-[var(--vl-transition-fast)]",
                  "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--vl-focus-ring)]",
                  active
                    ? "border-[var(--vl-brand-crimson)] bg-[var(--vl-brand-crimson)] text-[var(--vl-ink-on-crimson)] font-semibold"
                    : "border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] text-[var(--vl-ink-primary)] hover:border-[var(--vl-border-strong)]",
                )}
              >
                {node.label}
              </button>
            );
          })}
        </div>

        {/* Horizontally scrollable on narrow viewports so node typography remains legible */}
        <div className="w-full overflow-x-auto rounded-[var(--vl-radius-md)] border border-[var(--vl-border)] bg-[var(--vl-bg-canvas)]">
          <div className="h-[430px] min-w-[540px]">
            <ReactFlow
              nodes={flowNodes}
              edges={flowEdges}
              nodeTypes={NODE_TYPES}
              fitView
              fitViewOptions={{ padding: 0.22 }}
              nodesDraggable={false}
              nodesConnectable={false}
              elementsSelectable
              onNodeClick={(_event, node) => onSelectGroup(node.data.group)}
              zoomOnScroll={false}
              zoomOnPinch={false}
              zoomOnDoubleClick={false}
              panOnDrag={false}
              preventScrolling={false}
              proOptions={{ hideAttribution: true }}
            >
              <Background color="var(--vl-divider)" gap={24} size={1} />
            </ReactFlow>
          </div>
        </div>

        {/* Selected lattice node inspector & relation details */}
        <div
          data-testid="hasse-node-inspector"
          className="flex flex-col gap-4 rounded-[var(--vl-radius-md)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)]/60 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="space-y-1.5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm font-semibold text-[var(--vl-brand-crimson-text)]">
                {formatBloodGroupLabel(selectedGroup)}
              </span>
              <span className="font-mono text-[var(--vl-ink-primary)]">
                Ant = {formatAntigenSet(selectedAntigens)}
              </span>
              <Badge variant="neutral">Level {selectedAntigens.length} of 3</Badge>
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-1 text-[var(--vl-ink-secondary)]">
              <span>
                <strong>Covered by (1 fewer antigen):</strong>{" "}
                <span className="font-mono">
                  {directParents.length > 0
                    ? directParents.map(formatBloodGroupLabel).join(", ")
                    : "None (bottom ∅)"}
                </span>
              </span>
              <span>
                <strong>Covers (1 extra antigen):</strong>{" "}
                <span className="font-mono">
                  {directChildren.length > 0
                    ? directChildren.map(formatBloodGroupLabel).join(", ")
                    : "None (top U)"}
                </span>
              </span>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              rightIcon={<ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />}
              onClick={() => onInspectAsDonor(selectedGroup)}
            >
              Set as matrix donor
            </Button>
            <Button
              variant="secondary"
              size="sm"
              rightIcon={<ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />}
              onClick={() => onInspectAsRecipient(selectedGroup)}
            >
              Set as matrix recipient
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
