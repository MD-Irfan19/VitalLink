import { useEffect, useState, type ReactNode } from "react";
import {
  Activity,
  BarChart3,
  BookOpen,
  Compass,
  GitBranch,
  Grid2x2,
  Info,
  Menu,
  Moon,
  Search,
  SlidersHorizontal,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import { Link, NavLink, useLocation } from "react-router";

import { useBackendHealthQuery } from "@/api/queries";
import sidebarRbcImg from "@/assets/sidebar-rbc.jpg";
import { Badge, Button } from "@/design/primitives";
import { cn } from "@/lib/cn";
import { GlobalSearchDialog } from "./GlobalSearchDialog";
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
      className="group inline-flex items-center gap-2.5 rounded-lg py-1 pr-2 transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--vl-focus-ring)]"
    >
      <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[color-mix(in_srgb,var(--vl-brand-crimson)_40%,transparent)] bg-[var(--vl-brand-crimson)] text-white shadow-[var(--vl-shadow-xs)]">
        <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" aria-hidden="true">
          <path
            d="M12 6.5L6.5 16.5M12 6.5L17.5 16.5M8 16.5H16"
            stroke="#FFE4E8"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <circle cx="12" cy="6.5" r="3.1" fill="#9F1239" stroke="#FFFFFF" strokeWidth="1.3" />
          <circle cx="6.5" cy="16.5" r="2.1" fill="#FFFFFF" />
          <circle cx="17.5" cy="16.5" r="2.1" fill="#FFFFFF" />
        </svg>
      </span>
      <span className="flex flex-col leading-tight">
        <span className="text-sm font-semibold tracking-[-0.02em] text-[var(--vl-ink-primary)]">
          VitalLink
        </span>
        {!compact && (
          <span className="text-[11px] text-[var(--vl-ink-secondary)]">
            PRBC Sharing &amp; Strategy
          </span>
        )}
      </span>
    </Link>
  );
}

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Primary navigation" className="flex flex-col gap-1 px-3 py-4">
      <div className="mb-1.5 px-2.5">
        <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--vl-ink-muted)]">
          Research Modules
        </span>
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
                "group relative flex items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium",
                "transition-colors duration-[var(--vl-transition-fast)]",
                "focus-visible:outline-2 focus-visible:outline-offset-[-1px] focus-visible:outline-[var(--vl-focus-ring)]",
                isActive
                  ? "bg-[var(--vl-bg-accent)]/75 text-[var(--vl-ink-primary)] ring-1 ring-[color-mix(in_srgb,var(--vl-brand-crimson)_35%,var(--vl-border))]"
                  : "text-[var(--vl-ink-secondary)] hover:bg-[var(--vl-bg-subtle)] hover:text-[var(--vl-ink-primary)]",
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-r-full bg-[var(--vl-brand-crimson)]"
                  />
                )}
                <span className="flex min-w-0 items-center gap-2.5">
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0 transition-colors",
                      isActive
                        ? "text-[var(--vl-brand-crimson-text)]"
                        : "text-[var(--vl-ink-muted)] group-hover:text-[var(--vl-ink-primary)]",
                    )}
                    aria-hidden="true"
                  />
                  <span className="truncate">{route.label}</span>
                </span>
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
      <Badge variant="success" size="md" dot>
        <span className="tabular-nums">API v{query.data.core_version}</span>
      </Badge>
    );
  }
  if (isPotentiallyWaking) {
    return (
      <Badge variant="warning" size="md" dot pulse>
        API waking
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

function SidebarBloodBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <img
        src={sidebarRbcImg}
        alt=""
        className="h-full w-full object-cover object-bottom opacity-20 dark:opacity-90"
        style={{
          maskImage: "linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.75) 28%, black 60%)",
          WebkitMaskImage:
            "linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.75) 28%, black 60%)",
        }}
      />
    </div>
  );
}

