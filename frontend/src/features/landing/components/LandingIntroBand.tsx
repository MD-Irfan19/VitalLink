import { Activity, GitFork, ShieldCheck } from "lucide-react";

import { INTRO_BAND_COPY } from "../content";

const POINT_ICONS = {
  compatibility: ShieldCheck,
  transfers: GitFork,
  cooperation: Activity,
} as const;

export function LandingIntroBand() {
  return (
    <section
      aria-label="Core research steps"
      className="bg-[var(--vl-land-bg)] text-[var(--vl-land-ink)]"
    >
      {/* Top 1296px Architectural Framed Empty Spacer Band */}
      <div className="vl-land-frame border-x border-t border-[var(--vl-land-grid)]">
        <div className="grid grid-cols-1 divide-y divide-[var(--vl-land-grid)] md:grid-cols-3 md:divide-x md:divide-y-0">
          <div className="hidden h-10 md:block" />
          <div className="hidden h-10 md:block" />
          <div className="h-8 md:h-10" />
        </div>
      </div>

      {/* Main 3-Column Icon Grid */}
      <div className="vl-land-frame border border-[var(--vl-land-grid)] bg-[var(--vl-land-surface)]">
        <div className="grid grid-cols-1 divide-y divide-[var(--vl-land-grid)] md:grid-cols-3 md:divide-x md:divide-y-0">
          {INTRO_BAND_COPY.points.map((point, index) => {
            const Icon = POINT_ICONS[point.id];
            return (
              <div
                key={point.id}
                data-reveal
                className="group relative flex flex-col justify-between p-7 transition-colors duration-200 hover:bg-[var(--vl-land-surface-hover)] sm:p-10"
              >
                <div>
                  <div className="mb-8 flex items-center justify-between">
                    <span className="inline-flex h-11 w-11 items-center justify-center border border-[var(--vl-land-grid-strong)] bg-[var(--vl-land-surface-elevated)] text-[var(--vl-land-crimson-text)] transition-colors group-hover:border-[var(--vl-land-crimson)] group-hover:bg-[var(--vl-land-crimson)] group-hover:text-[var(--vl-land-on-crimson)]">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--vl-land-ink-muted)]">
                      0{index + 1}
                    </span>
                  </div>

                  <h2 className="text-xl font-medium tracking-[-0.025em] text-[var(--vl-land-ink)] sm:text-[1.4rem]">
                    {point.title}
                  </h2>

                  <p className="mt-3 text-sm leading-relaxed text-[var(--vl-land-ink-secondary)]">
                    {point.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Architectural Framed Spacer Band */}
      <div className="vl-land-frame border-x border-b border-[var(--vl-land-grid)]">
        <div className="grid grid-cols-1 divide-y divide-[var(--vl-land-grid)] md:grid-cols-3 md:divide-x md:divide-y-0">
          <div className="h-8 md:h-10" />
          <div className="hidden h-10 md:block" />
          <div className="hidden h-10 md:block" />
        </div>
      </div>
    </section>
  );
}
