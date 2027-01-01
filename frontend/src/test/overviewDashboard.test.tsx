import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";

import { createVitalLinkQueryClient } from "@/api/queries";
import { AppRoutes } from "@/app/App";
import { ThemeProvider } from "@/app/theme";
import { DropdownMenu, Progress, Separator } from "@/design/primitives";

function renderOverviewApp() {
  const fetchSpy = vi.fn<typeof fetch>().mockImplementation(async () => {
    return new Response(JSON.stringify({ status: "ok", core_version: "0.1.0" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  });
  vi.stubGlobal("fetch", fetchSpy);

  const qc = createVitalLinkQueryClient({ retryDelay: () => 5 });
  return render(
    <ThemeProvider initialTheme="dark">
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={["/overview"]}>
          <AppRoutes />
        </MemoryRouter>
      </QueryClientProvider>
    </ThemeProvider>,
  );
}

describe("Overview Dashboard & AppShell Redesign", () => {
  it("renders Progress, DropdownMenu, and Separator primitives cleanly", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(
      <div>
        <Progress value={64} max={100} ariaLabel="Stock coverage" />
        <Separator />
        <DropdownMenu
          triggerLabel="Select option"
          options={[
            { id: "a", label: "Option A", selected: true, onSelect },
            { id: "b", label: "Option B", selected: false, onSelect },
          ]}
        />
      </div>,
    );

    const bar = screen.getByRole("progressbar", { name: "Stock coverage" });
    expect(bar).toHaveAttribute("aria-valuenow", "64");
    expect(screen.getByRole("separator")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Select option" }));
    const menu = screen.getByRole("menu");
    await user.click(within(menu).getByRole("menuitemradio", { name: "Option B" }));
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it("removes Phase badge from header, opens Ctrl+K search, and retains all Overview sections", async () => {
    const user = userEvent.setup();
    renderOverviewApp();

    // No Phase badge in top header or Overview table
    expect(screen.queryByText(/Phase 3A/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Phase 8/i)).not.toBeInTheDocument();

    // Direct Light/Dark theme toggle button works
    const themeToggle = screen.getByRole("button", { name: /Switch to light theme/i });
    await user.click(themeToggle);
    expect(document.documentElement).toHaveAttribute("data-theme", "light");
    await user.click(screen.getByRole("button", { name: /Switch to dark theme/i }));
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");

    // Original Overview sections & elements retained
    expect(screen.getByText(/VitalLink Research Platform/i)).toBeInTheDocument();
    expect(screen.getByText("Compatibility Space")).toBeInTheDocument();
    expect(screen.getByText("MILP Cross-Check")).toBeInTheDocument();
    expect(screen.getByText("3-Hospital Profiles")).toBeInTheDocument();
    expect(screen.getByText("Allocation Policies")).toBeInTheDocument();
    expect(screen.getByText("Network Stream Console")).toBeInTheDocument();
    expect(screen.getByText("Live Research Inquiries")).toBeInTheDocument();
    expect(
      screen.getByText("The Core Conflict: Compatibility, Uncertainty, and Incentives"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("4 · The Approach: Compatibility → Optimization → Game Theory → Simulation"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("5 · The Evidence: Reproducible Synthetic Benchmarks"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("6 · Exploration Path Across VitalLink"),
    ).toBeInTheDocument();

    // Global search opens with Ctrl+K and filters items
    await user.keyboard("{Control>}k{/Control}");
    const searchDialog = screen.getByRole("dialog", { name: "Global workspace search" });
    expect(searchDialog).toBeInTheDocument();
    const searchInput = within(searchDialog).getByRole("searchbox");
    await user.type(searchInput, "Northside");
    expect(within(searchDialog).getByText("H2 · Northside General")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "Global workspace search" })).not.toBeInTheDocument();

    vi.unstubAllGlobals();
  }, 15000);

  it("scrolls back to the top when navigating between routes", async () => {
    const user = userEvent.setup();
    const scrollToSpy = vi.fn();
    Object.defineProperty(window, "scrollTo", {
      configurable: true,
      writable: true,
      value: scrollToSpy,
    });

    renderOverviewApp();
    scrollToSpy.mockClear();

    await user.click(screen.getByRole("link", { name: /Open the Scenario Lab/i }));
    expect(
      await screen.findByRole("heading", { name: "Scenario Lab & Network View" }, { timeout: 5000 }),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(scrollToSpy).toHaveBeenCalledWith({ top: 0, left: 0, behavior: "auto" });
    });

    vi.unstubAllGlobals();
  }, 15000);
});
