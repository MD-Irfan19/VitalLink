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
    baseY: 112,
    scale: 1.0,
    opacity: 0.94,
    staticX: 74,
    staticY: 118,
    staticRotate: -12,
  },
  {
    id: "rbc-2",
    motionClass: "vl-rbc-motion-b",
    durationSec: 26,
    delaySec: -9,
    baseY: 146,
    scale: 0.84,
    opacity: 0.86,
    staticX: 152,
    staticY: 142,
    staticRotate: 14,
  },
  {
    id: "rbc-3",
    motionClass: "vl-rbc-motion-a",
    durationSec: 20,
    delaySec: -14,
    baseY: 126,
    scale: 0.92,
    opacity: 0.9,
    staticX: 220,
    staticY: 114,
    staticRotate: -5,
  },
  {
    id: "rbc-4",
    motionClass: "vl-rbc-motion-b",
    durationSec: 29,
    delaySec: -18,
    baseY: 102,
    scale: 0.76,
    opacity: 0.78,
    staticX: 288,
    staticY: 148,
    staticRotate: 18,
  },
  {
    id: "rbc-5",
    motionClass: "vl-rbc-motion-a",
    durationSec: 24,
    delaySec: -7,
    baseY: 152,
    scale: 0.88,
    opacity: 0.88,
    staticX: 344,
    staticY: 120,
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
 * Restrained medical-scientific illustration of biconcave erythrocytes drifting
 * through a stylized laminar inter-hospital sharing pathway.
 *
 * Uses pure CSS GPU transforms and respects `prefers-reduced-motion` and tab visibility.
 */
export function RbcHeroAnimation({ className }: RbcHeroAnimationProps) {
  const gradientPrefix = useId().replace(/:/g, "");
  const rimId = `${gradientPrefix}-rim`;
  const dimpleId = `${gradientPrefix}-dimple`;
  const sheenId = `${gradientPrefix}-sheen`;

  const prefersReducedMotion = usePrefersReducedMotion();
  const isDocumentHidden = useDocumentHidden();

  return (
    <figure
      data-testid="rbc-hero-animation"
      data-motion={prefersReducedMotion ? "reduced" : "animated"}
      data-paused={isDocumentHidden ? "true" : "false"}
      className={cn(
        "flex w-full flex-col justify-between gap-2 overflow-hidden",
        className,
      )}
    >
      <div className="relative w-full overflow-hidden rounded-[var(--vl-radius-md)] border border-[var(--vl-border)] bg-[var(--vl-rbc-backdrop)]">
        <svg
          viewBox="0 0 420 240"
          className="block h-44 w-full sm:h-52 lg:h-56"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
          focusable="false"
        >
          <defs>
            {/* Outer biconcave disc shading */}
            <radialGradient id={rimId} cx="42%" cy="38%" r="62%">
              <stop offset="0%" stopColor="#D74259" />
              <stop offset="55%" stopColor="#B4233A" />
              <stop offset="100%" stopColor="#72182C" />
            </radialGradient>

            {/* Recessed central pallor dimple */}
            <radialGradient id={dimpleId} cx="52%" cy="54%" r="58%">
              <stop offset="0%" stopColor="#5C1323" stopOpacity="0.92" />
              <stop offset="68%" stopColor="#8E1E34" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#B4233A" stopOpacity="0" />
            </radialGradient>

            {/* Restrained rim highlight */}
            <linearGradient id={sheenId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FCE1E5" stopOpacity="0.48" />
              <stop offset="100%" stopColor="#FCE1E5" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Subtle scientific coordinate grid */}
          <g stroke="var(--vl-rbc-grid)" strokeWidth="1" opacity="0.75">
            <line x1="0" y1="60" x2="420" y2="60" />
            <line x1="0" y1="120" x2="420" y2="120" />
            <line x1="0" y1="180" x2="420" y2="180" />
            <line x1="105" y1="0" x2="105" y2="240" />
            <line x1="210" y1="0" x2="210" y2="240" />
            <line x1="315" y1="0" x2="315" y2="240" />
          </g>

          {/* Stylized laminar vessel / sharing pathway */}
          <path
            d="M -20 96 C 95 62, 195 162, 290 120 C 350 93, 392 98, 440 112 L 440 180 C 388 164, 342 158, 286 184 C 188 226, 94 134, -20 166 Z"
            fill="var(--vl-rbc-vessel)"
            opacity="0.82"
          />
          <path
            d="M -20 96 C 95 62, 195 162, 290 120 C 350 93, 392 98, 440 112"
            fill="none"
            stroke="var(--vl-rbc-vessel-edge)"
            strokeWidth="1.25"
          />
          <path
            d="M -20 166 C 94 134, 188 226, 286 184 C 342 158, 388 164, 440 180"
            fill="none"
            stroke="var(--vl-rbc-vessel-edge)"
            strokeWidth="1.25"
          />

          {/* Faint three-hospital combinatorial overlay nodes */}
          <g opacity="0.45">
            <path
              d="M 78 52 L 214 38 L 348 64"
              fill="none"
              stroke="var(--vl-brand-crimson)"
              strokeWidth="1"
              strokeDasharray="3 4"
            />
            <circle
              cx="78"
              cy="52"
              r="3.5"
              fill="var(--vl-bg-surface)"
              stroke="var(--vl-brand-crimson)"
              strokeWidth="1.25"
            />
            <circle
              cx="214"
              cy="38"
              r="3.5"
              fill="var(--vl-bg-surface)"
              stroke="var(--vl-brand-crimson)"
              strokeWidth="1.25"
            />
            <circle
              cx="348"
              cy="64"
              r="3.5"
              fill="var(--vl-bg-surface)"
              stroke="var(--vl-brand-crimson)"
              strokeWidth="1.25"
            />
          </g>

          {/* Biconcave erythrocytes */}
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
                    {/* Outer biconcave disc body */}
                    <ellipse
                      cx="0"
                      cy="0"
                      rx="21"
                      ry="14.5"
                      fill={`url(#${rimId})`}
                      stroke="#681427"
                      strokeOpacity="0.35"
                      strokeWidth="0.9"
                    />
                    {/* Central pallor depression */}
                    <ellipse
                      cx="0.5"
                      cy="0.5"
                      rx="10.5"
                      ry="6.4"
                      fill={`url(#${dimpleId})`}
                    />
                    {/* Subtle specular rim arc */}
                    <path
                      d="M -14 -5.5 C -8 -10.5, 6 -10.8, 13.5 -6"
                      fill="none"
                      stroke={`url(#${sheenId})`}
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    />
                  </g>
                </g>
              </g>
            );
          })}
        </svg>
      </div>

      <figcaption className="flex items-center justify-between gap-2 px-0.5 text-[11px] text-[var(--vl-ink-secondary)]">
        <span>Illustrative erythrocyte flow &amp; network transfer topology</span>
        <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--vl-ink-muted)]">
          {prefersReducedMotion ? "Static mode" : "Laminar flow"}
        </span>
      </figcaption>
    </figure>
  );
}
