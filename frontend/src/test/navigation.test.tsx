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
    renderAppAt(["/"]);

    expect(
      screen.getByRole("heading", { name: "Strategic Inter-Hospital Blood Inventory Sharing" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Synthetic Simulation Boundary/i)).toBeInTheDocument();

    const sidebarNav = screen.getByRole("navigation", { name: "Primary navigation" });
    await user.click(within(sidebarNav).getByRole("link", { name: /Logic Explorer/i }));

    expect(
      await screen.findByRole("heading", { name: "Logic Explorer" }),
    ).toBeInTheDocument();

    await user.click(within(sidebarNav).getByRole("link", { name: /Scenario Lab/i }));
    expect(
      await screen.findByRole("heading", { name: "Scenario Lab & Network View" }),
    ).toBeInTheDocument();

    await user.click(within(sidebarNav).getByRole("link", { name: /Game Explorer/i }));
    expect(screen.getByRole("heading", { name: "Game Explorer" })).toBeInTheDocument();
    expect(screen.getByText(/will be implemented in Phase 8D/i)).toBeInTheDocument();

    await user.click(within(sidebarNav).getByRole("link", { name: /Methodology/i }));
    expect(screen.getByRole("heading", { name: "Methodology" })).toBeInTheDocument();
    expect(screen.getByText(/will be implemented in Phase 8F/i)).toBeInTheDocument();

    vi.unstubAllGlobals();
  });

  it("supports direct deep-route loading and mobile drawer open/close interactions", async () => {
    const user = userEvent.setup();
    renderAppAt(["/game"]);

    expect(screen.getByRole("heading", { name: "Game Explorer" })).toBeInTheDocument();

    const openBtn = screen.getByRole("button", { name: "Open navigation menu" });
    await user.click(openBtn);

    const drawer = screen.getByRole("dialog", { name: "Mobile navigation menu" });
    expect(drawer).toBeInTheDocument();

    await user.click(within(drawer).getByRole("link", { name: /Scenario Lab/i }));
    expect(screen.queryByRole("dialog", { name: "Mobile navigation menu" })).not.toBeInTheDocument();
    expect(
      await screen.findByRole("heading", { name: "Scenario Lab & Network View" }),
    ).toBeInTheDocument();

    // Open mobile menu again and close via Escape.
    await user.click(screen.getByRole("button", { name: "Open navigation menu" }));
    expect(screen.getByRole("dialog", { name: "Mobile navigation menu" })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "Mobile navigation menu" })).not.toBeInTheDocument();

    vi.unstubAllGlobals();
  });
});
