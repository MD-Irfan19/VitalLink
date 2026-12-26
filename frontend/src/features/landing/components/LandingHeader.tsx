import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { ArrowRight, ChevronDown, Menu, Moon, Plus, Sun, X } from "lucide-react";
import { Link } from "react-router";

import { HEADER_NAV_GROUPS, type NavDropdownGroup } from "../content";
import { useLandingTheme, useReducedMotion } from "../hooks";

interface LandingHeaderProps {
  visible: boolean;
  onMenuOpenChange?: (open: boolean) => void;
}

export function LandingHeader({ visible, onMenuOpenChange }: LandingHeaderProps) {
  const { theme, toggleTheme } = useLandingTheme();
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

  const handleGroupKeyDown = (groupId: NavDropdownGroup["id"], event: KeyboardEvent<HTMLButtonElement>) => {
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
      const prev = HEADER_NAV_GROUPS[(idx - 1 + HEADER_NAV_GROUPS.length) % HEADER_NAV_GROUPS.length];
      if (prev) setOpenMenu(prev.id);
    }
  };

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
              className="group inline-flex items-center gap-2.5 rounded-full px-2.5 py-1.5 text-white transition-colors hover:bg-white/8 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e11d48]"
            >
              <span
                aria-hidden="true"
                className="relative grid h-6 w-6 grid-cols-2 grid-rows-2 rounded-lg border border-white/50 bg-black/50 p-[3px] transition-colors group-hover:border-[#fb7185]"
              >
                <span className="rounded-[2px] bg-white" />
                <span className="rounded-[2px] bg-[#e11d48]" />
                <span className="rounded-[2px] bg-[#e11d48]/75" />
                <span className="rounded-[2px] bg-white/45" />
              </span>
              <span className="text-[13px] font-semibold uppercase tracking-[0.2em] text-white">
                VitalLink
              </span>
            </Link>
          </div>

          {/* Right cluster: Desktop rounded pill nav dropdowns + rounded theme pill + rounded white CTA */}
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
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium tracking-[-0.01em] transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e11d48] ${
                        isOpen
                          ? "bg-white/12 text-white ring-1 ring-white/20"
                          : "text-[#c1c7d0] hover:bg-white/8 hover:text-white"
                      }`}
                    >
                      <span>{group.label}</span>
                      <Plus
                        aria-hidden="true"
                        className={`h-3 w-3 text-[#8c95a3] transition-transform ${
                          reducedMotion ? "" : "duration-200"
                        } ${isOpen ? "rotate-45 text-[#fb7185]" : ""}`}
                      />
                    </button>

                    {isOpen && (
                      <div
                        className="absolute right-0 top-[calc(100%+8px)] z-50 w-80 overflow-hidden rounded-2xl border border-white/15 bg-[#090b10]/95 p-2 backdrop-blur-xl shadow-[0_24px_60px_-12px_rgba(0,0,0,0.95)]"
                        onMouseEnter={cancelClose}
                        onMouseLeave={scheduleClose}
                      >
                        <div className="mb-1 rounded-xl border-b border-white/10 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#8c95a3]">
                          {group.label}
                        </div>
                        <ul className="space-y-1">
                          {group.items.map((item) => {
                            const content = (
                              <>
                                <div className="flex items-center justify-between text-[13px] font-medium text-white group-hover/item:text-[#fb7185]">
                                  <span>{item.label}</span>
                                  <ArrowRight className="h-3.5 w-3.5 -translate-x-1 opacity-0 transition-all group-hover/item:translate-x-0 group-hover/item:opacity-100" />
                                </div>
                                <p className="mt-0.5 text-[11px] leading-snug text-[#a1a8b3]">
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
                                    className="group/item block rounded-xl border border-transparent px-3 py-2 transition-colors hover:border-white/12 hover:bg-white/6 focus-visible:outline-2 focus-visible:outline-[#e11d48]"
                                  >
                                    {content}
                                  </Link>
                                ) : (
                                  <a
                                    href={item.to}
                                    onClick={() => setOpenMenu(null)}
                                    className="group/item block rounded-xl border border-transparent px-3 py-2 transition-colors hover:border-white/12 hover:bg-white/6 focus-visible:outline-2 focus-visible:outline-[#e11d48]"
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
                aria-label={theme === "light" ? "Switch to dark theme" : "Switch to light theme"}
                title={theme === "light" ? "Workspace theme: light (click to switch to dark)" : "Workspace theme: dark (click to switch to light)"}
                className="ml-1 inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/6 text-[#c1c7d0] transition-colors hover:border-white/35 hover:bg-white/12 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e11d48]"
              >
                {theme === "light" ? <Moon className="h-3.5 w-3.5" aria-hidden="true" /> : <Sun className="h-3.5 w-3.5" aria-hidden="true" />}
              </button>
            </nav>

            {/* Mobile compact rounded controls */}
            <div className="flex items-center gap-1.5 pr-1 min-[940px]:hidden">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={theme === "light" ? "Switch to dark theme" : "Switch to light theme"}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/6 text-[#c1c7d0] hover:text-white"
              >
                {theme === "light" ? <Moon className="h-3.5 w-3.5" aria-hidden="true" /> : <Sun className="h-3.5 w-3.5" aria-hidden="true" />}
              </button>
              <button
                type="button"
                aria-expanded={mobileOpen}
                aria-controls={mobileDialogId}
                aria-label={mobileOpen ? "Close menu" : "Open menu"}
                onClick={() => setMobileOpen((prev) => !prev)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/6 text-white"
              >
                {mobileOpen ? <X className="h-4 w-4" aria-hidden="true" /> : <Menu className="h-4 w-4" aria-hidden="true" />}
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
          className="fixed inset-x-3 bottom-3 top-[72px] z-50 overflow-y-auto rounded-3xl border border-white/15 bg-[#06080c]/98 p-5 text-white backdrop-blur-xl shadow-2xl min-[940px]:hidden"
        >
          <div className="space-y-3">
            {HEADER_NAV_GROUPS.map((group) => {
              const expanded = mobileExpanded === group.id;
              return (
                <div key={group.id} className="overflow-hidden rounded-2xl border border-white/12 bg-white/[0.03]">
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => setMobileExpanded(expanded ? null : group.id)}
                    className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-medium text-white"
                  >
                    <span>{group.label}</span>
                    <ChevronDown
                      aria-hidden="true"
                      className={`h-4 w-4 text-[#a1a8b3] transition-transform ${expanded ? "rotate-180" : ""}`}
                    />
                  </button>
                  {expanded && (
                    <ul className="border-t border-white/10 px-4 py-2">
                      {group.items.map((item) => (
                        <li key={item.label} className="border-b border-white/8 last:border-b-0">
                          {item.kind === "route" ? (
                            <Link
                              to={item.to}
                              onClick={() => setMobileOpen(false)}
                              className="block py-2.5 text-sm text-[#a1a8b3] hover:text-white"
                            >
                              {item.label}
                            </Link>
                          ) : (
                            <a
                              href={item.to}
                              onClick={() => setMobileOpen(false)}
                              className="block py-2.5 text-sm text-[#a1a8b3] hover:text-white"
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
