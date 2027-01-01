import { ArrowRight, Binary, Cpu, Dices, Network, Scale } from "lucide-react";
import { Link } from "react-router";

import { EXPERTISE_COPY } from "../content";

const ROW_ICONS = [Binary, Network, Scale, Dices, Cpu] as const;

export function LandingExpertise() {
  return (
    <section
      id="under-the-hood"
      aria-labelledby="expertise-heading"
      className="border-b border-[var(--vl-land-grid)] bg-[var(--vl-land-bg)] py-20 text-[var(--vl-land-ink)] sm:py-28 lg:py-32"
    >
      <div className="vl-land-frame">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.4fr)] lg:gap-16">
          {/* Left Sticky Asymmetric Column */}
          <div data-reveal className="lg:sticky lg:top-28 lg:self-start">
            <div className="mb-4 font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--vl-land-emerald-text)]">
              + {EXPERTISE_COPY.eyebrow}
            </div>
            <h2
              id="expertise-heading"
              className="text-balance text-[clamp(2rem,3.8vw,3.1rem)] font-medium leading-[1.07] tracking-[-0.032em] text-[var(--vl-land-ink)]"
            >
              {EXPERTISE_COPY.headline}
            </h2>
            <p className="mt-5 max-w-md text-sm leading-relaxed text-[var(--vl-land-ink-secondary)] sm:text-base">
              Every workspace view pulls directly from deterministic core solvers and typed
              contracts rather than mocked heuristics.
            </p>
          </div>

          {/* Right Column: 5 Stacked Hairline Rows */}
          <div className="bg-[var(--vl-land-surface)]">
            {EXPERTISE_COPY.rows.map((row, index) => {
              const Icon = ROW_ICONS[index] ?? Cpu;
              return (
                <Link
                  key={row.id}
                  to={row.to}
                  data-reveal
                  className="vl-land-row group flex items-start justify-between gap-6 px-4 py-7 sm:px-6 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--vl-focus-ring)]"
                >
                  <div className="flex items-start gap-5">
                    <span
                      aria-hidden="true"
                      className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center border border-[var(--vl-land-grid-strong)] bg-[var(--vl-land-surface-elevated)] text-[var(--vl-land-crimson-text)] transition-colors group-hover:border-[var(--vl-land-crimson)] group-hover:bg-[var(--vl-land-crimson)] group-hover:text-[var(--vl-land-on-crimson)]"
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <div>
                      <h3 className="text-lg font-medium tracking-[-0.02em] text-[var(--vl-land-ink)] sm:text-xl">
                        {row.title}
                      </h3>
                      <p className="mt-2 max-w-xl text-sm leading-relaxed text-[var(--vl-land-ink-secondary)]">
                        {row.description}
                      </p>
                    </div>
                  </div>

                  <span
                    aria-hidden="true"
                    className="vl-land-row-arrow mt-1 inline-flex h-8 w-8 shrink-0 items-center justify-center border border-[var(--vl-land-grid-strong)] text-[var(--vl-land-ink-secondary)] group-hover:border-[var(--vl-land-ink)] group-hover:text-[var(--vl-land-ink)]"
                  >
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
