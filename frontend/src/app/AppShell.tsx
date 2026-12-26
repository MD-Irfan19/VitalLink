import { useEffect, useState, type ReactNode } from "react";
import {
  Activity,
  BarChart3,
  BookOpen,
  Compass,
  GitBranch,
  Grid2x2,
  Menu,
  Moon,
  SlidersHorizontal,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import { Link, NavLink, useLocation } from "react-router";

import { useBackendHealthQuery } from "@/api/queries";
import { Badge, Button } from "@/design/primitives";
import { cn } from "@/lib/cn";
import { APP_ROUTES, type NavRouteSpec } from "./routes";
import { useTheme } from "./themeContext";

const ROUTE_ICONS: Record<NavRouteSpec["id"], typeof Compass> = {
  overview: Compass,
  logic: Grid2x2,
  lab: SlidersHorizontal,
  game: GitBranch,
  results: BarChart3,
  methodology: BookOpen,
};

function VitalLinkBrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <Link
      to="/"
      className="group inline-flex items-center gap-3 rounded-xl py-1 pr-2 transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--vl-focus-ring)]"
    >
      <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#e11d48] via-[#b4233a] to-[#581223] shadow-[0_6px_18px_rgba(180,35,58,0.38)] ring-1 ring-white/25 transition-transform duration-200 group-hover:scale-105 group-hover:rotate-3">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
          <path
            d="M12 6.5L6.5 16.5M12 6.5L17.5 16.5M8 16.5H16"
            stroke="#FFE4E8"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <circle cx="12" cy="6.5" r="3.2" fill="#B4233A" stroke="#FFFFFF" strokeWidth="1.3" />
          <ellipse cx="12" cy="6.5" rx="1.3" ry="0.85" fill="#FFF0F3" opacity="0.95" />
          <circle cx="6.5" cy="16.5" r="2.2" fill="#5EEAD4" />
          <circle cx="17.5" cy="16.5" r="2.2" fill="#FFFFFF" />
        </svg>
      </span>
      <span className="flex flex-col leading-tight">
        <span className="flex items-center gap-1.5 text-sm font-bold tracking-[-0.025em] text-[var(--vl-ink-primary)]">
          <span>VitalLink</span>
          {!compact && (
            <span className="rounded border border-[var(--vl-border-strong)] bg-[var(--vl-bg-subtle)] px-1 py-0.2 font-mono text-[9px] font-semibold uppercase tracking-wider text-[var(--vl-brand-crimson-text)]">
              LAB
            </span>
          )}
        </span>
        {!compact && (
          <span className="text-[11px] font-medium text-[var(--vl-ink-secondary)]">
            PRBC Sharing &amp; Strategy
          </span>
        )}
      </span>
    </Link>
  );
}

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Primary navigation" className="flex flex-col gap-1.5 px-3.5 py-5">
      <div className="mb-1 flex items-center justify-between px-2.5">
        <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--vl-ink-muted)]">
          Modules · Models 1–5
        </span>
        <span className="h-1.5 w-1.5 rounded-full bg-[var(--vl-brand-teal)]" aria-hidden="true" />
      </div>

      {APP_ROUTES.map((route) => {
        const Icon = ROUTE_ICONS[route.id];
        return (
          <NavLink
            key={route.id}
            to={route.path}
            end={route.path === "/overview"}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                "group relative flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium",
                "transition-all duration-[var(--vl-transition-fast)]",
                "focus-visible:outline-2 focus-visible:outline-offset-[-1px] focus-visible:outline-[var(--vl-focus-ring)]",
                isActive
                  ? "bg-[var(--vl-bg-surface)] text-[var(--vl-ink-primary)] ring-1 ring-[color-mix(in_srgb,var(--vl-brand-crimson)_38%,var(--vl-border))] shadow-[0_8px_20px_-8px_rgba(180,35,58,0.22)]"
                  : "text-[var(--vl-ink-secondary)] hover:translate-x-0.5 hover:bg-[var(--vl-bg-surface)]/75 hover:text-[var(--vl-ink-primary)]",
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-2.5 bottom-2.5 w-[3px] rounded-r-full bg-gradient-to-b from-[var(--vl-brand-crimson)] to-[var(--vl-brand-teal)]"
                  />
                )}
                <span className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={cn(
                      "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-all duration-[var(--vl-transition-fast)]",
                      isActive
                        ? "border-transparent bg-gradient-to-br from-[var(--vl-brand-crimson)] to-[var(--vl-brand-deep)] text-[var(--vl-ink-on-crimson)] shadow-[0_4px_12px_rgba(180,35,58,0.32)]"
                        : "border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] text-[var(--vl-ink-muted)] group-hover:border-[var(--vl-brand-crimson)]/40 group-hover:bg-[var(--vl-bg-accent)] group-hover:text-[var(--vl-brand-crimson-text)]",
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <span className="truncate">{route.label}</span>
                </span>
                {isActive ? (
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 shrink-0 rounded-full bg-[var(--vl-brand-crimson)] shadow-[0_0_8px_var(--vl-brand-crimson)]"
                  />
                ) : (
                  route.status === "planned" && (
                    <Badge variant="neutral" size="sm">
                      {route.stage}
                    </Badge>
                  )
                )}
              </>
            )}
          </NavLink>
        );
      })}
    </nav>
  );
}

