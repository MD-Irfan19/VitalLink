import { ArrowRight } from "lucide-react";
import { Link } from "react-router";

import { FOOTER_COPY } from "../content";

export function LandingFooter() {
  return (
    <footer className="bg-[#000000] text-white">
      <div className="vl-land-frame border-x border-[#22262c]">
        {/* Main Enlighten Multi-Column Architectural Footer */}
        <div className="grid grid-cols-1 divide-y divide-[#22262c] lg:grid-cols-[1.25fr_2fr] lg:divide-x lg:divide-y-0">
          {/* Left Identity & Safety Boundary Cell */}
          <div className="flex flex-col justify-between gap-8 p-7 sm:p-10">
            <div>
              <Link
                to="/"
                className="group inline-flex items-center gap-2.5 text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e11d48]"
              >
                <span
                  aria-hidden="true"
                  className="grid h-5 w-5 grid-cols-2 grid-rows-2 border border-white/70 p-[2px]"
                >
                  <span className="bg-white" />
                  <span className="bg-[#e11d48]" />
                  <span className="bg-[#e11d48]/70" />
                  <span className="bg-white/40" />
                </span>
                <span className="text-[13px] font-semibold uppercase tracking-[0.22em]">
                  VitalLink
                </span>
              </Link>

              <p
                id="safety-boundary"
                className="mt-5 max-w-sm border-l-2 border-[#e11d48] pl-3.5 text-xs leading-relaxed text-[#a1a8b3]"
              >
                {FOOTER_COPY.safetyNotice} Models {`{A, B, RhD}`} compatibility only, omits antibody
                screening and physical crossmatching, and uses strictly synthetic hospital data.
              </p>
            </div>

            <div className="font-mono text-[11px] text-[#68707c]">{FOOTER_COPY.copyright}</div>
          </div>

          {/* Right 4-Column Link Directory */}
          <div className="grid grid-cols-2 divide-x divide-y divide-[#22262c] sm:grid-cols-4 sm:divide-y-0">
            {FOOTER_COPY.columns.map((col) => (
              <div key={col.heading} className="p-6 sm:p-7">
                <h2 className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-[#68707c]">
                  {col.heading}
                </h2>
                <ul className="mt-5 space-y-3">
                  {col.links.map((item) => (
                    <li key={item.label}>
                      {item.kind === "route" ? (
                        <Link
                          to={item.to}
                          className="text-xs text-[#a1a8b3] transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-[#e11d48]"
                        >
                          {item.label}
                        </Link>
                      ) : (
                        <a
                          href={item.to}
                          className="text-xs text-[#a1a8b3] transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-[#e11d48]"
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
        <div className="grid grid-cols-1 divide-y divide-[#22262c] border-t border-[#22262c] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <Link
            to="/overview"
            className="vl-land-row flex items-center justify-between px-6 py-4 text-xs text-[#a1a8b3] hover:text-white"
          >
            <span>Open Workspace Overview</span>
            <ArrowRight className="vl-land-row-arrow h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          <Link
            to="/lab"
            className="vl-land-row flex items-center justify-between px-6 py-4 text-xs text-[#a1a8b3] hover:text-white"
          >
            <span>Launch Scenario Lab</span>
            <ArrowRight className="vl-land-row-arrow h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          <Link
            to="/methodology"
            className="vl-land-row flex items-center justify-between px-6 py-4 text-xs text-[#a1a8b3] hover:text-white"
          >
            <span>Read Methodology</span>
            <ArrowRight className="vl-land-row-arrow h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </footer>
  );
}
