import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";

import { createVitalLinkQueryClient } from "@/api/queries";
import { AppRoutes } from "@/app/App";
import { ThemeProvider } from "@/app/theme";

function renderAppAt(initialEntries: string[]) {
  const fetchSpy = vi.fn<typeof fetch>().mockImplementation(async (input) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    if (url.includes("/api/compat")) {
      return new Response(
        JSON.stringify({
          core_version: "0.1.0",
          antigens: {
            "O-": [],
            "O+": ["RhD"],
            "A-": ["A"],
            "A+": ["A", "RhD"],
            "B-": ["B"],
            "B+": ["B", "RhD"],
            "AB-": ["A", "B"],
            "AB+": ["A", "B", "RhD"],
          },
          matrix: {},
          derivations: [],
          true_pair_count: 0,
          theorems: [],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }
    if (url.includes("/api/presets")) {
      return new Response(JSON.stringify({ core_version: "0.1.0", presets: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (url.includes("/api/game/solve")) {
      const m = {
        total_demand: 0,
        unmet_demand: 0,
        demand_fulfillment_rate: 100,
        transport_cost: 0,
        substitution_cost: 0,
        retained_inventory: 0,
        future_exposure: 0,
        social_cost: 0,
      };
      return new Response(
        JSON.stringify({
          core_version: "0.1.0",
          mechanism: "M1",
          players: ["H1", "H2", "H3"],
          sharing_levels: [0, 0.5, 1],
          payoff_table: [],
          equilibrium_count: 0,
          strict_equilibrium_count: 0,
          weak_equilibrium_count: 0,
          equilibria: [],
          weak_dominance_zero: [],
          efficiency: {
            has_pure_equilibrium: false,
            metric_kind: "epsilon_fallback_absolute_gap",
            social_optimum_profile: [0, 0, 0],
            social_optimum_cost: 0,
          },
          m3_pool_profile: [1, 1, 1],
          m3_pool_cost: 0,
          m3_opt_profile: [0, 0, 0],
          m3_opt_cost: 0,
          headline_profile: [0, 0, 0],
          headline_metrics: m,
          m0_metrics: m,
          m3_pool_metrics: m,
          m3_opt_metrics: m,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }
    if (url.includes("/api/experiments")) {
      return new Response(
        JSON.stringify({
          core_version: "0.1.0",
          runs: [],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }
    return new Response(JSON.stringify({ status: "ok", core_version: "0.1.0" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  });
  vi.stubGlobal("fetch", fetchSpy);

  const qc = createVitalLinkQueryClient({ retryDelay: () => 5 });
  return render(
    <ThemeProvider initialTheme="light">
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={initialEntries}>
          <AppRoutes />
        </MemoryRouter>
      </QueryClientProvider>
    </ThemeProvider>,
  );
}

describe("Application navigation and responsive mobile drawer", () => {
  it("loads Overview directly and navigates to all five planned Phase 8B–8F routes", async () => {
    const user = userEvent.setup();
    renderAppAt(["/overview"]);

    expect(
      screen.getByRole("heading", {
        name: "When hospitals share blood inventory, cooperation becomes an optimization problem.",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Synthetic Data Only/i)).toBeInTheDocument();

    const sidebarNav = screen.getByRole("navigation", { name: "Primary navigation" });
    const brandLinks = screen.getAllByRole("link", { name: /VitalLink/i });
    expect(brandLinks[0]).toHaveAttribute("href", "/");
    await user.click(within(sidebarNav).getByRole("link", { name: /Logic Explorer/i }));

    expect(
      await screen.findByRole("heading", { name: "Logic Explorer" }, { timeout: 5000 }),
    ).toBeInTheDocument();

    await user.click(within(sidebarNav).getByRole("link", { name: /Scenario Lab/i }));
    expect(
      await screen.findByRole("heading", { name: "Scenario Lab & Network View" }, { timeout: 5000 }),
    ).toBeInTheDocument();

    await user.click(within(sidebarNav).getByRole("link", { name: /Game Explorer/i }));
    expect(
      await screen.findByRole("heading", { name: "Game Explorer" }, { timeout: 5000 }),
    ).toBeInTheDocument();

    await user.click(within(sidebarNav).getByRole("link", { name: /Results & Experiments/i }));
    expect(
      await screen.findByRole("heading", { name: "Results & Experiments" }, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(await screen.findByText(/No published experiment runs found/i)).toBeInTheDocument();

    await user.click(within(sidebarNav).getByRole("link", { name: /Methodology/i }));
    expect(
      await screen.findByRole("heading", { name: "Methodology" }, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(screen.getByTestId("methodology-clinical-boundary")).toBeInTheDocument();

    vi.unstubAllGlobals();
  }, 15000);

  it("supports direct deep-route loading and mobile drawer open/close interactions", async () => {
    const user = userEvent.setup();
    renderAppAt(["/game"]);

    expect(
      await screen.findByRole("heading", { name: "Game Explorer" }, { timeout: 5000 }),
    ).toBeInTheDocument();

    const openBtn = screen.getByRole("button", { name: "Open navigation menu" });
    await user.click(openBtn);

    const drawer = screen.getByRole("dialog", { name: "Mobile navigation menu" });
    expect(drawer).toBeInTheDocument();

    await user.click(within(drawer).getByRole("link", { name: /Scenario Lab/i }));
    expect(screen.queryByRole("dialog", { name: "Mobile navigation menu" })).not.toBeInTheDocument();
    expect(
      await screen.findByRole("heading", { name: "Scenario Lab & Network View" }, { timeout: 5000 }),
    ).toBeInTheDocument();

    // Open mobile menu again and close via Escape.
    await user.click(screen.getByRole("button", { name: "Open navigation menu" }));
    expect(screen.getByRole("dialog", { name: "Mobile navigation menu" })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "Mobile navigation menu" })).not.toBeInTheDocument();

    vi.unstubAllGlobals();
  }, 15000);
});
