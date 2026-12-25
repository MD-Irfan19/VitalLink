import { expect, test } from "@playwright/test";

function buildMinimalPresetPayload() {
  return {
    core_version: "0.1.0",
    presets: [
      {
        id: "baseline_sample",
        name: "Baseline 3-Hospital Sample",
        description: "Baseline three-hospital synthetic blood sharing configuration.",
        request: {
          hospitals: [
            {
              id: "H1",
              name: "Hospital 1",
              inventory: { "O-": 10, "O+": 30, "A-": 6, "A+": 20, "B-": 4, "B+": 10, "AB-": 2, "AB+": 6 },
              reserve: { "O-": 4, "O+": 8, "A-": 2, "A+": 6, "B-": 1, "B+": 3, "AB-": 1, "AB+": 2 },
              replenishment: {},
            },
            {
              id: "H2",
              name: "Hospital 2",
              inventory: { "O-": 3, "O+": 12, "A-": 2, "A+": 10, "B-": 1, "B+": 6, "AB-": 1, "AB+": 3 },
              reserve: { "O-": 1, "O+": 3, "A-": 1, "A+": 2, "B-": 1, "B+": 2, "AB-": 0, "AB+": 1 },
              replenishment: {},
            },
            {
              id: "H3",
              name: "Hospital 3",
              inventory: { "O-": 6, "O+": 18, "A-": 4, "A+": 12, "B-": 2, "B+": 8, "AB-": 1, "AB+": 4 },
              reserve: { "O-": 2, "O+": 5, "A-": 1, "A+": 4, "B-": 1, "B+": 3, "AB-": 0, "AB+": 1 },
              replenishment: {},
            },
          ],
          weights: {
            lambda_s: 1000,
            lambda_t: 1,
            lambda_p: 10,
            eta_bar: 20,
            theta: 0.5,
            kappa: 1,
          },
          transport_costs: {
            H1: { H1: 0, H2: 10, H3: 14 },
            H2: { H1: 10, H2: 0, H3: 12 },
            H3: { H1: 14, H2: 12, H3: 0 },
          },
          scenario: {
            id: "normal",
            name: "Baseline Normal Demand",
            probability: 1,
            demand: {
              H1: { "O-": 6, "O+": 18, "A-": 4, "A+": 14, "B-": 2, "B+": 6, "AB-": 1, "AB+": 4 },
              H2: { "O-": 2, "O+": 15, "A-": 1, "A+": 7, "B-": 1, "B+": 4, "AB-": 0, "AB+": 2 },
              H3: { "O-": 4, "O+": 10, "A-": 3, "A+": 8, "B-": 2, "B+": 6, "AB-": 1, "AB+": 3 },
            },
          },
          mechanism: "M1",
          profile: { H1: 1, H2: 0, H3: 0 },
        },
      },
    ],
  };
}

function buildMinimalClearResponse(profile: Record<string, number>, mechanism = "M1") {
  const shareAll = (profile.H1 ?? 0) > 0;
  return {
    core_version: "0.1.0",
    mechanism,
    scenario_id: "normal",
    profile,
    local_first: [],
    local_subs: [],
    transfers: shareAll
      ? [
          {
            source: "H1",
            target: "H2",
            donor_group: "O+",
            recipient_group: "O+",
            units: 3,
            transport_cost: 30,
            substitution_cost: 0,
          },
        ]
      : [],
    unmet: shareAll
      ? []
      : [{ hospital: "H2", group: "O+", units: 3 }],
    leftover: [],
    export_caps: [],
    inflow_caps: [],
    total_unmet: shareAll ? 0 : 3,
    transport_cost: shareAll ? 30 : 0,
    substitution_cost: 0,
    objective: shareAll ? 30 : 3000,
    lambda_s_used: 1000,
    cost_scale: 1,
    weight_scale: 2,
    hospital_attributions: [
      {
        hospital: "H1",
        unmet_units: 0,
        shortage_cost: 0,
        transport_cost: shareAll ? 15 : 0,
        substitution_cost: 0,
        future_exposure: 0,
        total_cost: shareAll ? 15 : 0,
        utility: shareAll ? -15 : 0,
      },
      {
        hospital: "H2",
        unmet_units: shareAll ? 0 : 3,
        shortage_cost: shareAll ? 0 : 3000,
        transport_cost: shareAll ? 15 : 0,
        substitution_cost: 0,
        future_exposure: 0,
        total_cost: shareAll ? 15 : 3000,
        utility: shareAll ? -15 : -3000,
      },
      {
        hospital: "H3",
        unmet_units: 0,
        shortage_cost: 0,
        transport_cost: 0,
        substitution_cost: 0,
        future_exposure: 0,
        total_cost: 0,
        utility: 0,
      },
    ],
  };
}

