import { expect, test } from "@playwright/test";

import {
  BASELINE_PUBLISHED_DETAIL,
  MC_CI_2D_DETAIL,
} from "../src/test/fixtures/publishedBundleFixtures.ts";

interface LooseDetail {
  core_version: string;
  manifest: {
    run_id: string;
    experiments: string[];
    mechanisms: string[];
    config_hash: string;
    master_seed: number;
    monte_carlo_draws: number;
    n_hospitals: number;
    n_scenarios: number;
    execution_mode: string;
    completed_at: string;
    runtime_seconds: number;
    schema_version: string;
    config: { experiment: Record<string, unknown> };
  };
  published: {
    run_id: string;
    schema_version: string;
    core_version: string;
    sweeps: Array<Record<string, unknown>>;
    repeated_game: Array<Record<string, unknown>>;
  };
}

function cloneDetail(obj: unknown): LooseDetail {
  return structuredClone(obj) as LooseDetail;
}

function toSummaryRecord(detail: LooseDetail) {
  const { manifest, published } = detail;
  return {
    run_id: manifest.run_id,
    schema_version: published.schema_version,
    experiments: [...manifest.experiments],
    mechanisms: [...manifest.mechanisms],
    config_hash: manifest.config_hash,
    master_seed: manifest.master_seed,
    monte_carlo_draws: manifest.monte_carlo_draws,
    n_hospitals: manifest.n_hospitals,
    n_scenarios: manifest.n_scenarios,
    execution_mode: manifest.execution_mode,
    completed_at: manifest.completed_at,
    runtime_seconds: manifest.runtime_seconds,
    core_version: published.core_version,
  };
}

function buildPartialSweepMcDetail() {
  const mc = cloneDetail(MC_CI_2D_DETAIL);
  // Leave out cell (0.5, 1) to verify hatched N/A rendering in real Chromium SVG
  mc.published.sweeps = mc.published.sweeps.filter(
    (r) =>
      !(
        r.parameter === "theta" &&
        r.param2 === "transport_scale" &&
        r.value === 0.5 &&
        r.value2 === 1
      ),
  );
  return mc;
}

function buildValidRepeatedDetail() {
  const valid = cloneDetail(MC_CI_2D_DETAIL);
  valid.published.run_id = "e2e_valid_pd_run";
  valid.manifest.run_id = "e2e_valid_pd_run";
  valid.manifest.config.experiment.discount_factor = 0.5;
  valid.published.repeated_game = [
    {
      mechanism: "M1",
      target_choice: "full_sharing",
      punishment_profile: "0,0,0",
      hospital: "H1",
      u_T: 12.0,
      u_C: 8.1,
      u_P: 6.0,
      u_sucker: 3.0,
      u_security: 2.5,
      delta_star: 0.65,
      delta_star_ci_low: 0.58,
      delta_star_ci_high: 0.72,
      system_threshold: 0.65,
      valid: true,
      pd_valid_rate: 1.0,
      threshold_defined_rate: 1.0,
      occurrence_rate: 1.0,
      n: 3,
      n_total: 3,
      ci_status: "estimated",
    },
    {
      mechanism: "M1",
      target_choice: "full_sharing",
      punishment_profile: "0,0,0",
      hospital: "H2",
      u_T: 11.0,
      u_C: 8.0,
      u_P: 5.0,
      u_sucker: 2.0,
      u_security: 1.5,
      delta_star: 0.5,
      delta_star_ci_low: 0.42,
      delta_star_ci_high: 0.58,
      system_threshold: 0.65,
      valid: true,
      pd_valid_rate: 1.0,
      threshold_defined_rate: 1.0,
      occurrence_rate: 1.0,
      n: 3,
      n_total: 3,
      ci_status: "estimated",
    },
    {
      mechanism: "M1",
      target_choice: "full_sharing",
      punishment_profile: "0,0,0",
      hospital: "H3",
      u_T: 10.5,
      u_C: 7.5,
      u_P: 4.5,
      u_sucker: 1.8,
      u_security: 1.2,
      delta_star: 0.5,
      delta_star_ci_low: 0.4,
      delta_star_ci_high: 0.6,
      system_threshold: 0.65,
      valid: true,
      pd_valid_rate: 1.0,
      threshold_defined_rate: 1.0,
      occurrence_rate: 1.0,
      n: 3,
      n_total: 3,
      ci_status: "estimated",
    },
  ];
  return valid;
}

function buildIncompatibleV2Detail() {
  const v2 = cloneDetail(BASELINE_PUBLISHED_DETAIL);
  v2.published.run_id = "e2e_incompatible_v2_run";
  v2.manifest.run_id = "e2e_incompatible_v2_run";
  v2.published.schema_version = "2.0.0";
  v2.manifest.schema_version = "2.0.0";
  return v2;
}