function HeaderHealthIndicator() {
  const { query, isPotentiallyWaking } = useBackendHealthQuery();

  if (query.isSuccess) {
    return (
      <Badge variant="success" size="md" dot pulse>
        <span className="tabular-nums">API v{query.data.core_version}</span>
      </Badge>
    );
  }
  if (isPotentiallyWaking) {
    return (
      <Badge variant="warning" size="md" dot pulse>
        API delayed / waking
      </Badge>
    );
  }
  if (query.isPending) {
    return (
      <Badge variant="info" size="md">
        <Activity className="h-3 w-3 animate-pulse" aria-hidden="true" />
        <span>Checking API</span>
      </Badge>
    );
  }
  return (
    <Badge variant="neutral" size="md" dot>
      API offline (static ready)
    </Badge>
  );
}

function SidebarFooterCard({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <div className="space-y-3 border-t border-[var(--vl-divider)] bg-[var(--vl-bg-surface)]/45 p-3.5">
      <Link
        to="/"
        onClick={onNavigate}
        className="vl-uiverse-card group flex items-center justify-between rounded-xl border border-[color-mix(in_srgb,var(--vl-brand-crimson)_35%,var(--vl-border))] bg-gradient-to-r from-[var(--vl-bg-accent)]/85 to-[var(--vl-bg-surface)] px-3.5 py-2.5 text-xs font-semibold text-[var(--vl-brand-crimson-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--vl-focus-ring)]"
      >
        <span className="inline-flex items-center gap-2">
          <Sparkles className="h-3.5 w-3.5 text-[var(--vl-brand-crimson)]" aria-hidden="true" />
          <span>Landing Showcase</span>
        </span>
        <span
          aria-hidden="true"
          className="inline-flex h-5 w-5 items-center justify-center rounded-md border border-[var(--vl-border)] bg-[var(--vl-bg-surface)] text-[11px] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
        >
          ↗
        </span>
      </Link>
      <div className="rounded-xl border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)]/75 px-3 py-2">
        <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--vl-ink-muted)]">
          Research Notice
        </div>
        <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--vl-ink-secondary)]">
          Synthetic research simulation only. Not a clinical blood-bank or transfusion authorization
          tool.
        </p>
      </div>
    </div>
  );
}

export interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();

  useEffect(() => {
    setMobileNavOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileNavOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileNavOpen]);

  const currentRoute =
    APP_ROUTES.find((r) => location.pathname.startsWith(r.path)) ?? APP_ROUTES[0];

  const nextThemeLabel = theme === "light" ? "Switch to dark theme" : "Switch to light theme";

  return (
    <div className="min-h-screen bg-[var(--vl-bg-canvas)] text-[var(--vl-ink-primary)] flex flex-col lg:flex-row">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-[var(--vl-radius-sm)] focus:bg-[var(--vl-brand-crimson)] focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-[var(--vl-ink-on-crimson)]"
      >
        Skip to main content
      </a>

      {/* Desktop navigation rail (Planes UI architectural sticky sidebar) */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-72 lg:shrink-0 lg:flex-col lg:border-r lg:border-[var(--vl-border)] lg:bg-[var(--vl-bg-rail)]">
        <div className="vl-dot-grid flex h-[66px] items-center border-b border-[var(--vl-divider)] px-4">
          <VitalLinkBrandMark />
        </div>
        <div className="flex-1 overflow-y-auto">
          <NavList />
        </div>
        <SidebarFooterCard />
      </aside>

      {/* Mobile navigation drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation menu"
        >
          <div
            className="fixed inset-0 bg-[#0B131D]/70 backdrop-blur-xs"
            aria-hidden="true"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative z-10 flex w-76 max-w-[86vw] flex-col border-r border-[var(--vl-border)] bg-[var(--vl-bg-rail)] shadow-[var(--vl-shadow-md)]">
            <div className="vl-dot-grid flex h-[66px] items-center justify-between border-b border-[var(--vl-divider)] px-4">
              <VitalLinkBrandMark />
              <Button
                variant="ghost"
                size="sm"
                pill
                aria-label="Close navigation menu"
                onClick={() => setMobileNavOpen(false)}
                className="h-8 w-8 p-0"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
            <div className="flex-1 overflow-y-auto">
              <NavList onNavigate={() => setMobileNavOpen(false)} />
            </div>
            <SidebarFooterCard onNavigate={() => setMobileNavOpen(false)} />
          </div>
        </div>
      )}

      {/* Main workspace column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-[var(--vl-border)] bg-[var(--vl-bg-surface)]/82 backdrop-blur-xl">
          <div
            aria-hidden="true"
            className="h-[3px] w-full bg-gradient-to-r from-[var(--vl-brand-crimson)] via-[var(--vl-brand-amber)] to-[var(--vl-brand-teal)] opacity-90"
          />
          <div className="flex h-[63px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <Button
                variant="secondary"
                size="sm"
                pill
                aria-label="Open navigation menu"
                aria-expanded={mobileNavOpen}
                onClick={() => setMobileNavOpen(true)}
                className="lg:hidden"
              >
                <Menu className="h-4 w-4" aria-hidden="true" />
              </Button>
              <div className="flex items-center lg:hidden">
                <VitalLinkBrandMark compact />
              </div>

              {/* Active Route Context Pill */}
              <div className="hidden items-center gap-2 rounded-full border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)]/90 px-3 py-1.5 text-xs font-medium text-[var(--vl-ink-primary)] shadow-[var(--vl-shadow-xs)] sm:inline-flex">
                <span className="relative flex h-2 w-2" aria-hidden="true">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--vl-brand-crimson)] opacity-65" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-[var(--vl-brand-crimson)]" />
                </span>
                <span className="truncate font-semibold">{currentRoute?.label ?? "Overview"}</span>
                <span className="text-[var(--vl-border-strong)]">/</span>
                <span className="font-mono text-[11px] text-[var(--vl-ink-muted)]">
                  Phase {currentRoute?.stage ?? "8A"}
                </span>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2.5">
              <div className="hidden sm:flex">
                <HeaderHealthIndicator />
              </div>
              <Button
                variant="secondary"
                size="sm"
                pill
                onClick={toggleTheme}
                aria-label={nextThemeLabel}
                aria-pressed={theme === "dark"}
                leftIcon={
                  theme === "dark" ? (
                    <Sun className="h-3.5 w-3.5 text-[var(--vl-brand-amber)]" aria-hidden="true" />
                  ) : (
                    <Moon className="h-3.5 w-3.5 text-[var(--vl-brand-crimson)]" aria-hidden="true" />
                  )
                }
              >
                <span>{theme === "dark" ? "Light" : "Dark"}</span>
              </Button>
            </div>
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-6xl flex-1 px-4 py-7 sm:px-6 lg:px-8 focus:outline-none"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