function SidebarFooterCard({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <div className="relative overflow-hidden border-t border-[var(--vl-border)] px-3 pt-3 pb-16">
      <SidebarBloodBackdrop />
      <div className="relative space-y-2.5">
        <Link
          to="/"
          onClick={onNavigate}
          className="group flex items-center justify-between rounded-lg border border-[color-mix(in_srgb,var(--vl-brand-crimson)_35%,var(--vl-border))] bg-[var(--vl-bg-accent)]/75 px-3 py-2 text-xs font-medium text-[var(--vl-ink-primary)] backdrop-blur-xs transition-colors hover:border-[var(--vl-brand-crimson)]/60 hover:bg-[var(--vl-bg-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--vl-focus-ring)]"
        >
          <span className="inline-flex items-center gap-2">
            <Sparkles className="h-3.5 w-3.5 text-[var(--vl-brand-crimson-text)]" aria-hidden="true" />
            <span>Landing Showcase</span>
          </span>
          <span
            aria-hidden="true"
            className="text-xs text-[var(--vl-ink-muted)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
          >
            ↗
          </span>
        </Link>
        <div className="rounded-lg border border-[var(--vl-border)] bg-[var(--vl-bg-surface)]/85 px-3 py-2.5 backdrop-blur-xs">
          <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--vl-ink-muted)]">
            <Info className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>Research Notice</span>
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-[var(--vl-ink-secondary)]">
            Synthetic research simulation only. Not a clinical blood bank or transfusion authorization
            tool.
          </p>
        </div>
      </div>
    </div>
  );
}

export interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const nextThemeLabel = theme === "light" ? "Switch to dark theme" : "Switch to light theme";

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

  useEffect(() => {
    const onGlobalKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onGlobalKeyDown);
    return () => window.removeEventListener("keydown", onGlobalKeyDown);
  }, []);

  return (
    <div className="min-h-screen bg-[var(--vl-bg-canvas)] text-[var(--vl-ink-primary)] flex flex-col lg:flex-row">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-[var(--vl-radius-sm)] focus:bg-[var(--vl-brand-crimson)] focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-[var(--vl-ink-on-crimson)]"
      >
        Skip to main content
      </a>

      {/* Desktop navigation rail */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-[var(--vl-border)] lg:bg-[var(--vl-bg-rail)]">
        <div className="flex h-14 items-center border-b border-[var(--vl-border)] px-4">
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
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            aria-hidden="true"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative z-10 flex w-72 max-w-[86vw] flex-col border-r border-[var(--vl-border)] bg-[var(--vl-bg-rail)] shadow-[var(--vl-shadow-md)]">
            <div className="flex h-14 items-center justify-between border-b border-[var(--vl-border)] px-4">
              <VitalLinkBrandMark />
              <Button
                variant="ghost"
                size="sm"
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
        <header className="sticky top-0 z-30 border-b border-[var(--vl-border)] bg-[var(--vl-bg-canvas)]/92 backdrop-blur-md">
          <div className="flex h-14 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <Button
                variant="secondary"
                size="sm"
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

              {/* Clean Global Search Trigger (Ctrl + K) */}
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label="Search modules, hospitals, or scenarios (Ctrl + K)"
                className="group hidden h-9 w-full max-w-md items-center justify-between gap-3 rounded-lg border border-[var(--vl-border)] bg-[var(--vl-bg-surface)] px-3 text-xs text-[var(--vl-ink-muted)] transition-colors hover:border-[var(--vl-border-strong)] hover:text-[var(--vl-ink-secondary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--vl-focus-ring)] sm:flex"
              >
                <span className="inline-flex min-w-0 items-center gap-2">
                  <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">Search modules, hospitals, or scenarios…</span>
                </span>
                <kbd className="shrink-0 rounded border border-[var(--vl-border)] bg-[var(--vl-bg-subtle)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--vl-ink-secondary)]">
                  Ctrl + K
                </kbd>
              </button>
            </div>

            <div className="flex shrink-0 items-center gap-2.5">
              <Button
                variant="ghost"
                size="sm"
                aria-label="Open search"
                onClick={() => setSearchOpen(true)}
                className="h-8 w-8 p-0 sm:hidden"
              >
                <Search className="h-4 w-4" aria-hidden="true" />
              </Button>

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
          className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8 focus:outline-none"
        >
          {children}
        </main>
      </div>

      <GlobalSearchDialog open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}
