import { expect, test } from "@playwright/test";

import { BASELINE_GAME_SOLVE_M1 } from "../src/test/fixtures/baselineGameSolveFixtures.ts";

function createBaselineGameSolvePayload() {
  return structuredClone(BASELINE_GAME_SOLVE_M1);
}

test.describe("Phase 8D Game Explorer User Journey", () => {
  test("solves 27 profiles, filters equilibria, sorts by social cost, explores 3x3 slice, opens profile in Scenario Lab, and supports dark mode and mobile", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.route("**/health", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ status: "ok", core_version: "0.1.0" }),
      });
    });

    await page.route("**/api/game/solve", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(createBaselineGameSolvePayload()),
      });
    });

    await page.route("**/api/presets", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ core_version: "0.1.0", presets: [] }),
      });
    });

    await page.route("**/api/clear", async (route) => {
      const payload = route.request().postDataJSON() as Record<string, unknown>;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          core_version: "0.1.0",
          mechanism: payload.mechanism ?? "M1",
          scenario_id: (payload.scenario as { id?: string } | undefined)?.id ?? "normal",
          profile: payload.profile ?? { H1: 0, H2: 0.5, H3: 0.5 },
          local_first: [],
          local_subs: [],
          transfers: [],
          unmet: [],
          leftover: [],
          export_caps: [],
          inflow_caps: [],
          total_unmet: 6,
          transport_cost: 0,
          substitution_cost: 0,
          objective: 6000,
          lambda_s_used: 1000,
          cost_scale: 1,
          weight_scale: 2,
          hospital_attributions: [],
        }),
      });
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/overview");

    // 1. Navigate to Game Explorer
    await page
      .getByRole("navigation", { name: "Primary navigation" })
      .getByRole("link", { name: /Game Explorer/i })
      .click();
    await expect(page).toHaveURL(/\/game$/);
    await expect(page.getByRole("heading", { name: "Game Explorer" })).toBeVisible();

    // 2. Confirm 27 strategy profiles and 6 weak NE + PoA/PoS
    await expect(page.getByTestId("summary-profile-count")).toHaveText("27");
    await expect(page.getByTestId("summary-eq-count")).toHaveText("6");
    await expect(page.getByTestId("summary-poa-value")).toHaveText("1.7997");
    await expect(page.locator("[data-testid^='profile-row-']")).toHaveCount(27);

    // 5. Filter pure NE only -> 6 rows, then back to all
    await page.getByTestId("profile-filter-nash").click();
    await expect(page.locator("[data-testid^='profile-row-']")).toHaveCount(6);
    await page.getByTestId("profile-filter-all").click();

    // 6. Sort by social cost -> (1, 0, 1) appears first with backend deviation badges (Δ→0)
    await page.getByTestId("sort-social-cost-btn").click();
    const firstRow = page.locator("[data-testid^='profile-row-']").first();
    await expect(firstRow).toHaveAttribute("data-testid", "profile-row-1|0|1");
    await expect(firstRow).toContainText("Δ→0");

    // 7. Change payoff-slice fixed commitment & axes; check backend arrow on (1, 0, 0)
    await expect(page.getByTestId("slice-cell-1|0|0").getByLabel("H1 improves upward")).toBeVisible();
    await page.getByTestId("slice-row-hospital-select").selectOption("1");
    await expect(page.getByTestId("slice-fixed-summary")).toContainText("Fixed: H3");
    await page
      .getByRole("radiogroup", { name: "Fixed commitment for H3" })
      .getByRole("radio", { name: "0.5", exact: true })
      .click();
    await expect(page.getByTestId("slice-fixed-summary")).toHaveText("Fixed: H3 = 0.5");

    // 8. Select profile (0, 0.5, 0.5) in slice & inspect
    await page.getByTestId("slice-cell-0|0.5|0.5").click();
    await expect(page.getByTestId("selected-profile-inspector")).toContainText("(0, 0.5, 0.5)");

    // Dark theme check
    await page.getByRole("button", { name: "Switch to dark theme" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

    // Mobile responsive check on Game Explorer before handing off to Lab
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByTestId("mobile-profile-cards")).toBeVisible();
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(mobileOverflow).toBe(false);

    // 9-10. Open in Scenario Lab and verify exact (0, 0.5, 0.5) tuple transferred
    await page.getByTestId("open-in-scenario-lab-btn").click();
    await expect(page).toHaveURL(/\/lab$/);
    await expect(page.getByTestId("game-handoff-banner")).toContainText("M1");
    await expect(
      page.getByTestId("strategy-row-H1").getByRole("radio", { name: "0", exact: true }),
    ).toHaveAttribute("aria-checked", "true");
    await expect(
      page.getByTestId("strategy-row-H2").getByRole("radio", { name: "0.5", exact: true }),
    ).toHaveAttribute("aria-checked", "true");
    await expect(
      page.getByTestId("strategy-row-H3").getByRole("radio", { name: "0.5", exact: true }),
    ).toHaveAttribute("aria-checked", "true");

    expect(consoleErrors).toEqual([]);
  });
});
