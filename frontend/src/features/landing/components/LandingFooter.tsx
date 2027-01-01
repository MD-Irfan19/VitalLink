import { ArrowRight } from "lucide-react";
import { Link } from "react-router";

import { FOOTER_COPY } from "../content";

export function LandingFooter() {
  return (
    <footer className="bg-[var(--vl-land-bg)] text-[var(--vl-land-ink)]">
      <div className="vl-land-frame border-x border-[var(--vl-land-grid)] bg-[var(--vl-land-surface)]">
        {/* Main Multi-Column Architectural Footer */}
        <div className="grid grid-cols-1 divide-y divide-[var(--vl-land-grid)] lg:grid-cols-[1.25fr_2fr] lg:divide-x lg:divide-y-0">
          {/* Left Identity & Safety Boundary Cell */}
          <div className="flex flex-col justify-between gap-8 p-7 sm:p-10">
            <div>
              <Link
                to="/"
                className="group inline-flex items-center gap-2.5 text-[var(--vl-land-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--vl-focus-ring)]"
              >
                <span
                  aria-hidden="true"
                  className="grid h-5 w-5 grid-cols-2 grid-rows-2 border border-[var(--vl-land-grid-strong)] p-[2px]"
                >
                  <span className="bg-[var(--vl-land-ink)]" />
                  <span className="bg-[var(--vl-land-crimson)]" />
                  <span className="bg-[var(--vl-land-crimson)]/70" />
                  <span className="bg-[var(--vl-land-ink)]/35" />
                </span>
                <span className="text-[13px] font-semibold uppercase tracking-[0.22em]">
                  VitalLink
                </span>
              </Link>

              <p
                id="safety-boundary"
                className="mt-5 max-w-sm border-l-2 border-[var(--vl-land-crimson)] pl-3.5 text-xs leading-relaxed text-[var(--vl-land-ink-secondary)]"
              >
                {FOOTER_COPY.safetyNotice} Models {`{A, B, RhD}`} compatibility only, omits antibody
                screening and physical crossmatching, and uses strictly synthetic hospital data.
              </p>
            </div>

            <div className="font-mono text-[11px] text-[var(--vl-land-ink-muted)]">
              {FOOTER_COPY.copyright}
            </div>
          </div>

          {/* Right 4-Column Link Directory */}
          <div className="grid grid-cols-2 divide-x divide-y divide-[var(--vl-land-grid)] sm:grid-cols-4 sm:divide-y-0">
            {FOOTER_COPY.columns.map((col) => (
              <div key={col.heading} className="p-6 sm:p-7">
                <h2 className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--vl-land-ink-muted)]">
                  {col.heading}
                </h2>
                <ul className="mt-5 space-y-3">
                  {col.links.map((item) => (
                    <li key={item.label}>
                      {item.kind === "route" ? (
                        <Link
                          to={item.to}
                          className="text-xs text-[var(--vl-land-ink-secondary)] transition-colors hover:text-[var(--vl-land-ink)] focus-visible:outline-2 focus-visible:outline-[var(--vl-focus-ring)]"
                        >
                          {item.label}
                        </Link>
                      ) : (
                        <a
                          href={item.to}
                          className="text-xs text-[var(--vl-land-ink-secondary)] transition-colors hover:text-[var(--vl-land-ink)] focus-visible:outline-2 focus-visible:outline-[var(--vl-focus-ring)]"
                        >
                          {item.label}
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom Architectural 3-Cell Bar */}
        <div className="grid grid-cols-1 divide-y divide-[var(--vl-land-grid)] border-t border-[var(--vl-land-grid)] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <Link
            to="/overview"
            className="vl-land-row flex items-center justify-between px-6 py-4 text-xs text-[var(--vl-land-ink-secondary)] hover:text-[var(--vl-land-ink)] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--vl-focus-ring)]"
          >
            <span>Open Workspace Overview</span>
            <ArrowRight className="vl-land-row-arrow h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          <Link
            to="/lab"
            className="vl-land-row flex items-center justify-between px-6 py-4 text-xs text-[var(--vl-land-ink-secondary)] hover:text-[var(--vl-land-ink)] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--vl-focus-ring)]"
          >
            <span>Launch Scenario Lab</span>
            <ArrowRight className="vl-land-row-arrow h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          <Link
            to="/methodology"
            className="vl-land-row flex items-center justify-between px-6 py-4 text-xs text-[var(--vl-land-ink-secondary)] hover:text-[var(--vl-land-ink)] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--vl-focus-ring)]"
          >
            <span>Read Methodology</span>
            <ArrowRight className="vl-land-row-arrow h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </footer>
  );
}
