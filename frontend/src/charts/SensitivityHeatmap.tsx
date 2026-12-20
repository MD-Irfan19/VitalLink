import { useId, useState } from "react";

import {
  formatNumber,
  type MetricDisplaySpec,
  type SweepHeatmapCell,
  type SweepHeatmapModel,
} from "@/features/results/utils/resultsPresentation";

export interface SensitivityHeatmapProps {
  model: SweepHeatmapModel;
  metricSpec: MetricDisplaySpec;
}

const CELL_W = 104;
const CELL_H = 54;
const LEFT_MARGIN = 190;
const TOP_MARGIN = 52;
const RIGHT_PAD = 18;
const BOTTOM_PAD = 24;

function interpolateNeutralToCrimson(tRaw: number): {
  fill: string;
  text: string;
} {
  const t = Math.max(0, Math.min(1, tRaw));
  // Neutral alabaster (#f2efec) -> muted rose (#e4b3ba) -> crimson (#b4233a)
  const stops = [
    { r: 242, g: 239, b: 236 },
    { r: 224, g: 162, b: 171 },
    { r: 180, g: 35, b: 58 },
  ] as const;

  const seg = t <= 0.5 ? 0 : 1;
  const localT = t <= 0.5 ? t * 2 : (t - 0.5) * 2;
  const c0 = stops[seg]!;
  const c1 = stops[seg + 1]!;
  const r = Math.round(c0.r + (c1.r - c0.r) * localT);
  const g = Math.round(c0.g + (c1.g - c0.g) * localT);
  const b = Math.round(c0.b + (c1.b - c0.b) * localT);
  const text = t >= 0.55 ? "#ffffff" : "#17212b";
  return { fill: `rgb(${r}, ${g}, ${b})`, text };
}

/**
 * Custom accessible SVG grid heatmap for published sensitivity sweep data.
 * Missing cells remain hatched/unavailable (never interpolated or coerced to zero).
 */
