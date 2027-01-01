import { useEffect, useRef, useState, type MouseEvent } from "react";
import { ArrowRight } from "lucide-react";
import { Link, useNavigate } from "react-router";

import { CLOSING_CTA_COPY } from "../content";
import { useReducedMotion } from "../hooks";

export function LandingClosingCta() {
  const navigate = useNavigate();
  const reducedMotion = useReducedMotion();
  const [engaged, setEngaged] = useState(false);
  const [pulsing, setPulsing] = useState(false);
  const [pulseOrigin, setPulseOrigin] = useState<{ x: number; y: number } | null>(null);
  const navTimerRef = useRef<number | null>(null);
  const buttonRef = useRef<HTMLAnchorElement | null>(null);

  useEffect(() => {
    return () => {
      if (navTimerRef.current !== null) {
        window.clearTimeout(navTimerRef.current);
      }
    };
  }, []);

  const handleEnterClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) {
      return;
    }

    if (reducedMotion) {
      return;
    }

    event.preventDefault();

    if (pulsing || navTimerRef.current !== null) {
      return;
    }

    const rect = buttonRef.current?.getBoundingClientRect();
    setPulseOrigin({
      x: rect ? rect.left + rect.width / 2 : window.innerWidth / 2,
      y: rect ? rect.top + rect.height / 2 : window.innerHeight / 2,
    });
    setPulsing(true);

    navTimerRef.current = window.setTimeout(() => {
      navTimerRef.current = null;
      navigate(CLOSING_CTA_COPY.to);
    }, 520);
  };

  return (
    <section
      aria-labelledby="closing-cta-heading"
      className="relative overflow-hidden border-b border-[var(--vl-land-grid)] bg-[var(--vl-land-bg)] py-24 text-[var(--vl-land-ink)] sm:py-32"
    >
      {/* Bottom-Right Stepped Pixel Wave Accent */}
      <div
        aria-hidden="true"
        className="vl-pixel-curtain-crimson pointer-events-none absolute bottom-0 right-0 h-44 w-72 border-l border-t border-[var(--vl-land-crimson)]/30 opacity-50 sm:h-60 sm:w-[420px]"
      />

      <div className="vl-land-frame relative z-10">
        <div
          data-testid="landing-cta-stage"
          data-engaged={engaged ? "true" : "false"}
          data-reveal
          className="relative grid grid-cols-1 gap-12 border border-[var(--vl-land-grid-strong)] bg-[var(--vl-land-surface)]/95 p-8 shadow-[var(--vl-shadow-sm)] sm:p-12 lg:grid-cols-[minmax(0,1.35fr)_minmax(260px,0.85fr)] lg:items-center lg:p-16"
        >
          <div>
            <div className="mb-4 font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--vl-land-crimson-text)]">
              + ENTER THE WORKSPACE
            </div>
            <h2
              id="closing-cta-heading"
              className="text-balance text-[clamp(2rem,4.5vw,3.5rem)] font-medium leading-[1.06] tracking-[-0.035em] text-[var(--vl-land-ink)]"
            >
              {CLOSING_CTA_COPY.headline}
            </h2>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[var(--vl-land-ink-secondary)] sm:text-lg">
              {CLOSING_CTA_COPY.description}
            </p>

            <div className="mt-9 inline-flex flex-wrap items-center gap-5">
              <Link
                ref={buttonRef}
                to={CLOSING_CTA_COPY.to}
                onMouseEnter={() => setEngaged(true)}
                onMouseLeave={() => setEngaged(false)}
                onFocus={() => setEngaged(true)}
                onBlur={() => setEngaged(false)}
                onClick={handleEnterClick}
                className="vl-land-btn-primary px-7 py-4 text-base"
              >
                <ArrowRight className="vl-land-btn-arrow h-4 w-4" aria-hidden="true" />
                <span>{CLOSING_CTA_COPY.buttonLabel}</span>
              </Link>

              <span className="font-mono text-xs text-[var(--vl-land-ink-muted)]">
                Routes straight to /overview workspace
              </span>
            </div>
          </div>

          {/* Interactive 3-Hospital Link-Up Matrix (token & currentColor backed SVG) */}
          <div
            aria-hidden="true"
            className="flex flex-col items-center justify-center border border-[var(--vl-land-grid)] bg-[var(--vl-land-surface-elevated)] p-6 text-[var(--vl-land-ink-secondary)]"
          >
            <svg viewBox="0 0 260 150" className="h-auto w-full max-w-[260px]">
              <line
                x1="48"
                y1="42"
                x2="212"
                y2="42"
                stroke={engaged ? "var(--vl-land-crimson)" : "var(--vl-land-grid-strong)"}
                strokeWidth={engaged ? "2" : "1"}
                strokeDasharray={engaged ? "none" : "4 4"}
              />
              <line
                x1="48"
                y1="42"
                x2="130"
                y2="114"
                stroke={engaged ? "var(--vl-land-emerald-text)" : "var(--vl-land-grid-strong)"}
                strokeWidth={engaged ? "2" : "1"}
                strokeDasharray={engaged ? "none" : "4 4"}
              />
              <line
                x1="212"
                y1="42"
                x2="130"
                y2="114"
                stroke={engaged ? "var(--vl-land-crimson)" : "var(--vl-land-grid-strong)"}
                strokeWidth={engaged ? "2" : "1"}
                strokeDasharray={engaged ? "none" : "4 4"}
              />

              {[
                { x: 48, y: 42, id: "H1", blood: "O−" },
                { x: 212, y: 42, id: "H2", blood: "A+" },
                { x: 130, y: 114, id: "H3", blood: "AB+" },
              ].map((dot) => (
                <g key={dot.id} transform={`translate(${dot.x} ${dot.y})`}>
                  <circle
                    r={engaged ? 16 : 12}
                    fill="var(--vl-land-surface)"
                    stroke={engaged ? "var(--vl-land-crimson-text)" : "var(--vl-land-grid-strong)"}
                    strokeWidth="1.5"
                  />
                  <circle
                    r="4.5"
                    fill={engaged ? "var(--vl-land-crimson)" : "var(--vl-land-ink-muted)"}
                  />
                  <text
                    x="0"
                    y="-22"
                    textAnchor="middle"
                    fill="currentColor"
                    fontSize="9"
                    fontFamily="ui-monospace, monospace"
                  >
                    {dot.id} ({dot.blood})
                  </text>
                </g>
              ))}
            </svg>
            <div className="mt-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--vl-land-ink-muted)]">
              {engaged ? "3-node network linked" : "Hover CTA to link hospital ring"}
            </div>
          </div>
        </div>
      </div>

      {/* Expanding Crimson Pulse Overlay (< 800ms) */}
      {pulsing && pulseOrigin && (
        <div
          data-testid="landing-crimson-pulse"
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
        >
          <span
            className="vl-landing-pulse-orb absolute h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--vl-land-crimson)]"
            style={{ left: `${pulseOrigin.x}px`, top: `${pulseOrigin.y}px` }}
          />
        </div>
      )}
    </section>
  );
}
