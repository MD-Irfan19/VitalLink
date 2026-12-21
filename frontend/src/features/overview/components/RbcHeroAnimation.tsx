import { useEffect, useId, useState, type CSSProperties } from "react";

import { cn } from "@/lib/cn";

interface CellSpec {
  id: string;
  motionClass: "vl-rbc-motion-a" | "vl-rbc-motion-b";
  durationSec: number;
  delaySec: number;
  baseY: number;
  scale: number;
  opacity: number;
  staticX: number;
  staticY: number;
  staticRotate: number;
}

const RBC_CELLS: readonly CellSpec[] = [
  {
    id: "rbc-1",
    motionClass: "vl-rbc-motion-a",
    durationSec: 22,
    delaySec: -3,
    baseY: 122,
    scale: 0.96,
    opacity: 0.94,
    staticX: 82,
    staticY: 130,
    staticRotate: -12,
  },
  {
    id: "rbc-2",
    motionClass: "vl-rbc-motion-b",
    durationSec: 26,
    delaySec: -9,
    baseY: 152,
    scale: 0.82,
    opacity: 0.86,
    staticX: 148,
    staticY: 148,
    staticRotate: 14,
  },
  {
    id: "rbc-3",
    motionClass: "vl-rbc-motion-a",
    durationSec: 20,
    delaySec: -14,
    baseY: 132,
    scale: 0.9,
    opacity: 0.9,
    staticX: 214,
    staticY: 120,
    staticRotate: -5,
  },
  {
    id: "rbc-4",
    motionClass: "vl-rbc-motion-b",
    durationSec: 29,
    delaySec: -18,
    baseY: 108,
    scale: 0.76,
    opacity: 0.8,
    staticX: 282,
    staticY: 154,
    staticRotate: 18,
  },
  {
    id: "rbc-5",
    motionClass: "vl-rbc-motion-a",
    durationSec: 24,
    delaySec: -7,
    baseY: 156,
    scale: 0.86,
    opacity: 0.88,
    staticX: 342,
    staticY: 126,
    staticRotate: -16,
  },
];

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return false;
    }
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = (event: MediaQueryListEvent) => setReduced(event.matches);
    setReduced(mql.matches);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  return reduced;
}

