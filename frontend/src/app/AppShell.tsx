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

function VitalLinkBrandMark() {
  return (
    <Link
      to="/"
      className="group flex items-center gap-2.5 rounded-[var(--vl-radius-sm)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--vl-focus-ring)]"
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--vl-radius-sm)] bg-[#791D32] ring-1 ring-[#B4233A]/40">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
          <path
            d="M12 6.5L6.5 16.5M12 6.5L17.5 16.5M8 16.5H16"
            stroke="#F6B8C2"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <circle cx="12" cy="6.5" r="3.2" fill="#B4233A" stroke="#FFFFFF" strokeWidth="1.2" />
          <ellipse cx="12" cy="6.5" rx="1.3" ry="0.85" fill="#FBEAEC" opacity="0.9" />
          <circle cx="6.5" cy="16.5" r="2.1" fill="#FFFFFF" />
          <circle cx="17.5" cy="16.5" r="2.1" fill="#FFFFFF" />
        </svg>
      </span>
      <span className="flex flex-col leading-tight">
        <span className="text-sm font-semibold tracking-[-0.02em] text-[var(--vl-ink-primary)]">
          VitalLink
        </span>
        <span className="text-[11px] font-medium text-[var(--vl-ink-secondary)]">
          Blood Sharing Lab
        </span>
      </span>
    </Link>
  );
}

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Primary navigation" className="flex flex-col gap-1 px-3 py-4">
      <div className="px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--vl-ink-muted)]">
        Workspace
      </div>
      {APP_ROUTES.map((route) => {
        const Icon = ROUTE_ICONS[route.id];
        return (
          <NavLink
            key={route.id}
            to={route.path}
            end={route.path === "/"}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                "flex items-center justify-between gap-2 rounded-[var(--vl-radius-sm)] px-2.5 py-2 text-sm font-medium",
                "transition-colors duration-[var(--vl-transition-fast)]",
                "focus-visible:outline-2 focus-visible:outline-offset-[-1px] focus-visible:outline-[var(--vl-focus-ring)]",
                isActive
                  ? "border-l-2 border-[var(--vl-brand-crimson)] bg-[var(--vl-bg-accent)] text-[var(--vl-ink-primary)]"
                  : "border-l-2 border-transparent text-[var(--vl-ink-secondary)] hover:bg-[var(--vl-bg-subtle)] hover:text-[var(--vl-ink-primary)]",
              )
            }
          >
            {({ isActive }) => (
              <>
                <span className="flex min-w-0 items-center gap-2.5">
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0",
                      isActive
                        ? "text-[var(--vl-brand-crimson-text)]"
                        : "text-[var(--vl-ink-muted)]",
                    )}
                    aria-hidden="true"
                  />
                  <span className="truncate">{route.label}</span>
                </span>
                {route.status === "planned" && (
                  <Badge variant="neutral" size="sm">
                    {route.stage}
                  </Badge>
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
      <Badge variant="success" size="md" dot>
        <span className="tabular-nums">API v{query.data.core_version}</span>
      </Badge>
    );
  }
  if (isPotentiallyWaking) {
    return (
      <Badge variant="warning" size="md" dot>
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
    APP_ROUTES.find((r) =>
      r.path === "/" ? location.pathname === "/" : location.pathname.startsWith(r.path),
    ) ?? APP_ROUTES[0];

  const nextThemeLabel = theme === "light" ? "Switch to dark theme" : "Switch to light theme";

  return (
    <div className="min-h-screen bg-[var(--vl-bg-canvas)] text-[var(--vl-ink-primary)] flex flex-col lg:flex-row">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-[var(--vl-radius-sm)] focus:bg-[var(--vl-brand-crimson)] focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-[var(--vl-ink-on-crimson)]"
      >
        Skip to main content
      </a>

      {/* Desktop navigation rail */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-[var(--vl-border)] lg:bg-[var(--vl-bg-rail)]">
        <div className="flex h-14 items-center border-b border-[var(--vl-divider)] px-4">
          <VitalLinkBrandMark />
        </div>
        <div className="flex-1 overflow-y-auto">
          <NavList />
        </div>
        <div className="border-t border-[var(--vl-divider)] p-4">
          <p className="text-[11px] leading-relaxed text-[var(--vl-ink-secondary)]">
            Synthetic research simulation only. Not a clinical blood-bank or transfusion
            authorization tool.
          </p>
        </div>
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
            className="fixed inset-0 bg-[#0B131D]/60"
            aria-hidden="true"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-[var(--vl-border)] bg-[var(--vl-bg-rail)] shadow-[var(--vl-shadow-md)]">
            <div className="flex h-14 items-center justify-between border-b border-[var(--vl-divider)] px-4">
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
            <div className="border-t border-[var(--vl-divider)] p-4">
              <p className="text-[11px] leading-relaxed text-[var(--vl-ink-secondary)]">
                Synthetic research simulation only. Not for clinical decision-making.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Main workspace column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[var(--vl-border)] bg-[var(--vl-bg-surface)] px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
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
            <div className="flex min-w-0 items-center gap-2 lg:hidden">
              <span className="text-sm font-semibold tracking-[-0.015em] text-[var(--vl-ink-primary)]">
                VitalLink
              </span>
              <span className="text-[var(--vl-ink-muted)]" aria-hidden="true">
                /
              </span>
            </div>
            <span className="truncate text-sm font-medium text-[var(--vl-ink-secondary)]">
              {currentRoute?.label ?? "Overview"}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <div className="hidden sm:flex">
              <HeaderHealthIndicator />
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={toggleTheme}
              aria-label={nextThemeLabel}
              aria-pressed={theme === "dark"}
              leftIcon={
                theme === "dark" ? (
                  <Sun className="h-3.5 w-3.5 text-[var(--vl-brand-amber)]" aria-hidden="true" />
                ) : (
                  <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                )
              }
            >
              <span>{theme === "dark" ? "Light" : "Dark"}</span>
            </Button>
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8 focus:outline-none"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
