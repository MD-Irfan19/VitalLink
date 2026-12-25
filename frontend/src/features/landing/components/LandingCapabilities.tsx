import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { ArrowRight } from "lucide-react";
import { Link } from "react-router";

import { CAPABILITIES_COPY, type CapabilityTab } from "../content";
import { useReducedMotion } from "../hooks";

function CapabilityVisual({ tab }: { tab: CapabilityTab }) {
  if (tab.id === "logic") {
    return (
      <div className="relative flex h-full min-h-[250px] flex-col justify-between border border-[#22262c] bg-[#040605] p-6">
        <div className="vl-pixel-curtain-emerald pointer-events-none absolute inset-0 opacity-35" />
        <div className="relative flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.14em] text-[#18f096]">
          <span>{tab.tag}</span>
          <span>{tab.metricValue}</span>
        </div>
        {/* 4x4 Compact Compatibility Sub-Grid Preview */}
        <div className="relative my-6 grid grid-cols-4 gap-1.5 font-mono text-[10px]">
          {["O−", "O+", "A−", "A+", "B−", "B+", "AB−", "AB+", "27", "T1", "T4", "T7", "A", "B", "RhD", "OK"].map(
            (cell, i) => (
              <div
                key={cell}
                className={`border px-2 py-2 text-center ${
                  i < 8
                    ? "border-[#10b981]/40 bg-[#05140e] text-[#18f096]"
                    : "border-[#22262c] bg-[#000000]/80 text-[#a1a8b3]"
                }`}
              >
                {cell}
              </div>
            ),
          )}
        </div>
        <div className="relative font-mono text-xs text-[#a1a8b3]">
          Antigen dominance over A, B, and RhD with theorems T1–T7
        </div>
      </div>
    );
  }

  if (tab.id === "optimization") {
    return (
      <div className="relative flex h-full min-h-[250px] flex-col justify-between border border-[#22262c] bg-[#050406] p-6">
        <div className="vl-pixel-curtain-crimson pointer-events-none absolute inset-0 opacity-30" />
        <div className="relative flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.14em] text-[#fb7185]">
          <span>{tab.tag}</span>
          <span>{tab.metricValue}</span>
        </div>
        <div className="relative my-6 space-y-2.5 font-mono text-xs">
          <div className="flex items-center justify-between border border-[#22262c] bg-[#000000]/85 px-3 py-2.5">
            <span className="text-[#a1a8b3]">Stage 1 · Local Priority</span>
            <span className="text-white">Greedy ABO-ordered</span>
          </div>
          <div className="flex items-center justify-between border border-[#e11d48]/40 bg-[#140509]/85 px-3 py-2.5">
            <span className="text-[#fb7185]">Stage 2 · Inter-Hospital</span>
            <span className="text-white">OR-Tools Min-Cost Flow</span>
          </div>
        </div>
        <div className="relative font-mono text-xs text-[#a1a8b3]">
          Cross-checked across 500 independent MILP instances
        </div>
      </div>
    );
  }

  if (tab.id === "game") {
    return (
      <div className="relative flex h-full min-h-[250px] flex-col justify-between border border-[#22262c] bg-[#040605] p-6">
        <div className="vl-pixel-curtain-emerald pointer-events-none absolute inset-0 opacity-30" />
        <div className="relative flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.14em] text-[#18f096]">
          <span>{tab.tag}</span>
          <span>{tab.metricValue}</span>
        </div>
        <div className="relative my-6 grid grid-cols-3 gap-2 font-mono text-[11px]">
          {[
            { label: "M0", sub: "Autarky" },
            { label: "M1", sub: "Open Pool" },
            { label: "M2", sub: "Reciprocity" },
          ].map((m) => (
            <div key={m.label} className="border border-[#22262c] bg-[#000000]/85 p-3 text-center">
              <div className="text-sm font-semibold text-white">{m.label}</div>
              <div className="mt-1 text-[10px] text-[#a1a8b3]">{m.sub}</div>
            </div>
          ))}
        </div>
        <div className="relative font-mono text-xs text-[#a1a8b3]">
          Pure-strategy Nash equilibria, PoA, PoS &amp; Grim Trigger δ*
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex h-full min-h-[250px] flex-col justify-between border border-[#22262c] bg-[#050406] p-6">
      <div className="vl-pixel-curtain-crimson pointer-events-none absolute inset-0 opacity-30" />
      <div className="relative flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.14em] text-[#fb7185]">
        <span>{tab.tag}</span>
        <span>{tab.metricValue}</span>
      </div>
      <div className="relative my-6 grid grid-cols-4 gap-2 font-mono text-[11px]">
        {["E1", "E2", "E3", "E4", "E5", "E6", "E7", "CRN"].map((id) => (
          <div key={id} className="border border-[#22262c] bg-[#000000]/85 py-2 text-center text-white">
            {id}
          </div>
        ))}
      </div>
      <div className="relative font-mono text-xs text-[#a1a8b3]">
        SeedSequence reproducibility with Student&apos;s t &amp; Wilcoxon intervals
      </div>
    </div>
  );
}

export function LandingCapabilities() {
  const reducedMotion = useReducedMotion();
  const [activeId, setActiveId] = useState<CapabilityTab["id"]>("logic");
  const [inViewIds, setInViewIds] = useState<Record<string, boolean>>(() => {
    // Immediate visibility for reduced-motion or JSDOM test environments without IntersectionObserver
    if (typeof IntersectionObserver === "undefined") {
      return { logic: true, optimization: true, game: true, "monte-carlo": true };
    }
    return {} as Record<string, boolean>;
  });
  const rowRefs = useRef<Partial<Record<CapabilityTab["id"], HTMLDivElement | null>>>({});

  // Sync sticky 4-column tab highlight & one-shot row + media viewport reveal
  useEffect(() => {
    if (reducedMotion || typeof IntersectionObserver === "undefined") {
      setInViewIds({ logic: true, optimization: true, game: true, "monte-carlo": true });
      if (typeof IntersectionObserver === "undefined") return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const id = entry.target.getAttribute("data-capability-id") as CapabilityTab["id"] | null;
            if (id) {
              setActiveId(id);
              setInViewIds((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
            }
          }
        }
      },
      { threshold: 0.25, rootMargin: "0px 0px -18% 0px" },
    );

    CAPABILITIES_COPY.tabs.forEach((tab) => {
      const node = rowRefs.current[tab.id];
      if (node) observer.observe(node);
    });

    return () => observer.disconnect();
  }, [reducedMotion]);

  const selectTab = (id: CapabilityTab["id"], shouldScroll: boolean) => {
    setActiveId(id);
    if (shouldScroll) {
      const el = rowRefs.current[id];
      if (el && typeof el.scrollIntoView === "function") {
        el.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "center" });
      }
    }
  };

  const handleTabKeyDown = (index: number, event: KeyboardEvent<HTMLButtonElement>) => {
    const count = CAPABILITIES_COPY.tabs.length;
    let nextIdx: number | null = null;
    if (event.key === "ArrowRight") nextIdx = (index + 1) % count;
    else if (event.key === "ArrowLeft") nextIdx = (index - 1 + count) % count;
    else if (event.key === "Home") nextIdx = 0;
    else if (event.key === "End") nextIdx = count - 1;

    if (nextIdx !== null) {
      event.preventDefault();
      const target = CAPABILITIES_COPY.tabs[nextIdx];
      if (target) {
        selectTab(target.id, false);
        const btn = document.getElementById(`cap-tab-${target.id}`);
        btn?.focus();
      }
    }
  };

  return (
    <section
      id="capabilities"
      aria-labelledby="capabilities-heading"
      className="border-b border-[#22262c] bg-[#000000] py-20 text-white sm:py-28"
    >
      <div className="vl-land-frame">
        {/* Section Heading */}
        <div data-reveal className="mb-12 max-w-3xl">
          <div className="mb-3 font-mono text-[11px] uppercase tracking-[0.18em] text-[#fb7185]">
            + {CAPABILITIES_COPY.eyebrow}
          </div>
          <h2
            id="capabilities-heading"
            className="text-balance text-[clamp(1.9rem,4vw,3.15rem)] font-medium leading-[1.08] tracking-[-0.032em] text-white"
          >
            {CAPABILITIES_COPY.headline}
          </h2>
        </div>

        {/* Sticky 4-Column Architectural Tab Bar (Enlighten pattern) */}
        <div className="sticky top-[var(--vl-land-header-h)] z-20 mb-0 border border-[#22262c] bg-[#000000]/95 backdrop-blur-md">
          <div
            role="tablist"
            aria-label="VitalLink core capabilities"
            className="grid grid-cols-2 divide-x divide-y divide-[#22262c] md:grid-cols-4 md:divide-y-0"
          >
            {CAPABILITIES_COPY.tabs.map((tab, idx) => {
              const isSelected = activeId === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`cap-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-controls={`cap-panel-${tab.id}`}
                  tabIndex={isSelected ? 0 : -1}
                  onClick={() => selectTab(tab.id, true)}
                  onKeyDown={(e) => handleTabKeyDown(idx, e)}
                  className={`group relative flex flex-col items-start gap-1.5 px-5 py-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#e11d48] ${
                    isSelected
                      ? "bg-[#0b0e13] text-white"
                      : "bg-[#000000] text-[#68707c] hover:bg-[#07080a] hover:text-[#a1a8b3]"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`h-[2px] w-full transition-colors ${
                      isSelected ? "bg-[#e11d48]" : "bg-transparent group-hover:bg-[#323842]"
                    }`}
                  />
                  <span className="pt-1 font-mono text-[10px] uppercase tracking-[0.16em]">
                    0{idx + 1}
                  </span>
                  <span className="text-sm font-medium tracking-[-0.01em]">{tab.tabLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 4 Stacked 2-Column Capability Rows Synced with Sticky Bar */}
        <div className="divide-y divide-[#22262c] border-x border-b border-[#22262c]">
          {CAPABILITIES_COPY.tabs.map((tab, idx) => {
            const isActive = activeId === tab.id;
            return (
              <div
                key={tab.id}
                id={`cap-panel-${tab.id}`}
                data-capability-id={tab.id}
                ref={(el) => {
                  rowRefs.current[tab.id] = el;
                }}
                role={isActive ? "tabpanel" : undefined}
                aria-labelledby={isActive ? `cap-tab-${tab.id}` : undefined}
                data-reveal
                className={`grid grid-cols-1 divide-y divide-[#22262c] transition-all duration-[900ms] ease-[cubic-bezier(0.22,1,0.36,1)] lg:grid-cols-2 lg:divide-x lg:divide-y-0 ${
                  isActive ? "bg-[#040507]" : "bg-[#000000]"
                } ${
                  reducedMotion || inViewIds[tab.id]
                    ? "opacity-100 translate-y-0"
                    : "opacity-0 -translate-y-6"
                }`}
              >
                {/* Left Column: Text + Metric + Learn More */}
                <div className="flex flex-col justify-between p-7 sm:p-10 lg:p-12">
                  <div>
                    <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.16em] text-[#68707c]">
                      <span>{tab.tabLabel}</span>
                      <span className={isActive ? "text-[#18f096]" : "text-[#68707c]"}>
                        0{idx + 1} / 04
                      </span>
                    </div>

                    <h3 className="mt-5 text-2xl font-medium tracking-[-0.025em] text-white sm:text-[1.75rem]">
                      {tab.heading}
                    </h3>

                    <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#a1a8b3] sm:text-[0.95rem]">
                      {tab.summary}
                    </p>
                  </div>

                  <div className="mt-8 flex items-center justify-between border-t border-[#22262c] pt-5">
                    <div>
                      <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#68707c]">
                        {tab.metricLabel}
                      </div>
                      <div className="mt-0.5 font-mono text-xs text-white">{tab.metricValue}</div>
                    </div>

                    <Link to={tab.to} className="vl-land-link-item">
                      <span>Learn More</span>
                      <ArrowRight className="vl-land-btn-arrow h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>
                </div>

                {/* Right Column: Architectural Pixel-Grid Card with Enlighten scale [0.9 -> 1] reveal */}
                <div
                  className={`p-6 transition-all duration-[950ms] ease-[cubic-bezier(0.22,1,0.36,1)] sm:p-8 lg:p-10 ${
                    reducedMotion || inViewIds[tab.id]
                      ? "opacity-100 scale-100"
                      : "opacity-0 scale-90"
                  }`}
                >
                  <CapabilityVisual tab={tab} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
