import { ArrowRight } from "lucide-react";
import { Link } from "react-router";

import { PLATFORM_COPY } from "../content";
import { useReducedMotion } from "../hooks";

export function LandingPlatform() {
  const reducedMotion = useReducedMotion();

  return (
    <section
      id="platform"
      aria-labelledby="platform-heading"
      className="relative overflow-hidden border-b border-[var(--vl-land-grid)] bg-[var(--vl-land-bg)] py-20 text-[var(--vl-land-ink)] sm:py-28 lg:py-32"
    >
      {/* Left & Right Stepped Pixel-Matrix Curtains */}
      <div
        aria-hidden="true"
        className="vl-pixel-curtain-emerald pointer-events-none absolute inset-y-0 left-0 hidden w-[max(24px,calc(50%-648px))] border-r border-[var(--vl-land-emerald)]/30 opacity-65 xl:block"
      />
      <div
        aria-hidden="true"
        className="vl-pixel-curtain-crimson pointer-events-none absolute inset-y-0 right-0 hidden w-[max(24px,calc(50%-648px))] border-l border-[var(--vl-land-crimson)]/30 opacity-65 xl:block"
      />

      <div className="vl-land-frame relative z-10">
        {/* Centered Eyebrow, H2 & Subcopy */}
        <div data-reveal className="mx-auto max-w-3xl text-center">
          <div className="mb-4 font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--vl-land-emerald-text)]">
            + {PLATFORM_COPY.eyebrow}
          </div>
          <h2
            id="platform-heading"
            className="text-balance text-[clamp(2rem,4.5vw,3.5rem)] font-medium leading-[1.06] tracking-[-0.035em] text-[var(--vl-land-ink)]"
          >
            {PLATFORM_COPY.headline}
          </h2>
          <p className="mx-auto mt-5 max-w-2xl text-pretty text-base leading-relaxed text-[var(--vl-land-ink-secondary)] sm:text-lg">
            {PLATFORM_COPY.summary}
          </p>
        </div>

        {/* Centered Architectural Showcase Window */}
        <div
          data-reveal
          style={{ boxShadow: "var(--vl-land-window-shadow)" }}
          className="mx-auto mt-12 max-w-5xl border border-[var(--vl-land-grid-strong)] bg-[var(--vl-land-surface)] sm:mt-14"
        >
          {/* Minimal window chrome */}
          <div className="flex items-center justify-between border-b border-[var(--vl-land-grid)] bg-[var(--vl-land-surface-elevated)] px-4 py-2.5">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[var(--vl-land-grid-strong)]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[var(--vl-land-grid-strong)]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[var(--vl-land-grid-strong)]" />
            </div>
            <div className="font-mono text-[11px] tracking-[0.06em] text-[var(--vl-land-ink-muted)]">
              vitallink-clearing-engine :: two-stage solver
            </div>
            <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--vl-land-emerald-text)]">
              {PLATFORM_COPY.telemetryBadge}
            </div>
          </div>

          {/* Animated SVG Network Clearing Topology (token & currentColor backed) */}
          <div className="grid grid-cols-1 divide-y divide-[var(--vl-land-grid)] lg:grid-cols-[1.5fr_1fr] lg:divide-x lg:divide-y-0">
            <div className="relative p-5 sm:p-7">
              <svg
                role="img"
                aria-label="VitalLink two-stage blood clearing diagram showing Stage 1 local ABO/Rh fulfillment followed by Stage 2 min-cost flow network transfers"
                viewBox="0 0 640 310"
                className="h-auto w-full text-[var(--vl-land-ink)]"
              >
                {/* Architectural background grid lines */}
                <g stroke="var(--vl-land-grid)" strokeOpacity="0.65" strokeWidth="1">
                  <line x1="0" y1="78" x2="640" y2="78" />
                  <line x1="0" y1="155" x2="640" y2="155" />
                  <line x1="0" y1="232" x2="640" y2="232" />
                  <line x1="214" y1="0" x2="214" y2="310" />
                  <line x1="428" y1="0" x2="428" y2="310" />
                </g>

                {/* Stage Headers */}
                <text
                  x="16"
                  y="24"
                  fill="var(--vl-land-ink-muted)"
                  fontSize="10"
                  fontFamily="ui-monospace, monospace"
                >
                  STAGE 01 · LOCAL INVENTORY PRIORITY
                </text>
                <text
                  x="234"
                  y="24"
                  fill="var(--vl-land-emerald-text)"
                  fontSize="10"
                  fontFamily="ui-monospace, monospace"
                >
                  STAGE 02 · SIMPLEMINCOSTFLOW CLEARING
                </text>
                <text
                  x="448"
                  y="24"
                  fill="var(--vl-land-crimson-text)"
                  fontSize="10"
                  fontFamily="ui-monospace, monospace"
                >
                  MECHANISM OUTCOMES (M0–M3)
                </text>

                {/* Local fulfillment nodes */}
                {[
                  { y: 68, code: "H1", blood: "O− Surplus", val: "14 units" },
                  { y: 146, code: "H2", blood: "A+ Demand", val: "−6 shortage" },
                  { y: 224, code: "H3", blood: "AB+ Sink", val: "−4 shortage" },
                ].map((row) => (
                  <g key={row.code} transform={`translate(18 ${row.y})`}>
                    <rect
                      width="176"
                      height="52"
                      fill="var(--vl-land-surface-elevated)"
                      stroke="var(--vl-land-grid-strong)"
                    />
                    <rect width="4" height="52" fill="var(--vl-land-crimson)" />
                    <text x="16" y="22" fill="currentColor" fontSize="12" fontWeight="600">
                      {row.code} · {row.blood}
                    </text>
                    <text
                      x="16"
                      y="39"
                      fill="var(--vl-land-ink-secondary)"
                      fontSize="10"
                      fontFamily="ui-monospace, monospace"
                    >
                      {row.val}
                    </text>
                  </g>
                ))}

                {/* Clearing flow paths */}
                <path
                  d="M 194 94 C 265 94, 290 172, 392 172"
                  fill="none"
                  stroke="var(--vl-land-crimson)"
                  strokeWidth="2"
                  strokeDasharray={reducedMotion ? undefined : "5 5"}
                />
                <path
                  d="M 194 94 C 270 94, 290 250, 392 250"
                  fill="none"
                  stroke="var(--vl-land-emerald-text)"
                  strokeWidth="2"
                  strokeDasharray={reducedMotion ? undefined : "5 5"}
                />
                <circle
                  cx="310"
                  cy="148"
                  r="24"
                  fill="var(--vl-land-surface)"
                  stroke="var(--vl-land-emerald-text)"
                  strokeWidth="1.25"
                />
                <text
                  x="310"
                  y="145"
                  textAnchor="middle"
                  fill="currentColor"
                  fontSize="9"
                  fontFamily="ui-monospace, monospace"
                >
                  MCF
                </text>
                <text
                  x="310"
                  y="157"
                  textAnchor="middle"
                  fill="var(--vl-land-emerald-text)"
                  fontSize="8"
                  fontFamily="ui-monospace, monospace"
                >
                  exact
                </text>

                {/* Outcome matrix cells */}
                {[
                  { y: 68, m: "M0", desc: "Baseline Autarky", tag: "c = 0" },
                  { y: 146, m: "M1", desc: "Unrestricted Pool", tag: "Free-riding risk" },
                  { y: 224, m: "M2", desc: "Reciprocal Inflow Cap", tag: "Verified clearing" },
                ].map((m) => (
                  <g key={m.m} transform={`translate(442 ${m.y})`}>
                    <rect
                      width="180"
                      height="52"
                      fill="var(--vl-land-surface-elevated)"
                      stroke="var(--vl-land-grid-strong)"
                    />
                    <text
                      x="14"
                      y="22"
                      fill="var(--vl-land-crimson-text)"
                      fontSize="11"
                      fontFamily="ui-monospace, monospace"
                      fontWeight="600"
                    >
                      {m.m} · {m.desc}
                    </text>
                    <text
                      x="14"
                      y="39"
                      fill="var(--vl-land-ink-secondary)"
                      fontSize="10"
                      fontFamily="ui-monospace, monospace"
                    >
                      {m.tag}
                    </text>
                  </g>
                ))}
              </svg>
            </div>

            {/* Right architectural inspection readout */}
            <div className="flex flex-col justify-between bg-[var(--vl-land-surface-elevated)] p-6">
              <div className="space-y-5">
                <div className="border-b border-[var(--vl-land-grid)] pb-4">
                  <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--vl-land-ink-muted)]">
                    Deterministic Verification
                  </div>
                  <div className="mt-1 text-2xl font-medium tracking-[-0.03em] text-[var(--vl-land-ink)]">
                    500 / 500 MILP Parity
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--vl-land-ink-secondary)]">
                    Random sharing instances cross-checked against an independent scipy.optimize.milp formulation.
                  </p>
                </div>

                <div className="space-y-3 font-mono text-xs">
                  <div className="flex items-center justify-between border border-[var(--vl-land-grid)] bg-[var(--vl-land-surface)] px-3 py-2">
                    <span className="text-[var(--vl-land-ink-secondary)]">Antigens modeled</span>
                    <span className="text-[var(--vl-land-ink)]">A, B, RhD</span>
                  </div>
                  <div className="flex items-center justify-between border border-[var(--vl-land-grid)] bg-[var(--vl-land-surface)] px-3 py-2">
                    <span className="text-[var(--vl-land-ink-secondary)]">Compatible pairs</span>
                    <span className="text-[var(--vl-land-emerald-text)]">27 / 64</span>
                  </div>
                  <div className="flex items-center justify-between border border-[var(--vl-land-grid)] bg-[var(--vl-land-surface)] px-3 py-2">
                    <span className="text-[var(--vl-land-ink-secondary)]">3-hospital profiles</span>
                    <span className="text-[var(--vl-land-crimson-text)]">27 ({`{0, 0.5, 1}`}^3)</span>
                  </div>
                </div>
              </div>

              <div className="mt-6 border-t border-[var(--vl-land-grid)] pt-4 font-mono text-[11px] text-[var(--vl-land-ink-muted)]">
                Synthetic PRBC supply-demand specification · No clinical guidance
              </div>
            </div>
          </div>
        </div>

        {/* Centered CTA Button below platform frame */}
        <div className="mt-10 flex justify-center">
          <Link to={PLATFORM_COPY.ctaTo} className="vl-land-btn-primary">
            <ArrowRight className="vl-land-btn-arrow h-4 w-4" aria-hidden="true" />
            <span>{PLATFORM_COPY.ctaLabel}</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
