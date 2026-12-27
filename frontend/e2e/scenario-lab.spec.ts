import { expect, test } from "@playwright/test";

const BLOOD_GROUPS = ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"] as const;

function buildGroupDict(overrides: Readonly<Record<string, number>> = {}): Record<string, number> {
  const out: Record<string, number> = {};
  for (const g of BLOOD_GROUPS) {
    out[g] = overrides[g] ?? 0;
  }
  return out;
}

function buildPresetsResponse() {
  const workedRequest = {
    hospitals: [
      {
        id: "A",
        name: "Hospital A",
        inventory: buildGroupDict({ "O+": 30 }),
        reserve: buildGroupDict({ "O+": 8 }),
        replenishment: {},
      },
      {
        id: "B",
        name: "Hospital B",
        inventory: buildGroupDict({ "O+": 5 }),
        reserve: buildGroupDict({ "O+": 0 }),
        replenishment: {},
      },
      {
        id: "C",
        name: "Hospital C",
        inventory: buildGroupDict({ "O+": 15 }),
        reserve: buildGroupDict({ "O+": 5 }),
        replenishment: {},
      },
    ],
    weights: {
      lambda_s: 100,
      lambda_t: 2,
      lambda_p: 5,
      eta_bar: 1,
      kappa: 1,
      theta: 0.5,
    },
    transport_costs: {
      A: { A: 0, B: 2, C: 4 },
      B: { A: 2, B: 0, C: 3 },
      C: { A: 4, B: 3, C: 0 },
    },
    scenario: {
      id: "worked_example",
      name: "Three-Hospital Worked Example (O+)",
      probability: 1,
      demand: {
        A: buildGroupDict({ "O+": 10 }),
        B: buildGroupDict({ "O+": 20 }),
        C: buildGroupDict({ "O+": 12 }),
      },
    },
    mechanism: "M1" as const,
    profile: { A: 0.5, B: 0, C: 0 },
  };

  return {
    core_version: "0.1.0",
    presets: [
      {
        id: "worked_example",
        name: "Three-Hospital Worked Example (O+)",
        description: "Golden §11 single-group O+ test case (A=30/10/8, B=5/20/0, C=15/12/5).",
        request: workedRequest,
      },
      {
        id: "baseline_surge_h2",
        name: "Baseline Network — Northside Surge",
        description: "Acute O+ and O- surge at Hospital B.",
        request: {
          ...workedRequest,
          scenario: {
            ...workedRequest.scenario,
            id: "surge_h2",
            name: "Surge H2",
            demand: {
              A: buildGroupDict({ "O+": 10 }),
              B: buildGroupDict({ "O+": 28 }),
              C: buildGroupDict({ "O+": 12 }),
            },
          },
          profile: { A: 1, B: 0, C: 0 },
        },
      },
    ],
  };
}

function solveWorkedRequest(req: Record<string, unknown>) {
  const mechanism = String(req.mechanism ?? "M1");
  const profile = (req.profile ?? {}) as Record<string, number>;
  const hospitals = (req.hospitals ?? []) as Array<{
    id: string;
    inventory?: Record<string, number>;
    reserve?: Record<string, number>;
  }>;
  const scenario = (req.scenario ?? {}) as {
    id: string;
    demand?: Record<string, Record<string, number>>;
  };
  const weights = (req.weights ?? {}) as { lambda_t?: number };

  const aStock = hospitals.find((h) => h.id === "A")?.inventory?.["O+"] ?? 30;
  const aReserve = hospitals.find((h) => h.id === "A")?.reserve?.["O+"] ?? 8;
  const bStock = hospitals.find((h) => h.id === "B")?.inventory?.["O+"] ?? 5;
  const cStock = hospitals.find((h) => h.id === "C")?.inventory?.["O+"] ?? 15;

  const aDemand = scenario.demand?.A?.["O+"] ?? 10;
  const bDemand = scenario.demand?.B?.["O+"] ?? 20;
  const cDemand = scenario.demand?.C?.["O+"] ?? 12;

  const aLocal = Math.min(aStock, aDemand);
  const bLocal = Math.min(bStock, bDemand);
  const cLocal = Math.min(cStock, cDemand);
  const aSurplus = Math.max(0, aStock - aLocal - aReserve);
  const bShortage = Math.max(0, bDemand - bLocal);

  const exportA = mechanism === "M0" ? 0 : Math.floor((profile.A ?? 0) * aSurplus);
  const inflowB =
    mechanism === "M0"
      ? 0
      : mechanism === "M2"
        ? Math.floor((profile.B ?? 0) * bShortage)
        : bShortage;

  const xferAB = Math.min(exportA, bShortage, inflowB);
  const unmetB = bShortage - xferAB;
  const lambdaT = weights.lambda_t ?? 2;

  return {
    core_version: "0.1.0",
    mechanism,
    scenario_id: scenario.id,
    profile,
    local_first: [
      { hospital: "A", blood_group: "O+", units: aLocal },
      { hospital: "B", blood_group: "O+", units: bLocal },
      { hospital: "C", blood_group: "O+", units: cLocal },
    ],
    local_subs: [],
    transfers:
      xferAB > 0
        ? [
            {
              from_hospital: "A",
              to_hospital: "B",
              donor_group: "O+",
              recipient_group: "O+",
              units: xferAB,
            },
          ]
        : [],
    unmet: unmetB > 0 ? [{ hospital: "B", blood_group: "O+", units: unmetB }] : [],
    leftover: [
      { hospital: "A", blood_group: "O+", units: Math.max(0, aStock - aLocal - xferAB) },
      { hospital: "C", blood_group: "O+", units: Math.max(0, cStock - cLocal) },
    ],
    export_caps: exportA > 0 ? [{ hospital: "A", blood_group: "O+", units: exportA }] : [],
    inflow_caps:
      (mechanism === "M2" || mechanism === "M0") && inflowB > 0
        ? [{ hospital: "B", blood_group: "O+", units: inflowB }]
        : [],
    total_unmet: unmetB,
    transport_cost: xferAB * 2 * lambdaT,
    substitution_cost: 0,
    objective: unmetB * 100 + xferAB * 2 * lambdaT,
    lambda_s_used: 100,
    cost_scale: 1,
    weight_scale: 2,
    hospital_attributions: [
      { hospital: "A", shortage_units: 0, transport_cost: 0, substitution_cost: 0 },
      { hospital: "B", shortage_units: unmetB, transport_cost: xferAB * 2 * lambdaT, substitution_cost: 0 },
      { hospital: "C", shortage_units: 0, transport_cost: 0, substitution_cost: 0 },
    ],
  };
}