test.describe("Phase 8F Story, Methodology & Offline Polish Smoke Suite", () => {
  test("Journey 1: Landing hero story navigates to Scenario Lab and toggles strategy both online and offline", async ({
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
    await page.route("**/api/presets", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(buildMinimalPresetPayload()),
      });
    });
    await page.route("**/api/clear", async (route) => {
      const req = route.request().postDataJSON() as {
        profile: Record<string, number>;
        mechanism: string;
      };
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(buildMinimalClearResponse(req.profile, req.mechanism)),
      });
    });

    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto("/");

    await expect(
      page.getByRole("heading", {
        level: 1,
        name: /When hospitals hold back,\s*shortages can grow\./i,
      }),
    ).toBeVisible();
    await page.getByRole("banner").getByRole("link", { name: /Get Started/i }).click();
    await expect(page).toHaveURL(/\/overview$/);

    await expect(
      page.getByRole("heading", {
        name: "When hospitals share blood inventory, cooperation becomes an optimization problem.",
      }),
    ).toBeVisible();
    await expect(page.getByTestId("rbc-hero-animation")).toContainText("Hospital A");
    await expect(page.getByTestId("rbc-hero-animation")).toContainText("Hospital B");
    await expect(page.getByTestId("rbc-hero-animation")).toContainText("Hospital C");
    await expect(page.getByText(/Synthetic Data Only/i).first()).toBeVisible();

    await page.getByRole("link", { name: /Open the Scenario Lab/i }).click();
    await expect(page).toHaveURL(/\/lab$/);
    await expect(page.getByTestId("strategy-row-H1")).toBeVisible();

    await page
      .getByTestId("strategy-row-H1")
      .getByRole("radio", { name: "0", exact: true })
      .click();
    await expect(
      page.getByTestId("strategy-row-H1").getByRole("radio", { name: "0", exact: true }),
    ).toHaveAttribute("aria-checked", "true");
    await expect(page.getByTestId("kpi-total-unmet")).toHaveText("3u");

    expect(consoleErrors).toEqual([]);

    // Offline Scenario Lab check: blocking /api/presets produces waking/error state, never fake presets
    await page.unroute("**/api/presets");
    await page.route("**/api/presets", async (route) => {
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ error: "offline", detail: "Backend stopped" }),
      });
    });
    await page.goto("/lab");
    await expect(page.getByText(/Unable to load Scenario Lab presets/i)).toBeVisible({
      timeout: 12_000,
    });
  });

  test("Journey 2: Logic Explorer matrix click-through, keyboard navigation, and offline canonical reference", async ({
    page,
  }) => {
    await page.route("**/health", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ status: "ok", core_version: "0.1.0" }),
      });
    });

    // Simulate API completely offline on /api/compat
    await page.route("**/api/compat", async (route) => {
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ error: "offline", detail: "Compatibility API offline" }),
      });
    });

    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto("/logic");

    const loadRefBtn = page.getByTestId("load-compat-reference-btn");
    await expect(loadRefBtn).toBeVisible({ timeout: 12_000 });
    await loadRefBtn.click();

    await expect(page.getByTestId("compat-reference-banner")).toBeVisible();
    const matrix = page.getByTestId("compatibility-matrix");
    await expect(matrix).toBeVisible();
    await expect(matrix.locator("[data-compatible='true']")).toHaveCount(27);

    // Keyboard navigation and derivation update
    const targetCell = page.getByTestId("compat-cell-A+-O-");
    await targetCell.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("derivation-panel")).toContainText("A+ → O−");
    await expect(page.getByTestId("derivation-panel")).toContainText("Incompatible");

    await expect(page.getByTestId("hasse-lattice-card")).toBeVisible();
  });

  test("Journey 3: Results page loads real shipped static archive when FastAPI is offline", async ({
    page,
  }) => {
    await page.route("**/health", async (route) => {
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ error: "offline", detail: "Backend stopped" }),
      });
    });
    await page.route("**/api/experiments*", async (route) => {
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ error: "offline", detail: "Experiments API stopped" }),
      });
    });

    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto("/results");

    const staticBtn = page.getByTestId("fallback-static-archive-btn");
    await expect(staticBtn).toBeVisible({ timeout: 12_000 });
    await staticBtn.click();

    await expect(page.getByText("Source: Static /data archive")).toBeVisible();
    await expect(page.getByTestId("simulated-results-badge")).toContainText("Simulated results");
    await expect(page.getByTestId("scenario-count-badge")).toContainText("Based on 3 scenarios");
    await expect(page.getByTestId("mech-row-M0")).toContainText("15,465");

    await page.getByRole("tab", { name: /PoA & PoS Efficiency/i }).click();
    await expect(page.getByTestId("poa-row-M1")).toContainText("1.7997");
  });

  test("Methodology smoke test: clinical boundary visible without scrolling, KaTeX rendered, diagrams accessible, zero overflow across 390/768/1440", async ({
    page,
  }) => {
    await page.route("**/health", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ status: "ok", core_version: "0.1.0" }),
      });
    });

    for (const vp of [
      { width: 1440, height: 900 },
      { width: 768, height: 1024 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto("/methodology");
      await expect(page).toHaveTitle("Methodology · VitalLink");

      const boundary = page.getByTestId("methodology-clinical-boundary");
      await expect(boundary).toBeVisible();
      const box = await boundary.boundingBox();
      expect(box).not.toBeNull();
      // Must be visible in initial viewport without scrolling on both desktop and 390x844 mobile
      expect(box!.y + box!.height).toBeLessThanOrEqual(vp.height);

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow).toBe(false);
    }

    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto("/methodology");
    await expect(page.getByText(/1\. Problem Formulation/i)).toBeVisible();
    await expect(page.getByText(/8\. Explicit Limitations & Scope Boundaries/i)).toBeVisible();

    const firstEq = page.getByTestId("methodology-display-equation").first();
    await expect(firstEq).toHaveAttribute("data-katex-state", "rendered");

    await expect(
      page.getByTestId("diagram-system-pipeline").locator("svg[role='img']"),
    ).toHaveAttribute("aria-label", /VitalLink pipeline/i);
    await expect(
      page.getByTestId("diagram-local-first-mcf").locator("svg[role='img']"),
    ).toHaveAttribute("aria-label", /Two-stage flow network/i);
  });
});