function useDocumentHidden(): boolean {
  const [hidden, setHidden] = useState(() => {
    if (typeof document === "undefined") return false;
    return document.visibilityState === "hidden";
  });

  useEffect(() => {
    if (typeof document === "undefined") return;
    const onVisibility = () => setHidden(document.visibilityState === "hidden");
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  return hidden;
}

export interface RbcHeroAnimationProps {
  className?: string;
}

/**
 * Conceptual three-hospital sharing network illustration paired with stylized
 * biconcave erythrocytes drifting along inter-hospital compatibility pathways.
 *
 * Uses CSS GPU transforms only, pauses on hidden tab or `prefers-reduced-motion`,
 * and contains zero fabricated inventories or numerical outputs.
 */
export function RbcHeroAnimation({ className }: RbcHeroAnimationProps) {
  const gradientPrefix = useId().replace(/:/g, "");
  const rimId = `${gradientPrefix}-rim`;
  const dimpleId = `${gradientPrefix}-dimple`;
  const sheenId = `${gradientPrefix}-sheen`;
  const arrowId = `${gradientPrefix}-arrow`;
  const arrowSoftId = `${gradientPrefix}-arrow-soft`;

  const prefersReducedMotion = usePrefersReducedMotion();
  const isDocumentHidden = useDocumentHidden();

  return (
    <figure
      data-testid="rbc-hero-animation"
      data-motion={prefersReducedMotion ? "reduced" : "animated"}
      data-paused={isDocumentHidden ? "true" : "false"}
      className={cn(
        "flex w-full flex-col justify-between gap-2.5 overflow-hidden",
        className,
      )}
    >
      <div className="relative w-full overflow-hidden rounded-[var(--vl-radius-md)] border border-[var(--vl-border)] bg-[var(--vl-rbc-backdrop)]">
        <svg
          viewBox="0 0 420 264"
          className="block h-52 w-full sm:h-60 lg:h-64"
          preserveAspectRatio="xMidYMid meet"
          aria-hidden="true"
          focusable="false"
        >
          <defs>
            <radialGradient id={rimId} cx="42%" cy="38%" r="62%">
              <stop offset="0%" stopColor="#D74259" />
              <stop offset="55%" stopColor="#B4233A" />
              <stop offset="100%" stopColor="#72182C" />
            </radialGradient>

            <radialGradient id={dimpleId} cx="52%" cy="54%" r="58%">
              <stop offset="0%" stopColor="#5C1323" stopOpacity="0.92" />
              <stop offset="68%" stopColor="#8E1E34" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#B4233A" stopOpacity="0" />
            </radialGradient>

            <linearGradient id={sheenId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FCE1E5" stopOpacity="0.48" />
              <stop offset="100%" stopColor="#FCE1E5" stopOpacity="0" />
            </linearGradient>

            <marker
              id={arrowId}
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="5.5"
              markerHeight="5.5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--vl-brand-crimson)" />
            </marker>

            <marker
              id={arrowSoftId}
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="5.5"
              markerHeight="5.5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--vl-ink-muted)" />
            </marker>
          </defs>

          {/* Scientific coordinate grid */}
          <g stroke="var(--vl-rbc-grid)" strokeWidth="1" opacity="0.72">
            <line x1="0" y1="64" x2="420" y2="64" />
            <line x1="0" y1="132" x2="420" y2="132" />
            <line x1="0" y1="200" x2="420" y2="200" />
            <line x1="105" y1="0" x2="105" y2="264" />
            <line x1="210" y1="0" x2="210" y2="264" />
            <line x1="315" y1="0" x2="315" y2="264" />
          </g>

          {/* Stylized biological sharing channel connecting hospitals */}
          <path
            d="M -20 108 C 95 72, 195 174, 290 132 C 350 104, 392 108, 440 122 L 440 190 C 388 174, 342 168, 286 196 C 188 238, 94 146, -20 178 Z"
            fill="var(--vl-rbc-vessel)"
            opacity="0.82"
          />
          <path
            d="M -20 108 C 95 72, 195 174, 290 132 C 350 104, 392 108, 440 122"
            fill="none"
            stroke="var(--vl-rbc-vessel-edge)"
            strokeWidth="1.2"
          />
          <path
            d="M -20 178 C 94 146, 188 238, 286 196 C 342 168, 388 174, 440 190"
            fill="none"
            stroke="var(--vl-rbc-vessel-edge)"
            strokeWidth="1.2"
          />

          {/* Drifting erythrocytes */}
          {RBC_CELLS.map((cell) => {
            const cellStyle = prefersReducedMotion
              ? undefined
              : ({
                  "--vl-rbc-duration": `${cell.durationSec}s`,
                  "--vl-rbc-delay": `${cell.delaySec}s`,
                } as CSSProperties);

            return (
              <g
                key={cell.id}
                transform={
                  prefersReducedMotion
                    ? `translate(${cell.staticX} ${cell.staticY}) rotate(${cell.staticRotate})`
                    : `translate(0 ${cell.baseY})`
                }
              >
                <g
                  className={prefersReducedMotion ? undefined : cell.motionClass}
                  style={cellStyle}
                  opacity={cell.opacity}
                >
                  <g transform={`scale(${cell.scale})`}>
                    <ellipse
                      cx="0"
                      cy="0"
                      rx="19"
                      ry="13"
                      fill={`url(#${rimId})`}
                      stroke="#681427"
                      strokeOpacity="0.35"
                      strokeWidth="0.9"
                    />
                    <ellipse cx="0.5" cy="0.5" rx="9.5" ry="5.8" fill={`url(#${dimpleId})`} />
                    <path
                      d="M -13 -5 C -7 -9.5, 5 -9.8, 12.5 -5.4"
                      fill="none"
                      stroke={`url(#${sheenId})`}
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                  </g>
                </g>
              </g>
            );
          })}

          {/* Inter-hospital directional sharing links */}
          <path
            d="M 118 76 C 174 52, 244 52, 298 76"
            fill="none"
            stroke="var(--vl-brand-crimson)"
            strokeWidth="2.1"
            markerEnd={`url(#${arrowId})`}
          />
          <path
            d="M 96 106 C 122 148, 152 178, 182 192"
            fill="none"
            stroke="var(--vl-ink-muted)"
            strokeWidth="1.6"
            strokeDasharray="4 4"
            markerEnd={`url(#${arrowSoftId})`}
          />
          <path
            d="M 244 192 C 276 176, 304 146, 326 108"
            fill="none"
            stroke="var(--vl-brand-crimson)"
            strokeWidth="2"
            markerEnd={`url(#${arrowId})`}
          />

          {/* Label on compatible transfer */}
          <rect
            x="148"
            y="34"
            width="124"
            height="20"
            rx="10"
            fill="var(--vl-bg-surface)"
            stroke="var(--vl-border-strong)"
            strokeWidth="1"
          />
          <text
            x="210"
            y="47"
            textAnchor="middle"
            fontSize="9.5"
            fontWeight="600"
            fill="var(--vl-brand-crimson-text)"
          >
            Compatible transfer
          </text>

          {/* Hospital A: Compatible surplus & offer decision */}
          <g>
            <rect
              x="16"
              y="56"
              width="102"
              height="52"
              rx="8"
              fill="var(--vl-bg-surface)"
              stroke="var(--vl-brand-crimson)"
              strokeWidth="1.6"
            />
            <text
              x="67"
              y="74"
              textAnchor="middle"
              fontSize="11"
              fontWeight="700"
              fill="var(--vl-ink-primary)"
            >
              Hospital A
            </text>
            <text
              x="67"
              y="88"
              textAnchor="middle"
              fontSize="9.5"
              fill="var(--vl-ink-secondary)"
            >
              Surplus + Reserve
            </text>
            <text
              x="67"
              y="101"
              textAnchor="middle"
              fontSize="8.8"
              fontFamily="var(--vl-font-mono)"
              fill="var(--vl-brand-crimson-text)"
            >
              offer a_A in &#123;0, 0.5, 1&#125;
            </text>
          </g>

          {/* Hospital B: Uncertain demand surge */}
          <g>
            <rect
              x="302"
              y="56"
              width="102"
              height="52"
              rx="8"
              fill="var(--vl-bg-surface)"
              stroke="var(--vl-warning-border)"
              strokeWidth="1.6"
            />
            <text
              x="353"
              y="74"
              textAnchor="middle"
              fontSize="11"
              fontWeight="700"
              fill="var(--vl-ink-primary)"
            >
              Hospital B
            </text>
            <text
              x="353"
              y="88"
              textAnchor="middle"
              fontSize="9.5"
              fill="var(--vl-ink-secondary)"
            >
              Demand Surge Context
            </text>
            <text
              x="353"
              y="101"
              textAnchor="middle"
              fontSize="8.8"
              fontFamily="var(--vl-font-mono)"
              fill="var(--vl-warning-fg)"
            >
              gate a_B in &#123;0, 0.5, 1&#125;
            </text>
          </g>

          {/* Hospital C: Reserve buffer & strategic trade-off */}
          <g>
            <rect
              x="156"
              y="188"
              width="112"
              height="54"
              rx="8"
              fill="var(--vl-bg-surface)"
              stroke="var(--vl-border-strong)"
              strokeWidth="1.6"
            />
            <text
              x="212"
              y="206"
              textAnchor="middle"
              fontSize="11"
              fontWeight="700"
              fill="var(--vl-ink-primary)"
            >
              Hospital C
            </text>
            <text
              x="212"
              y="220"
              textAnchor="middle"
              fontSize="9.5"
              fill="var(--vl-ink-secondary)"
            >
              Independent Buffer
            </text>
            <text
              x="212"
              y="233"
              textAnchor="middle"
              fontSize="8.8"
              fontFamily="var(--vl-font-mono)"
              fill="var(--vl-ink-muted)"
            >
              choice a_C vs exposure
            </text>
          </g>
        </svg>
      </div>

      <figcaption className="flex flex-wrap items-center justify-between gap-2 px-0.5 text-[11px] text-[var(--vl-ink-secondary)]">
        <span>Illustrative 3-hospital network &amp; laminar erythrocyte flow (non-numerical)</span>
        <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--vl-ink-muted)]">
          {prefersReducedMotion ? "Static mode" : "Laminar flow"}
        </span>
      </figcaption>
    </figure>
  );
}