test.describe("Phase 8C Scenario Lab & Network View User Journey", () => {
  test("executes complete interactive flow across M1, M2, M0, hospital edits, edge click, What Changed, dark mode, and mobile responsiveness", async ({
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
        body: JSON.stringify(buildPresetsResponse()),
      });
    });

    await page.route("**/api/clear", async (route) => {
      const payload = route.request().postDataJSON() as Record<string, unknown>;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(solveWorkedRequest(payload)),
      });
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/overview");

    // 1. Navigate to Scenario Lab via primary nav
    await page
      .getByRole("navigation", { name: "Primary navigation" })
      .getByRole("link", { name: /Scenario Lab/i })
      .click();

    await expect(page).toHaveURL(/\/lab$/);
    await expect(page.getByRole("heading", { name: "Scenario Lab & Network View" })).toBeVisible();

    // 2. Presets loaded + initial worked example under M1 (a_A = 0.5 -> 9 unmet, 6 transferred)
    await expect(page.getByTestId("kpi-total-unmet")).toHaveText("9u");
    await expect(page.getByTestId("kpi-transferred-units")).toHaveText("6u");
    await expect(page.getByTestId("network-node-A")).toBeVisible();
    await expect(page.getByTestId("transfer-edge-A-B")).toContainText("6u");

    // 4. Toggle A sharing 0.5 -> 1 -> unmet drops to 3u and What Changed updates
    const rowA = page.getByTestId("strategy-row-A");
    await rowA.getByRole("radio", { name: "1" }).click();
    await expect(page.getByTestId("kpi-total-unmet")).toHaveText("3u");
    await expect(page.getByTestId("kpi-transferred-units")).toHaveText("12u");
    await expect(page.getByTestId("delta-total-unmet")).toContainText("−6u");

    // 5. Switch M1 -> M2 (B=0 -> 15u unmet), then set B=0.5 (7u transferred, 8u unmet)
    const mechGroup = page.getByRole("radiogroup", { name: "Access mechanism" });
    await mechGroup.getByRole("radio", { name: "M2" }).click();
    await expect(page.getByTestId("kpi-total-unmet")).toHaveText("15u");
    await expect(page.getByTestId("network-empty-transfers-banner")).toBeVisible();

    const rowB = page.getByTestId("strategy-row-B");
    await rowB.getByRole("radio", { name: "0.5" }).click();
    await expect(page.getByTestId("kpi-transferred-units")).toHaveText("7u");
    await expect(page.getByTestId("kpi-total-unmet")).toHaveText("8u");

    // 6. Switch M2 -> M0 no sharing -> transfers clear to empty state
    await mechGroup.getByRole("radio", { name: "M0" }).click();
    await expect(page.getByTestId("transfer-list-empty")).toBeVisible();
    await expect(page.getByTestId("kpi-total-unmet")).toHaveText("15u");

    // Switch back to M1 (A=1 -> transfer edge 12u visible) and inspect clicked transfer edge
    await mechGroup.getByRole("radio", { name: "M1" }).click();
    await expect(page.getByTestId("transfer-edge-A-B")).toContainText("12u");
    await page.getByTestId("transfer-edge-A-B").click();
    await expect(page.getByRole("button", { name: /Clear edge filter/i })).toBeVisible();
    await page.getByRole("button", { name: /Clear edge filter/i }).click();

    // 7. Edit demand input directly -> verify custom badge + recalculated unmet
    await page.getByRole("tab", { name: "Demand" }).click();
    const demandBOPlus = page.getByTestId("demand-input-B-O+");
    await demandBOPlus.fill("23");
    await expect(page.getByTestId("kpi-total-unmet")).toHaveText("6u");

    // 8. Reset preset restores canonical worked example state (9u unmet)
    await page.getByTestId("reset-preset-btn").click();
    await expect(page.getByTestId("kpi-total-unmet")).toHaveText("9u");

    // 9. Dark theme check
    await page.getByRole("button", { name: "Switch to dark theme" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

    // 10. Mobile responsive check at 390x844
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByTestId("transfer-list-table")).toBeVisible();
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(mobileOverflow).toBe(false);

    expect(consoleErrors).toEqual([]);
  });
});
