import { QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createVitalLinkQueryClient } from "@/api/queries";
import { AppRoutes } from "@/app/App";
import { ThemeProvider } from "@/app/theme";
import { LandingPage } from "@/features/landing/LandingPage";

function stubMatchMedia(reducedMotion: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockImplementation((query: string) => ({
      matches: query === "(prefers-reduced-motion: reduce)" ? reducedMotion : false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );
}

function stubHealthFetch() {
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ status: "ok", core_version: "0.1.0" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    ),
  );
}

describe("Enlighten-structured / standalone landing page", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it("renders lazily at / without AppShell navigation and displays all sections", async () => {
    stubMatchMedia(false);
    stubHealthFetch();

    const qc = createVitalLinkQueryClient({ retryDelay: () => 5 });
    render(
      <ThemeProvider initialTheme="light">
        <QueryClientProvider client={qc}>
          <MemoryRouter initialEntries={["/"]}>
            <AppRoutes />
          </MemoryRouter>
        </QueryClientProvider>
      </ThemeProvider>,
    );

    expect(
      await screen.findByRole(
        "heading",
        { level: 1, name: /When hospitals hold back,\s*shortages can grow\./i },
        { timeout: 5000 },
      ),
    ).toBeInTheDocument();

    // Standalone: no AppShell primary sidebar
    expect(screen.queryByRole("navigation", { name: "Primary navigation" })).not.toBeInTheDocument();

    // Header brand links to "/" and Get Started links to "/overview"
    expect(screen.getByRole("banner").querySelector('a[href="/"]')).not.toBeNull();
    const landingNav = screen.getByRole("navigation", { name: "Landing navigation" });
    expect(within(landingNav).getByRole("button", { name: "Platform" })).toBeInTheDocument();
    expect(within(landingNav).getByRole("button", { name: "Project" })).toBeInTheDocument();
    expect(within(landingNav).getByRole("button", { name: "Questions" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Get Started/i })).toHaveAttribute("href", "/overview");

    // Hero copy & rotating globe
    expect(
      screen.getByText("Model how strategy and uncertain demand shape blood sharing between hospitals."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Explore the Platform/i })).toBeInTheDocument();
    expect(screen.getByTestId("landing-hero-network")).toHaveAttribute("data-motion", "animated");
    const h1Btn = screen.getByRole("button", { name: /H1 · North Metro/i });
    expect(h1Btn).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(h1Btn);
    expect(h1Btn).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText(/O- Surplus \(\+14u\)/i)).toBeInTheDocument();

    // Intro band
    expect(screen.getByRole("heading", { name: "Check compatibility" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Simulate transfers" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Test cooperation" })).toBeInTheDocument();

    // Platform
    expect(screen.getByRole("heading", { name: "Where strategy meets supply." })).toBeInTheDocument();

    // Under the hood
    expect(screen.getByRole("heading", { name: "Predicate Logic" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Min-Cost Flow" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Game Theory" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Monte Carlo Simulation" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Typed API and React UI" })).toBeInTheDocument();

    // Research questions 001-004
    expect(screen.getByText("001")).toBeInTheDocument();
    expect(screen.getByText("Free-riding: does open sharing invite it?")).toBeInTheDocument();
    expect(screen.getByText("002")).toBeInTheDocument();
    expect(screen.getByText("Reciprocity: can it raise sharing?")).toBeInTheDocument();
    expect(screen.getByText("003")).toBeInTheDocument();
    expect(screen.getByText("Cost of anarchy: what does non-cooperation cost?")).toBeInTheDocument();
    expect(screen.getByText("004")).toBeInTheDocument();
    expect(screen.getByText("Sustainability: when can cooperation last?")).toBeInTheDocument();

    // Closing CTA & Footer
    expect(
      screen.getByRole("heading", { name: "Ready to see the network in action?" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Enter the Network/i })).toHaveAttribute(
      "href",
      "/overview",
    );
    expect(
      screen.getByText(/Research prototype\. Not for clinical or transfusion decisions\./i),
    ).toBeInTheDocument();
    const footer = screen.getByRole("contentinfo");
    expect(within(footer).getByRole("heading", { name: "Platform" })).toBeInTheDocument();
    expect(within(footer).getByRole("heading", { name: "Capabilities" })).toBeInTheDocument();
    expect(within(footer).getByRole("heading", { name: "Project" })).toBeInTheDocument();
    expect(within(footer).getByRole("heading", { name: "Research Questions" })).toBeInTheDocument();
  });

  it("opens header dropdowns on hover and keyboard, and closes on Escape", async () => {
    stubMatchMedia(false);
    const user = userEvent.setup();

    render(
      <ThemeProvider initialTheme="light">
        <MemoryRouter initialEntries={["/"]}>
          <LandingPage />
        </MemoryRouter>
      </ThemeProvider>,
    );

    const nav = screen.getByRole("navigation", { name: "Landing navigation" });
    const platformBtn = within(nav).getByRole("button", { name: "Platform" });

    // Hover opens dropdown
    await user.hover(platformBtn);
    expect(platformBtn).toHaveAttribute("aria-expanded", "true");
    expect(within(nav).getByRole("link", { name: /Logic Explorer/i })).toHaveAttribute(
      "href",
      "/logic",
    );
    await user.unhover(platformBtn);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 120));
    });
    expect(platformBtn).toHaveAttribute("aria-expanded", "false");

    // Keyboard ArrowDown opens, Escape closes
    const projectBtn = within(nav).getByRole("button", { name: "Project" });
    projectBtn.focus();
    await user.keyboard("{ArrowDown}");
    expect(projectBtn).toHaveAttribute("aria-expanded", "true");
    expect(within(nav).getByRole("link", { name: /Methodology/i })).toHaveAttribute(
      "href",
      "/methodology",
    );

    await user.keyboard("{Escape}");
    expect(projectBtn).toHaveAttribute("aria-expanded", "false");
  });

  it("switches sticky capability tabs with keyboard and click and highlights each row", async () => {
    stubMatchMedia(false);
    const user = userEvent.setup();

    render(
      <ThemeProvider initialTheme="light">
        <MemoryRouter initialEntries={["/"]}>
          <LandingPage />
        </MemoryRouter>
      </ThemeProvider>,
    );

    const logicTab = screen.getByRole("tab", { name: /Compatibility Logic/i });
    expect(logicTab).toHaveAttribute("aria-selected", "true");
    const panel = screen.getByRole("tabpanel");
    expect(panel).toHaveTextContent("27 compatible donor–recipient pairs");
    expect(within(panel).getByRole("link", { name: /Learn More/i })).toHaveAttribute("href", "/logic");

    logicTab.focus();
    await user.keyboard("{ArrowRight}");
    const flowTab = screen.getByRole("tab", { name: /Flow Optimization/i });
    expect(flowTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Local patients first, then min-cost flow");
    expect(within(screen.getByRole("tabpanel")).getByRole("link", { name: /Learn More/i })).toHaveAttribute(
      "href",
      "/lab",
    );

    await user.click(screen.getByRole("tab", { name: /Game Analysis/i }));
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Equilibria, reciprocity, repeated games");
    expect(within(screen.getByRole("tabpanel")).getByRole("link", { name: /Learn More/i })).toHaveAttribute(
      "href",
      "/game",
    );

    await user.click(screen.getByRole("tab", { name: /Monte Carlo Experiments/i }));
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Reproducible, verified runs");
    expect(within(screen.getByRole("tabpanel")).getByRole("link", { name: /Learn More/i })).toHaveAttribute(
      "href",
      "/results",
    );
  });

  it("handles Enter the Network hover dots, crimson pulse <800ms, double-click guard, modifier clicks, and Get Started", () => {
    stubMatchMedia(false);
    vi.useFakeTimers();

    const { unmount } = render(
      <ThemeProvider initialTheme="light">
        <MemoryRouter initialEntries={["/"]}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/overview" element={<div data-testid="app-overview">Workspace Overview</div>} />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>,
    );

    const stage = screen.getByTestId("landing-cta-stage");
    const enterLink = screen.getByRole("link", { name: /Enter the Network/i });
    expect(stage).toHaveAttribute("data-engaged", "false");

    fireEvent.mouseEnter(enterLink);
    expect(stage).toHaveAttribute("data-engaged", "true");
    fireEvent.mouseLeave(enterLink);
    expect(stage).toHaveAttribute("data-engaged", "false");

    fireEvent.focus(enterLink);
    expect(stage).toHaveAttribute("data-engaged", "true");

    // Ctrl+click & Cmd+click must not intercept
    fireEvent.click(enterLink, { ctrlKey: true });
    fireEvent.click(enterLink, { metaKey: true });
    expect(screen.queryByTestId("landing-crimson-pulse")).not.toBeInTheDocument();

    // Plain click triggers crimson pulse and blocks double-clicks
    fireEvent.click(enterLink, { button: 0 });
    fireEvent.click(enterLink, { button: 0 });
    expect(screen.getAllByTestId("landing-crimson-pulse")).toHaveLength(1);
    expect(screen.queryByTestId("app-overview")).not.toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(screen.getByTestId("app-overview")).toBeInTheDocument();

    unmount();
  });

  it("navigates immediately on Enter the Network and Get Started when prefers-reduced-motion is enabled", async () => {
    stubMatchMedia(true);
    const user = userEvent.setup();

    const { unmount } = render(
      <ThemeProvider initialTheme="light">
        <MemoryRouter initialEntries={["/"]}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/overview" element={<div data-testid="app-overview">Workspace Overview</div>} />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>,
    );

    expect(screen.getByTestId("landing-hero-network")).toHaveAttribute("data-motion", "reduced");
    await user.click(screen.getByRole("link", { name: /Enter the Network/i }));
    expect(screen.queryByTestId("landing-crimson-pulse")).not.toBeInTheDocument();
    expect(screen.getByTestId("app-overview")).toBeInTheDocument();

    unmount();
    render(
      <ThemeProvider initialTheme="light">
        <MemoryRouter initialEntries={["/"]}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/overview" element={<div data-testid="app-overview">Workspace Overview</div>} />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>,
    );

    await user.click(screen.getByRole("link", { name: /Get Started/i }));
    expect(screen.getByTestId("app-overview")).toBeInTheDocument();
  });

  it("toggles global workspace light/dark theme via the landing header button", async () => {
    stubMatchMedia(false);
    stubHealthFetch();
    const user = userEvent.setup();

    render(
      <ThemeProvider initialTheme="light">
        <QueryClientProvider client={createVitalLinkQueryClient({ retryDelay: () => 5 })}>
          <MemoryRouter initialEntries={["/"]}>
            <AppRoutes />
          </MemoryRouter>
        </QueryClientProvider>
      </ThemeProvider>,
    );

    const toggleButtons = await screen.findAllByRole(
      "button",
      { name: "Switch to dark theme" },
      { timeout: 5000 },
    );
    expect(document.documentElement).toHaveAttribute("data-theme", "light");
    expect(document.documentElement).not.toHaveClass("dark");

    await user.click(toggleButtons[0]!);
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    expect(document.documentElement).toHaveClass("dark");
    expect(window.localStorage.getItem("vitallink-theme")).toBe("dark");
    expect(
      screen.getAllByRole("button", { name: "Switch to light theme" }).length,
    ).toBeGreaterThan(0);

    // Navigating via Get Started carries the stored dark theme into the dashboard
    await user.click(screen.getByRole("link", { name: /Get Started/i }));
    expect(
      await screen.findByRole(
        "heading",
        {
          name: "When hospitals share blood inventory, cooperation becomes an optimization problem.",
        },
        { timeout: 5000 },
      ),
    ).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    expect(window.localStorage.getItem("vitallink-theme")).toBe("dark");
  });
});
