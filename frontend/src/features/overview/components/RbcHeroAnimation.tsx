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
    scale: 0.85,
    opacity: 0.72,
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
    scale: 0.74,
    opacity: 0.65,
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
    scale: 0.8,
    opacity: 0.7,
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
    scale: 0.68,
    opacity: 0.6,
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
    scale: 0.76,
    opacity: 0.68,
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
          viewBox="0 0 420 272"
          className="block h-56 w-full sm:h-64 lg:h-[17.5rem]"
          preserveAspectRatio="xMidYMid meet"
          aria-hidden="true"
          focusable="false"
        >
          <defs>
            <radialGradient id={rimId} cx="42%" cy="38%" r="62%">
              <stop offset="0%" stopColor="#F43F5E" />
              <stop offset="55%" stopColor="#E11D48" />
              <stop offset="100%" stopColor="#881337" />
            </radialGradient>

            <radialGradient id={dimpleId} cx="52%" cy="54%" r="58%">
              <stop offset="0%" stopColor="#4C0519" stopOpacity="0.92" />
              <stop offset="68%" stopColor="#9F1239" stopOpacity="0.7" />
              <stop offset="100%" stopColor="#E11D48" stopOpacity="0" />
            </radialGradient>

            <linearGradient id={sheenId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFE4E6" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#FFE4E6" stopOpacity="0" />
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
              markerWidth="5"
              markerHeight="5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--vl-ink-muted)" />
            </marker>
          </defs>

          {/* Subtle coordinate grid */}
          <g stroke="var(--vl-rbc-grid)" strokeWidth="1" opacity="0.55">
            <line x1="0" y1="68" x2="420" y2="68" />
            <line x1="0" y1="136" x2="420" y2="136" />
            <line x1="0" y1="204" x2="420" y2="204" />
            <line x1="105" y1="0" x2="105" y2="272" />
            <line x1="210" y1="0" x2="210" y2="272" />
            <line x1="315" y1="0" x2="315" y2="272" />
          </g>

          {/* Concentric network ring */}
          <circle
            cx="210"
            cy="140"
            r="96"
            fill="none"
            stroke="var(--vl-brand-crimson)"
            strokeOpacity="0.16"
            strokeWidth="1"
          />
          <circle
            cx="210"
            cy="140"
            r="128"
            fill="none"
            stroke="var(--vl-border)"
            strokeOpacity="0.5"
            strokeWidth="1"
          />

          {/* Subtle biological sharing channel */}
          <path
            d="M -20 112 C 95 76, 195 178, 290 136 C 350 108, 392 112, 440 126 L 440 192 C 388 176, 342 170, 286 198 C 188 240, 94 148, -20 180 Z"
            fill="var(--vl-rbc-vessel)"
            opacity="0.45"
          />
          <path
            d="M -20 112 C 95 76, 195 178, 290 136 C 350 108, 392 112, 440 126"
            fill="none"
            stroke="var(--vl-rbc-vessel-edge)"
            strokeWidth="1"
            opacity="0.65"
          />
          <path
            d="M -20 180 C 94 148, 188 240, 286 198 C 342 170, 388 176, 440 192"
            fill="none"
            stroke="var(--vl-rbc-vessel-edge)"
            strokeWidth="1"
            opacity="0.65"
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
                      rx="16"
                      ry="11"
                      fill={`url(#${rimId})`}
                      stroke="#4C0519"
                      strokeOpacity="0.4"
                      strokeWidth="0.9"
                    />
                    <ellipse cx="0.5" cy="0.5" rx="8" ry="4.8" fill={`url(#${dimpleId})`} />
                    <path
                      d="M -10.5 -4.2 C -5.5 -8, 4 -8.2, 10.5 -4.5"
                      fill="none"
                      stroke={`url(#${sheenId})`}
                      strokeWidth="1.4"
                      strokeLinecap="round"
                    />
                  </g>
                </g>
              </g>
            );
          })}

          {/* Neutral dashed compatibility relationships */}
          <path
            d="M 142 52 C 98 72, 76 112, 72 152"
            fill="none"
            stroke="var(--vl-ink-muted)"
            strokeWidth="1.5"
            strokeDasharray="4 4"
            markerEnd={`url(#${arrowSoftId})`}
          />
          <path
            d="M 146 206 C 188 220, 232 220, 274 206"
            fill="none"
            stroke="var(--vl-ink-muted)"
            strokeWidth="1.5"
            strokeDasharray="4 4"
            markerEnd={`url(#${arrowSoftId})`}
          />

          {/* Red solid directional blood-flow pathway (Hospital A -> Hospital B) */}
          <path
            d="M 278 52 C 322 72, 344 112, 348 152"
            fill="none"
            stroke="var(--vl-brand-crimson)"
            strokeWidth="2.1"
            markerEnd={`url(#${arrowId})`}
          />

          {/* Center blood drop emblem */}
          <circle
            cx="210"
            cy="138"
            r="16"
            fill="var(--vl-bg-surface)"
            stroke="var(--vl-border)"
            strokeWidth="1"
          />
          <path
            d="M210 128.5C210 128.5 204 135.6 204 139.8C204 143.2 206.7 146 210 146C213.3 146 216 143.2 216 139.8C216 135.6 210 128.5 210 128.5Z"
            fill="var(--vl-brand-crimson)"
          />

          {/* Hospital A (Top Center): Surplus + Reserve */}
          <g>
            <rect
              x="140"
              y="18"
              width="140"
              height="56"
              rx="8"
              fill="var(--vl-bg-surface)"
              stroke="var(--vl-brand-crimson)"
              strokeWidth="1.4"
            />
            <text
              x="210"
              y="36"
              textAnchor="middle"
              fontSize="11"
              fontWeight="700"
              fill="var(--vl-ink-primary)"
            >
              Hospital A
            </text>
            <text
              x="210"
              y="50"
              textAnchor="middle"
              fontSize="9.2"
              fill="var(--vl-ink-secondary)"
            >
              Surplus · Reserve
            </text>
            <text
              x="210"
              y="64"
              textAnchor="middle"
              fontSize="7.6"
              fontFamily="var(--vl-font-mono)"
              fill="var(--vl-brand-crimson-text)"
            >
              offer a_A in &#123;0, 0.5, 1&#125;
            </text>
          </g>

          {/* Hospital C (Bottom Left): Independent Buffer */}
          <g>
            <rect
              x="14"
              y="158"
              width="132"
              height="56"
              rx="8"
              fill="var(--vl-bg-surface)"
              stroke="var(--vl-border-strong)"
              strokeWidth="1.4"
            />
            <text
              x="80"
              y="176"
              textAnchor="middle"
              fontSize="11"
              fontWeight="700"
              fill="var(--vl-ink-primary)"
            >
              Hospital C
            </text>
            <text
              x="80"
              y="190"
              textAnchor="middle"
              fontSize="9"
              fill="var(--vl-ink-secondary)"
            >
              Independent Buffer
            </text>
            <text
              x="80"
              y="204"
              textAnchor="middle"
              fontSize="7.6"
              fontFamily="var(--vl-font-mono)"
              fill="var(--vl-ink-muted)"
            >
              choice a_C vs exposure
            </text>
          </g>

          {/* Hospital B (Bottom Right): Demand Surge Context */}
          <g>
            <rect
              x="274"
              y="158"
              width="132"
              height="56"
              rx="8"
              fill="var(--vl-bg-surface)"
              stroke="var(--vl-warning-border)"
              strokeWidth="1.4"
            />
            <text
              x="340"
              y="176"
              textAnchor="middle"
              fontSize="11"
              fontWeight="700"
              fill="var(--vl-ink-primary)"
            >
              Hospital B
            </text>
            <text
              x="340"
              y="190"
              textAnchor="middle"
              fontSize="9"
              fill="var(--vl-ink-secondary)"
            >
              Demand Surge Context
            </text>
            <text
              x="340"
              y="204"
              textAnchor="middle"
              fontSize="7.6"
              fontFamily="var(--vl-font-mono)"
              fill="var(--vl-warning-fg)"
            >
              gate a_B in &#123;0, 0.5, 1&#125;
            </text>
          </g>
        </svg>
      </div>

      <figcaption className="flex flex-wrap items-center justify-between gap-2 px-0.5 text-[11px] text-[var(--vl-ink-secondary)]">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[var(--vl-brand-crimson)]" aria-hidden="true" />
            <span>Flow</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block w-3 border-t border-dashed border-[var(--vl-ink-muted)]"
              aria-hidden="true"
            />
            <span>Compatibility</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[var(--vl-ink-muted)]" aria-hidden="true" />
            <span>Buffer</span>
          </span>
        </div>
        <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--vl-ink-muted)]">
          {prefersReducedMotion ? "Static mode" : "Laminar flow"}
        </span>
      </figcaption>
    </figure>
  );
}
