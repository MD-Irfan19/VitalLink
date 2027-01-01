import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { ArrowRight } from "lucide-react";
import { Link } from "react-router";

import { CAPABILITIES_COPY, type CapabilityTab } from "../content";
import { useReducedMotion } from "../hooks";

function CapabilityVisual({ tab }: { tab: CapabilityTab }) {
  if (tab.id === "logic") {
    return (
      <div className="relative flex h-full min-h-[250px] flex-col justify-between border border-[var(--vl-land-grid)] bg-[var(--vl-land-surface)] p-6">
        <div className="vl-pixel-curtain-emerald pointer-events-none absolute inset-0 opacity-45" />
        <div className="relative flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--vl-land-emerald-text)]">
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
                    ? "border-[var(--vl-success-border)] bg-[var(--vl-success-bg)] text-[var(--vl-land-emerald-text)]"
                    : "border-[var(--vl-land-grid)] bg-[var(--vl-land-surface)]/90 text-[var(--vl-land-ink-secondary)]"
                }`}
              >
                {cell}
              </div>
            ),
          )}
        </div>
        <div className="relative font-mono text-xs text-[var(--vl-land-ink-secondary)]">
          Antigen dominance over A, B, and RhD with theorems T1–T7
        </div>
      </div>
    );
  }

  if (tab.id === "optimization") {
    return (
      <div className="relative flex h-full min-h-[250px] flex-col justify-between border border-[var(--vl-land-grid)] bg-[var(--vl-land-surface)] p-6">
        <div className="vl-pixel-curtain-crimson pointer-events-none absolute inset-0 opacity-40" />
        <div className="relative flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--vl-land-crimson-text)]">
          <span>{tab.tag}</span>
          <span>{tab.metricValue}</span>
        </div>
        <div className="relative my-6 space-y-2.5 font-mono text-xs">
          <div className="flex items-center justify-between border border-[var(--vl-land-grid)] bg-[var(--vl-land-surface)]/90 px-3 py-2.5">
            <span className="text-[var(--vl-land-ink-secondary)]">Stage 1 · Local Priority</span>
            <span className="text-[var(--vl-land-ink)]">Greedy ABO-ordered</span>
          </div>
          <div className="flex items-center justify-between border border-[var(--vl-land-crimson)]/45 bg-[var(--vl-bg-accent)]/80 px-3 py-2.5">
            <span className="text-[var(--vl-land-crimson-text)]">Stage 2 · Inter-Hospital</span>
            <span className="text-[var(--vl-land-ink)]">OR-Tools Min-Cost Flow</span>
          </div>
        </div>
        <div className="relative font-mono text-xs text-[var(--vl-land-ink-secondary)]">
          Cross-checked across 500 independent MILP instances
        </div>
      </div>
    );
  }

  if (tab.id === "game") {
    return (
      <div className="relative flex h-full min-h-[250px] flex-col justify-between border border-[var(--vl-land-grid)] bg-[var(--vl-land-surface)] p-6">
        <div className="vl-pixel-curtain-emerald pointer-events-none absolute inset-0 opacity-40" />
        <div className="relative flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--vl-land-emerald-text)]">
          <span>{tab.tag}</span>
          <span>{tab.metricValue}</span>
        </div>
        <div className="relative my-6 grid grid-cols-3 gap-2 font-mono text-[11px]">
          {[
            { label: "M0", sub: "Autarky" },
            { label: "M1", sub: "Open Pool" },
            { label: "M2", sub: "Reciprocity" },
          ].map((m) => (
            <div
              key={m.label}
              className="border border-[var(--vl-land-grid)] bg-[var(--vl-land-surface)]/90 p-3 text-center"
            >
              <div className="text-sm font-semibold text-[var(--vl-land-ink)]">{m.label}</div>
              <div className="mt-1 text-[10px] text-[var(--vl-land-ink-secondary)]">{m.sub}</div>
            </div>
          ))}
        </div>
        <div className="relative font-mono text-xs text-[var(--vl-land-ink-secondary)]">
          Pure-strategy Nash equilibria, PoA, PoS &amp; Grim Trigger δ*
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex h-full min-h-[250px] flex-col justify-between border border-[var(--vl-land-grid)] bg-[var(--vl-land-surface)] p-6">
      <div className="vl-pixel-curtain-crimson pointer-events-none absolute inset-0 opacity-40" />
      <div className="relative flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--vl-land-crimson-text)]">
        <span>{tab.tag}</span>
        <span>{tab.metricValue}</span>
      </div>
      <div className="relative my-6 grid grid-cols-4 gap-2 font-mono text-[11px]">
        {["E1", "E2", "E3", "E4", "E5", "E6", "E7", "CRN"].map((id) => (
          <div
            key={id}
            className="border border-[var(--vl-land-grid)] bg-[var(--vl-land-surface)]/90 py-2 text-center text-[var(--vl-land-ink)]"
          >
            {id}
          </div>
        ))}
      </div>
      <div className="relative font-mono text-xs text-[var(--vl-land-ink-secondary)]">
        SeedSequence reproducibility with Student&apos;s t &amp; Wilcoxon intervals
      </div>
    </div>
  );
}

export function LandingCapabilities() {
  const reducedMotion = useReducedMotion();
  const [activeId, setActiveId] = useState<CapabilityTab["id"]>("logic");
  const [inViewIds, setInViewIds] = useState<Record<string, boolean>>(() => {
    if (typeof IntersectionObserver === "undefined") {
      return { logic: true, optimization: true, game: true, "monte-carlo": true };
    }
    return {} as Record<string, boolean>;
  });
  const rowRefs = useRef<Partial<Record<CapabilityTab["id"], HTMLDivElement | null>>>({});
  const manualLockUntilRef = useRef<number>(0);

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
              setInViewIds((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
              if (Date.now() > manualLockUntilRef.current) {
                setActiveId(id);
              }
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
    setInViewIds((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
    if (shouldScroll) {
      manualLockUntilRef.current = Date.now() + 800;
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
      className="border-b border-[var(--vl-land-grid)] bg-[var(--vl-land-bg)] py-20 text-[var(--vl-land-ink)] sm:py-28"
    >
      <div className="vl-land-frame">
        {/* Section Heading */}
        <div data-reveal className="mb-12 max-w-3xl">
          <div className="mb-3 font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--vl-land-crimson-text)]">
            + {CAPABILITIES_COPY.eyebrow}
          </div>
          <h2
            id="capabilities-heading"
            className="text-balance text-[clamp(1.9rem,4vw,3.15rem)] font-medium leading-[1.08] tracking-[-0.032em] text-[var(--vl-land-ink)]"
          >
            {CAPABILITIES_COPY.headline}
          </h2>
        </div>

        {/* Sticky 4-Column Architectural Tab Bar */}
        <div className="sticky top-[var(--vl-land-header-h)] z-20 mb-0 border border-[var(--vl-land-grid)] bg-[var(--vl-land-surface)]/95 backdrop-blur-md">
          <div
            role="tablist"
            aria-label="VitalLink core capabilities"
            className="grid grid-cols-2 divide-x divide-y divide-[var(--vl-land-grid)] md:grid-cols-4 md:divide-y-0"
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
                  className={`group relative flex flex-col items-start gap-1.5 px-5 py-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--vl-focus-ring)] ${
                    isSelected
                      ? "bg-[var(--vl-land-surface-elevated)] text-[var(--vl-land-ink)]"
                      : "bg-[var(--vl-land-surface)] text-[var(--vl-land-ink-muted)] hover:bg-[var(--vl-land-surface-hover)] hover:text-[var(--vl-land-ink)]"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`h-[2px] w-full transition-colors ${
                      isSelected
                        ? "bg-[var(--vl-land-crimson)]"
                        : "bg-transparent group-hover:bg-[var(--vl-land-grid-strong)]"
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
        <div className="divide-y divide-[var(--vl-land-grid)] border-x border-b border-[var(--vl-land-grid)] bg-[var(--vl-land-surface)]">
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
                className={`grid grid-cols-1 divide-y divide-[var(--vl-land-grid)] transition-all duration-[900ms] ease-[cubic-bezier(0.22,1,0.36,1)] lg:grid-cols-2 lg:divide-x lg:divide-y-0 ${
                  isActive
                    ? "bg-[var(--vl-land-surface-elevated)]/55"
                    : "bg-[var(--vl-land-surface)]"
                } ${
                  reducedMotion || isActive || inViewIds[tab.id]
                    ? "opacity-100 translate-y-0"
                    : "opacity-0 -translate-y-6"
                }`}
              >
                {/* Left Column: Text + Metric + Learn More */}
                <div className="flex flex-col justify-between p-7 sm:p-10 lg:p-12">
                  <div>
                    <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--vl-land-ink-muted)]">
                      <span>{tab.tabLabel}</span>
                      <span
                        className={
                          isActive
                            ? "text-[var(--vl-land-emerald-text)]"
                            : "text-[var(--vl-land-ink-muted)]"
                        }
                      >
                        0{idx + 1} / 04
                      </span>
                    </div>

                    <h3 className="mt-5 text-2xl font-medium tracking-[-0.025em] text-[var(--vl-land-ink)] sm:text-[1.75rem]">
                      {tab.heading}
                    </h3>

                    <p className="mt-4 max-w-xl text-sm leading-relaxed text-[var(--vl-land-ink-secondary)] sm:text-[0.95rem]">
                      {tab.summary}
                    </p>
                  </div>

                  <div className="mt-8 flex items-center justify-between border-t border-[var(--vl-land-grid)] pt-5">
                    <div>
                      <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--vl-land-ink-muted)]">
                        {tab.metricLabel}
                      </div>
                      <div className="mt-0.5 font-mono text-xs text-[var(--vl-land-ink)]">
                        {tab.metricValue}
                      </div>
                    </div>

                    <Link to={tab.to} className="vl-land-link-item">
                      <span>Learn More</span>
                      <ArrowRight className="vl-land-btn-arrow h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>
                </div>

                {/* Right Column: Architectural Pixel-Grid Card */}
                <div
                  className={`p-6 transition-all duration-[950ms] ease-[cubic-bezier(0.22,1,0.36,1)] sm:p-8 lg:p-10 ${
                    reducedMotion || isActive || inViewIds[tab.id]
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