export function SensitivityHeatmap({ model, metricSpec }: SensitivityHeatmapProps) {
  const patternId = useId();
  const [focusedCell, setFocusedCell] = useState<SweepHeatmapCell | null>(null);
  const allFlatCells = model.cells.flat();
  const activeCell =
    (focusedCell
      ? allFlatCells.find(
          (c) => c.rowKey === focusedCell.rowKey && c.colKey === focusedCell.colKey,
        )
      : undefined) ??
    allFlatCells.find((c) => c.isAvailable) ??
    allFlatCells[0] ??
    null;

  const svgWidth = LEFT_MARGIN + model.cols.length * CELL_W + RIGHT_PAD;
  const svgHeight = TOP_MARGIN + model.rows.length * CELL_H + BOTTOM_PAD;
  const minVal = model.minValue;
  const maxVal = model.maxValue;
  const span = minVal !== null && maxVal !== null ? maxVal - minVal : 0;

  return (
    <div className="space-y-3" data-testid="sensitivity-heatmap-container">
      <div className="overflow-x-auto rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-surface)] p-2">
        <svg
          role="grid"
          aria-label={`${metricSpec.label} sensitivity heatmap: ${model.rowAxisTitle} versus ${model.colAxisTitle}`}
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="h-auto w-full min-w-[460px]"
          data-testid="sensitivity-heatmap-svg"
        >
          <defs>
            <pattern
              id={patternId}
              width="8"
              height="8"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <rect width="8" height="8" fill="var(--vl-neutral-bg)" />
              <line x1="0" y1="0" x2="0" y2="8" stroke="var(--vl-border-strong)" strokeWidth="2" />
            </pattern>
          </defs>

          {/* Column axis title & labels */}
          <text
            x={LEFT_MARGIN + (model.cols.length * CELL_W) / 2}
            y={15}
            textAnchor="middle"
            fontSize="11"
            fontWeight="600"
            fill="var(--vl-ink-secondary)"
          >
            {model.colAxisTitle}
          </text>
          {model.cols.map((col, cIdx) => (
            <text
              key={col.key}
              x={LEFT_MARGIN + cIdx * CELL_W + CELL_W / 2}
              y={38}
              textAnchor="middle"
              fontSize="11"
              fontWeight="600"
              fill="var(--vl-ink-primary)"
            >
              {col.label}
            </text>
          ))}

          {/* Row axis header */}
          <text
            x={LEFT_MARGIN - 10}
            y={38}
            textAnchor="end"
            fontSize="10.5"
            fontWeight="600"
            fill="var(--vl-ink-secondary)"
          >
            {model.rowAxisTitle}
          </text>

          {/* Matrix rows and cells */}
          {model.cells.map((rowCells, rIdx) => {
            const rowMeta = model.rows[rIdx]!;
            const y = TOP_MARGIN + rIdx * CELL_H;
            return (
              <g key={rowMeta.key} role="row">
                <text
                  x={LEFT_MARGIN - 10}
                  y={y + CELL_H / 2 + 4}
                  textAnchor="end"
                  fontSize="11"
                  fontWeight="600"
                  fill="var(--vl-ink-primary)"
                >
                  {rowMeta.label}
                </text>

                {rowCells.map((cell, cIdx) => {
                  const x = LEFT_MARGIN + cIdx * CELL_W;
                  const isActive =
                    activeCell?.rowKey === cell.rowKey && activeCell?.colKey === cell.colKey;

                  let cellFill = `url(#${patternId})`;
                  let textColor = "var(--vl-ink-muted)";
                  if (cell.isAvailable && cell.value !== null && minVal !== null) {
                    const norm = span > 0 ? (cell.value - minVal) / span : 0.35;
                    const colors = interpolateNeutralToCrimson(norm);
                    cellFill = colors.fill;
                    textColor = colors.text;
                  }

                  const cellDisplay = cell.isAvailable
                    ? formatNumber(cell.value, metricSpec.decimals)
                    : "N/A";

                  return (
                    <g
                      key={`${cell.rowKey}|${cell.colKey}`}
                      role="gridcell"
                      tabIndex={0}
                      data-testid={`heatmap-cell-${cell.rowKey}-${cell.colKey}`}
                      aria-label={`${model.rowAxisTitle} ${cell.rowLabel}, ${cell.colLabel}: ${
                        cell.isAvailable
                          ? `${cellDisplay} ${metricSpec.unit}`
                          : "Missing / Not evaluated"
                      }`}
                      onMouseEnter={() => setFocusedCell(cell)}
                      onFocus={() => setFocusedCell(cell)}
                      onClick={() => setFocusedCell(cell)}
                      className="cursor-pointer outline-none"
                    >
                      <rect
                        x={x + 2}
                        y={y + 2}
                        width={CELL_W - 4}
                        height={CELL_H - 4}
                        rx={4}
                        fill={cellFill}
                        stroke={isActive ? "var(--vl-ink-primary)" : "var(--vl-border)"}
                        strokeWidth={isActive ? 2.2 : 1}
                      />
                      <text
                        x={x + CELL_W / 2}
                        y={y + CELL_H / 2 + 4}
                        textAnchor="middle"
                        fontSize="11.5"
                        fontWeight="600"
                        fontFamily="var(--vl-font-mono)"
                        fill={textColor}
                      >
                        {cellDisplay}
                      </text>
                    </g>
                  );
                })}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Color scale legend + active cell readout */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--vl-radius-sm)] border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] px-3 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-semibold text-[var(--vl-ink-secondary)]">
            Scale ({metricSpec.unit}):
          </span>
          <div className="flex items-center gap-1.5 font-mono text-[11px]">
            <span>{formatNumber(minVal, metricSpec.decimals)}</span>
            <span
              aria-hidden="true"
              className="inline-block h-2.5 w-24 rounded border border-[var(--vl-border)]"
              style={{
                background:
                  "linear-gradient(90deg, rgb(242,239,236) 0%, rgb(224,162,171) 50%, rgb(180,35,58) 100%)",
              }}
            />
            <span>{formatNumber(maxVal, metricSpec.decimals)}</span>
          </div>
          {model.missingCount > 0 && (
            <span className="inline-flex items-center gap-1 text-[11px] text-[var(--vl-ink-muted)]">
              <span
                aria-hidden="true"
                className="inline-block h-3 w-3 rounded border border-[var(--vl-border-strong)] bg-[repeating-linear-gradient(45deg,var(--vl-neutral-bg),var(--vl-neutral-bg)_3px,var(--vl-border)_3px,var(--vl-border)_5px)]"
              />
              Hatched N/A ({model.missingCount} absent)
            </span>
          )}
        </div>

        <div data-testid="heatmap-cell-readout" className="font-mono text-[11.5px] text-[var(--vl-ink-primary)]">
          {activeCell ? (
            activeCell.isAvailable ? (
              <span>
                <strong>
                  {activeCell.rowLabel} × {activeCell.colLabel}
                </strong>
                : {formatNumber(activeCell.value, metricSpec.decimals)} {metricSpec.unit}
                {activeCell.ciLow !== null && activeCell.ciHigh !== null
                  ? ` (95% CI [${formatNumber(activeCell.ciLow, metricSpec.decimals)}, ${formatNumber(activeCell.ciHigh, metricSpec.decimals)}])`
                  : ` (n=${activeCell.n}, ${activeCell.ciStatus})`}
              </span>
            ) : (
              <span className="text-[var(--vl-ink-muted)]">
                <strong>
                  {activeCell.rowLabel} × {activeCell.colLabel}
                </strong>
                : Missing / Not evaluated (not zero)
              </span>
            )
          ) : (
            <span>Hover or focus any cell for exact value</span>
          )}
        </div>
      </div>
    </div>
  );
}
