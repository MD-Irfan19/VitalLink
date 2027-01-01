import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { ArrowRight, ChevronDown, Menu, Moon, Plus, Sun, X } from "lucide-react";
import { Link } from "react-router";

import { useTheme } from "@/app/themeContext";
import { HEADER_NAV_GROUPS, type NavDropdownGroup } from "../content";
import { useReducedMotion } from "../hooks";

interface LandingHeaderProps {
  visible: boolean;
  onMenuOpenChange?: (open: boolean) => void;
}

export function LandingHeader({ visible, onMenuOpenChange }: LandingHeaderProps) {
  const { theme, toggleTheme } = useTheme();
  const reducedMotion = useReducedMotion();
  const [openMenu, setOpenMenu] = useState<NavDropdownGroup["id"] | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileExpanded, setMobileExpanded] = useState<NavDropdownGroup["id"] | null>("platform");
  const closeTimerRef = useRef<number | null>(null);
  const headerRef = useRef<HTMLElement | null>(null);
  const mobileDialogId = useId();

  useEffect(() => {
    onMenuOpenChange?.(mobileOpen || openMenu !== null);
  }, [mobileOpen, openMenu, onMenuOpenChange]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const onDocKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenMenu(null);
        setMobileOpen(false);
      }
    };
    const onDocPointerDown = (event: PointerEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener("keydown", onDocKeyDown);
    document.addEventListener("pointerdown", onDocPointerDown);
    return () => {
      document.removeEventListener("keydown", onDocKeyDown);
      document.removeEventListener("pointerdown", onDocPointerDown);
    };
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileOpen]);

  const scheduleClose = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = window.setTimeout(() => {
      setOpenMenu(null);
    }, 90);
  };

  const cancelClose = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const handleGroupKeyDown = (
    groupId: NavDropdownGroup["id"],
    event: KeyboardEvent<HTMLButtonElement>,
  ) => {
    if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setOpenMenu(groupId);
    } else if (event.key === "Escape") {
      setOpenMenu(null);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      const idx = HEADER_NAV_GROUPS.findIndex((g) => g.id === groupId);
      const next = HEADER_NAV_GROUPS[(idx + 1) % HEADER_NAV_GROUPS.length];
      if (next) setOpenMenu(next.id);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      const idx = HEADER_NAV_GROUPS.findIndex((g) => g.id === groupId);
      const prev =
        HEADER_NAV_GROUPS[(idx - 1 + HEADER_NAV_GROUPS.length) % HEADER_NAV_GROUPS.length];
      if (prev) setOpenMenu(prev.id);
    }
  };

  const nextThemeLabel = theme === "light" ? "Switch to dark theme" : "Switch to light theme";

  return (
    <>
      <header
        ref={headerRef}
        data-visible={visible ? "true" : "false"}
        className="vl-land-header"
      >
        <div className="vl-land-header-shell flex items-stretch justify-between pl-4 sm:pl-5">
          {/* Left: Rounded pill emblem + wordmark -> links to "/" */}
          <div className="flex items-center">
            <Link
              to="/"
              onClick={() => {
                setOpenMenu(null);
                setMobileOpen(false);
              }}
              className="group inline-flex items-center gap-2.5 rounded-full px-2.5 py-1.5 text-[var(--vl-land-ink)] transition-colors hover:bg-[var(--vl-land-nav-pill-hover-bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--vl-focus-ring)]"
            >
              <span
                aria-hidden="true"
                className="relative grid h-6 w-6 grid-cols-2 grid-rows-2 rounded-lg border border-[var(--vl-land-grid-strong)] bg-[var(--vl-land-surface)] p-[3px] transition-colors group-hover:border-[var(--vl-land-crimson)]"
              >
                <span className="rounded-[2px] bg-[var(--vl-land-ink)]" />
                <span className="rounded-[2px] bg-[var(--vl-land-crimson)]" />
                <span className="rounded-[2px] bg-[var(--vl-land-crimson)]/70" />
                <span className="rounded-[2px] bg-[var(--vl-land-ink)]/35" />
              </span>
              <span className="text-[13px] font-semibold uppercase tracking-[0.2em] text-[var(--vl-land-ink)]">
                VitalLink
              </span>
            </Link>
          </div>

          {/* Right cluster: Desktop rounded pill nav dropdowns + theme toggle + CTA */}
          <div className="flex items-stretch gap-2">
            <nav
              aria-label="Landing navigation"
              className="hidden items-center gap-1 pr-2 min-[940px]:flex lg:gap-2"
            >
              {HEADER_NAV_GROUPS.map((group) => {
                const isOpen = openMenu === group.id;
                return (
                  <div
                    key={group.id}
                    className="relative flex h-full items-center"
                    onMouseEnter={() => {
                      cancelClose();
                      setOpenMenu(group.id);
                    }}
                    onMouseLeave={scheduleClose}
                  >
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-haspopup="true"
                      onClick={() => setOpenMenu(isOpen ? null : group.id)}
                      onKeyDown={(e) => handleGroupKeyDown(group.id, e)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium tracking-[-0.01em] transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--vl-focus-ring)] ${
                        isOpen
                          ? "bg-[var(--vl-land-nav-pill-active-bg)] text-[var(--vl-land-ink)] ring-1 ring-[var(--vl-land-grid-strong)]"
                          : "text-[var(--vl-land-ink-secondary)] hover:bg-[var(--vl-land-nav-pill-hover-bg)] hover:text-[var(--vl-land-ink)]"
                      }`}
                    >
                      <span>{group.label}</span>
                      <Plus
                        aria-hidden="true"
                        className={`h-3 w-3 text-[var(--vl-land-ink-muted)] transition-transform ${
                          reducedMotion ? "" : "duration-200"
                        } ${isOpen ? "rotate-45 text-[var(--vl-land-crimson-text)]" : ""}`}
                      />
                    </button>

                    {isOpen && (
                      <div
                        className="absolute right-0 top-[calc(100%+8px)] z-50 w-80 overflow-hidden rounded-2xl border border-[var(--vl-land-grid-strong)] bg-[var(--vl-land-surface)]/95 p-2 backdrop-blur-xl shadow-[var(--vl-land-window-shadow)]"
                        onMouseEnter={cancelClose}
                        onMouseLeave={scheduleClose}
                      >
                        <div className="mb-1 border-b border-[var(--vl-land-grid)] px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--vl-land-ink-muted)]">
                          {group.label}
                        </div>
                        <ul className="space-y-1">
                          {group.items.map((item) => {
                            const content = (
                              <>
                                <div className="flex items-center justify-between text-[13px] font-medium text-[var(--vl-land-ink)] group-hover/item:text-[var(--vl-land-crimson-text)]">
                                  <span>{item.label}</span>
                                  <ArrowRight className="h-3.5 w-3.5 -translate-x-1 opacity-0 transition-all group-hover/item:translate-x-0 group-hover/item:opacity-100" />
                                </div>
                                <p className="mt-0.5 text-[11px] leading-snug text-[var(--vl-land-ink-secondary)]">
                                  {item.description}
                                </p>
                              </>
                            );
                            return (
                              <li key={item.label}>
                                {item.kind === "route" ? (
                                  <Link
                                    to={item.to}
                                    onClick={() => setOpenMenu(null)}
                                    className="group/item block rounded-xl border border-transparent px-3 py-2 transition-colors hover:border-[var(--vl-land-grid)] hover:bg-[var(--vl-land-surface-elevated)] focus-visible:outline-2 focus-visible:outline-[var(--vl-focus-ring)]"
                                  >
                                    {content}
                                  </Link>
                                ) : (
                                  <a
                                    href={item.to}
                                    onClick={() => setOpenMenu(null)}
                                    className="group/item block rounded-xl border border-transparent px-3 py-2 transition-colors hover:border-[var(--vl-land-grid)] hover:bg-[var(--vl-land-surface-elevated)] focus-visible:outline-2 focus-visible:outline-[var(--vl-focus-ring)]"
                                  >
                                    {content}
                                  </a>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    )}
                  </div>
                );
              })}

              <button
                type="button"
                onClick={toggleTheme}
                aria-label={nextThemeLabel}
                aria-pressed={theme === "dark"}
                title={nextThemeLabel}
                className="ml-1 inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--vl-land-grid-strong)] bg-[var(--vl-land-surface)] text-[var(--vl-land-ink-secondary)] transition-colors hover:border-[var(--vl-land-crimson)] hover:text-[var(--vl-land-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--vl-focus-ring)]"
              >
                {theme === "dark" ? (
                  <Sun className="h-3.5 w-3.5 text-[var(--vl-brand-amber)]" aria-hidden="true" />
                ) : (
                  <Moon className="h-3.5 w-3.5 text-[var(--vl-land-crimson)]" aria-hidden="true" />
                )}
              </button>
            </nav>

            {/* Mobile compact rounded controls */}
            <div className="flex items-center gap-1.5 pr-1 min-[940px]:hidden">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={nextThemeLabel}
                aria-pressed={theme === "dark"}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--vl-land-grid-strong)] bg-[var(--vl-land-surface)] text-[var(--vl-land-ink-secondary)] hover:text-[var(--vl-land-ink)]"
              >
                {theme === "dark" ? (
                  <Sun className="h-3.5 w-3.5 text-[var(--vl-brand-amber)]" aria-hidden="true" />
                ) : (
                  <Moon className="h-3.5 w-3.5 text-[var(--vl-land-crimson)]" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                aria-expanded={mobileOpen}
                aria-controls={mobileDialogId}
                aria-label={mobileOpen ? "Close menu" : "Open menu"}
                onClick={() => setMobileOpen((prev) => !prev)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--vl-land-grid-strong)] bg-[var(--vl-land-surface)] text-[var(--vl-land-ink)]"
              >
                {mobileOpen ? (
                  <X className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Menu className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>

            {/* Rounded pill CTA inside the floating navigation bar */}
            <Link to="/overview" className="vl-land-header-cta">
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Get Started</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Mobile full-screen floating rounded drawer rendered outside blurred <header> */}
      {mobileOpen && (
        <div
          id={mobileDialogId}
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
          className="fixed inset-x-3 bottom-3 top-[72px] z-50 overflow-y-auto rounded-3xl border border-[var(--vl-land-grid-strong)] bg-[var(--vl-land-surface)]/98 p-5 text-[var(--vl-land-ink)] backdrop-blur-xl shadow-2xl min-[940px]:hidden"
        >
          <div className="space-y-3">
            {HEADER_NAV_GROUPS.map((group) => {
              const expanded = mobileExpanded === group.id;
              return (
                <div
                  key={group.id}
                  className="overflow-hidden rounded-2xl border border-[var(--vl-land-grid)] bg-[var(--vl-land-surface-elevated)]"
                >
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => setMobileExpanded(expanded ? null : group.id)}
                    className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-medium text-[var(--vl-land-ink)]"
                  >
                    <span>{group.label}</span>
                    <ChevronDown
                      aria-hidden="true"
                      className={`h-4 w-4 text-[var(--vl-land-ink-secondary)] transition-transform ${
                        expanded ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {expanded && (
                    <ul className="border-t border-[var(--vl-land-grid)] px-4 py-2">
                      {group.items.map((item) => (
                        <li
                          key={item.label}
                          className="border-b border-[var(--vl-land-grid)] last:border-b-0"
                        >
                          {item.kind === "route" ? (
                            <Link
                              to={item.to}
                              onClick={() => setMobileOpen(false)}
                              className="block py-2.5 text-sm text-[var(--vl-land-ink-secondary)] hover:text-[var(--vl-land-ink)]"
                            >
                              {item.label}
                            </Link>
                          ) : (
                            <a
                              href={item.to}
                              onClick={() => setMobileOpen(false)}
                              className="block py-2.5 text-sm text-[var(--vl-land-ink-secondary)] hover:text-[var(--vl-land-ink)]"
                            >
                              {item.label}
                            </a>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}

            <Link
              to="/overview"
              onClick={() => setMobileOpen(false)}
              className="vl-land-btn-primary w-full justify-between rounded-full"
            >
              <span>Enter VitalLink Workspace</span>
              <ArrowRight className="vl-land-btn-arrow h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      )}
    </>
  );
}
