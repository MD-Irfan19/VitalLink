import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  BarChart3,
  BookOpen,
  Compass,
  GitBranch,
  Grid2x2,
  Hospital,
  Scale,
  Search,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { useNavigate } from "react-router";

import { APP_ROUTES } from "@/app/routes";
import { Badge } from "@/design/primitives";
import {
  BASELINE_HOSPITALS,
  BASELINE_SCENARIOS,
} from "@/features/game-explorer/utils/baselineGameConfigs";
import { MECHANISM_METADATA } from "@/features/scenario-lab/utils/scenarioPresentation";
import { cn } from "@/lib/cn";

export interface GlobalSearchDialogProps {
  open: boolean;
  onClose: () => void;
}

interface SearchEntry {
  id: string;
  category: "Modules" | "Hospitals" | "Scenarios" | "Mechanisms & Models";
  title: string;
  subtitle: string;
  path: string;
  keywords: string;
  icon: typeof Compass;
}

const MODULE_ICONS: Record<string, typeof Compass> = {
  overview: Compass,
  logic: Grid2x2,
  lab: SlidersHorizontal,
  game: GitBranch,
  results: BarChart3,
  methodology: BookOpen,
};

export function GlobalSearchDialog({ open, onClose }: GlobalSearchDialogProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const navigate = useNavigate();

  const entries = useMemo<SearchEntry[]>(() => {
    const modules: SearchEntry[] = [
      ...APP_ROUTES.map((route) => ({
        id: `mod-${route.id}`,
        category: "Modules" as const,
        title: route.label,
        subtitle: route.description,
        path: route.path,
        keywords: `${route.label} ${route.path} ${route.plannedEndpoints} ${route.description}`,
        icon: MODULE_ICONS[route.id] ?? Compass,
      })),
      {
        id: "mod-landing",
        category: "Modules",
        title: "Landing Showcase",
        subtitle: "Public VitalLink overview and research framing",
        path: "/",
        keywords: "landing showcase home welcome intro",
        icon: Sparkles,
      },
    ];

    const hospitals: SearchEntry[] = BASELINE_HOSPITALS.map((h) => {
      const totalInv = Object.values(h.inventory ?? {}).reduce((a, b) => a + b, 0);
      const totalRes = Object.values(h.reserve ?? {}).reduce((a, b) => a + b, 0);
      return {
        id: `hosp-${h.id}`,
        category: "Hospitals",
        title: `${h.id} · ${h.name}`,
        subtitle: `Baseline stock ${totalInv} units · Protected reserve ${totalRes} units`,
        path: "/lab",
        keywords: `${h.id} ${h.name} hospital inventory reserve`,
        icon: Hospital,
      };
    });

    const scenarios: SearchEntry[] = BASELINE_SCENARIOS.map((s) => ({
      id: `scen-${s.id}`,
      category: "Scenarios",
      title: s.name,
      subtitle: `Scenario "${s.id}" · Probability ${(s.probability * 100).toFixed(0)}%`,
      path: "/lab",
      keywords: `${s.id} ${s.name} demand surge scenario`,
      icon: Activity,
    }));

    const mechanisms: SearchEntry[] = [
      ...Object.values(MECHANISM_METADATA).map((m) => ({
        id: `mech-${m.code}`,
        category: "Mechanisms & Models" as const,
        title: m.name,
        subtitle: m.summary,
        path: "/game",
        keywords: `${m.code} ${m.name} ${m.capRule} mechanism policy`,
        icon: Scale,
      })),
      {
        id: "model-theorems",
        category: "Mechanisms & Models",
        title: "ABO/Rh Compatibility Matrix & Theorems T1–T7",
        subtitle: "27 feasible pairs out of 64 over {A, B, RhD} antigens",
        path: "/logic",
        keywords: "abo rh compatibility 27 64 hasse theorems t1 t7 o- ab+",
        icon: Grid2x2,
      },
      {
        id: "model-experiments",
        category: "Mechanisms & Models",
        title: "Published Monte Carlo Benchmarks (E1–E7)",
        subtitle: "PoA, PoS, sensitivity sweeps, and Grim Trigger thresholds",
        path: "/results",
        keywords: "experiments e1 e7 poa pos grim trigger sensitivity heatmap",
        icon: BarChart3,
      },
    ];

    return [...modules, ...hospitals, ...scenarios, ...mechanisms];
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (entry) =>
        entry.title.toLowerCase().includes(q) ||
        entry.subtitle.toLowerCase().includes(q) ||
        entry.keywords.toLowerCase().includes(q),
    );
  }, [entries, query]);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActiveIndex(0);
    const timer = globalThis.setTimeout(() => {
      inputRef.current?.focus();
    }, 10);
    return () => globalThis.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        setActiveIndex((prev) => (filtered.length > 0 ? (prev + 1) % filtered.length : 0));
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setActiveIndex((prev) =>
          filtered.length > 0 ? (prev - 1 + filtered.length) % filtered.length : 0,
        );
      } else if (event.key === "Enter" && filtered[activeIndex]) {
        event.preventDefault();
        navigate(filtered[activeIndex].path);
        onClose();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, filtered, activeIndex, navigate, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 px-4 pt-[12vh] backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Global workspace search"
        className="w-full max-w-xl overflow-hidden rounded-xl border border-[var(--vl-border-strong)] bg-[var(--vl-bg-surface)] text-[var(--vl-ink-primary)] shadow-[var(--vl-shadow-md)]"
      >
        <div className="flex items-center gap-2.5 border-b border-[var(--vl-border)] px-3.5 py-2.5">
          <Search className="h-4 w-4 shrink-0 text-[var(--vl-ink-muted)]" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search modules, hospitals, scenarios, or policies…"
            aria-label="Search modules, hospitals, scenarios, or policies"
            className="h-8 w-full bg-transparent text-sm text-[var(--vl-ink-primary)] placeholder:text-[var(--vl-ink-muted)] focus:outline-none"
          />
          <kbd className="hidden shrink-0 rounded border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--vl-ink-muted)] sm:inline-block">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-1.5" role="listbox" aria-label="Search results">
          {filtered.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-[var(--vl-ink-muted)]">
              No matching modules, hospitals, or scenarios for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const active = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    navigate(item.path);
                    onClose();
                  }}
                  className={cn(
                    "flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition-colors",
                    active
                      ? "bg-[var(--vl-bg-subtle)] text-[var(--vl-ink-primary)]"
                      : "text-[var(--vl-ink-secondary)] hover:bg-[var(--vl-bg-subtle)]/60",
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={cn(
                        "flex h-7 w-7 shrink-0 items-center justify-center rounded-md border",
                        active
                          ? "border-[var(--vl-brand-crimson)]/40 bg-[var(--vl-bg-accent)] text-[var(--vl-brand-crimson-text)]"
                          : "border-[var(--vl-border)] bg-[var(--vl-bg-canvas)] text-[var(--vl-ink-muted)]",
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-medium text-[var(--vl-ink-primary)]">
                        {item.title}
                      </span>
                      <span className="block truncate text-[11px] text-[var(--vl-ink-muted)]">
                        {item.subtitle}
                      </span>
                    </span>
                  </span>
                  <Badge variant="neutral" size="sm" className="shrink-0">
                    {item.category}
                  </Badge>
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[var(--vl-border)] bg-[var(--vl-bg-rail)] px-3.5 py-2 text-[11px] text-[var(--vl-ink-muted)]">
          <span>Navigate with ↑ ↓ and Enter</span>
          <span className="font-mono">Ctrl + K</span>
        </div>
      </div>
    </div>
  );
}