test.describe("Phase 8E Results & Repeated Game Explorer", () => {
  test("explores mechanism CIs, PoA/PoS, E7 sensitivity heatmap with hatched N/A, repeated-game sliders, incompatible bundle warning, dark theme, and mobile layout", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    const mcDetail = buildPartialSweepMcDetail();
    const validPdDetail = buildValidRepeatedDetail();
    const baselineDetail = cloneDetail(BASELINE_PUBLISHED_DETAIL);
    const incompatibleDetail = buildIncompatibleV2Detail();

    const detailMap = new Map<string, unknown>([
      [mcDetail.published.run_id, mcDetail],
      [validPdDetail.published.run_id, validPdDetail],
      [baselineDetail.published.run_id, baselineDetail],
      [incompatibleDetail.published.run_id, incompatibleDetail],
    ]);

    const listRuns = [
      toSummaryRecord(mcDetail),
      toSummaryRecord(validPdDetail),
      toSummaryRecord(baselineDetail),
      toSummaryRecord(incompatibleDetail),
    ];

    await page.route("**/health", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ status: "ok", core_version: "0.1.0" }),
      });
    });

    await page.route("**/api/experiments", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ core_version: "0.1.0", runs: listRuns }),
      });
    });

    await page.route("**/api/experiments/*", async (route) => {
      const url = new URL(route.request().url());
      const runId = decodeURIComponent(url.pathname.split("/").pop() ?? "");
      const hit = detailMap.get(runId);
      if (!hit) {
        await route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({ error: "not_found", detail: "Missing run" }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(hit),
      });
    });

    await page.setViewportSize({ width: 1280, height: 860 });
    await page.goto("/overview");

    // Journey 1: Navigate to /results & inspect mechanism comparison + CIs
    await page
      .getByRole("navigation", { name: "Primary navigation" })
      .getByRole("link", { name: /Results & Experiments/i })
      .click();
    await expect(page).toHaveURL(/\/results$/);
    await expect(page.getByRole("heading", { name: "Results & Experiments" })).toBeVisible();
    await expect(page.getByTestId("simulated-results-badge")).toContainText("Simulated results");
    await expect(page.getByTestId("scenario-count-badge")).toHaveText("Based on 2 scenarios");
    await expect(page.getByTestId("mech-row-M0")).toContainText("[3,620.44, 7,019.56]");

    await page.getByTestId("mechanism-metric-select").selectOption("demand_fulfillment_rate");
    await expect(page.getByTestId("mechanism-comparison-table")).toContainText("Mean (%)");

    // Inspect PoA/PoS tab
    await page.getByRole("tab", { name: /PoA & PoS Efficiency/i }).click();
    await expect(page.getByTestId("poa-row-M1")).toContainText("3.2809");
    await expect(page.getByTestId("poa-row-M1")).toContainText("[1.4084, 5.1535]");

    // Journey 2: Sensitivity heatmap & missing hatched N/A cell
    await page.getByRole("tab", { name: /Sensitivity Heatmaps/i }).click();
    await expect(page.getByTestId("sensitivity-heatmap-svg")).toBeVisible();
    await expect(page.getByTestId("heatmap-cell-0-0.5")).toContainText("5,320");
    await expect(page.getByTestId("heatmap-cell-0.5-1")).toContainText("N/A");
    await page.getByTestId("heatmap-cell-0.5-1").click();
    await expect(page.getByTestId("heatmap-cell-readout")).toContainText("Missing / Not evaluated");

    // Journey 3: Repeated Game sliders (teaching 0.4 + valid published 0.65)
    await page.getByRole("tab", { name: /Repeated Game & Grim Trigger/i }).click();
    await expect(page.getByTestId("published-validity-badge")).toContainText(
      "No valid punishment threshold",
    );
    await expect(page.getByTestId("published-delta-slider")).toBeDisabled();
    await expect(page.getByTestId("teaching-threshold-value")).toHaveText("0.4");
    await expect(page.getByTestId("teaching-sustainability-badge")).toHaveText(
      "Not sustainable (δ < 0.4)",
    );
    await page.getByTestId("teaching-delta-slider").fill("0.4");
    await expect(page.getByTestId("teaching-sustainability-badge")).toHaveText(
      "Sustainable (δ ≥ 0.4)",
    );

    // Switch to valid PD threshold run (delta* = 0.65)
    await page.getByTestId("experiment-run-select").selectOption("e2e_valid_pd_run");
    await expect(page.getByTestId("published-delta-slider")).toBeEnabled();
    await expect(page.getByTestId("published-threshold-readout")).toContainText("0.65");
    await expect(page.getByTestId("published-sustainability-badge")).toContainText(
      "Cooperation Not Sustainable",
    );
    await page.getByTestId("published-delta-slider").fill("0.65");
    await expect(page.getByTestId("published-sustainability-badge")).toContainText(
      "Cooperation Sustainable",
    );

    // Journey 4: Incompatible bundle schema_version 2.0.0 shows warning and suppresses metrics
    await page.getByTestId("experiment-run-select").selectOption("e2e_incompatible_v2_run");
    await expect(page.getByTestId("bundle-compatibility-warning")).toContainText(
      "Incompatible Published Bundle Version",
    );
    await expect(page.getByTestId("incompatible-bundle-suppressed-card")).toBeVisible();
    await expect(page.getByTestId("experiment-overview-card")).toContainText(
      "e2e_incompatible_v2_run",
    );

    // Switch back to MC run and Mechanisms tab for Dark Mode + Journey 5 Mobile responsiveness check
    await page.getByTestId("experiment-run-select").selectOption(mcDetail.published.run_id);
    await page.getByRole("tab", { name: /Mechanisms & Confidence Intervals/i }).click();
    await expect(page.getByTestId("mechanism-comparison-card")).toBeVisible();

    await page.getByRole("button", { name: "Switch to dark theme" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByTestId("experiment-overview-card")).toBeVisible();
    await expect(async () => {
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow).toBe(false);
    }).toPass();

    expect(consoleErrors).toEqual([]);
  });
});
