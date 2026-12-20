import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createVitalLinkQueryClient } from "@/api/queries";
import type { ExperimentDetailResponse, ExperimentListResponse } from "@/api/types";
import { ThemeProvider } from "@/app/theme";
import { ResultsPage } from "@/features/results/ResultsPage";
import { formatPercent, toSummaryFromDetail } from "@/features/results/utils/resultsPresentation";
import {
  BASELINE_PUBLISHED_DETAIL,
  MC_CI_2D_DETAIL,
} from "./fixtures/publishedBundleFixtures";

function cloneBaselineDetail(): ExperimentDetailResponse {
  return JSON.parse(JSON.stringify(BASELINE_PUBLISHED_DETAIL)) as ExperimentDetailResponse;
}

function cloneMcCiDetail(): ExperimentDetailResponse {
  return JSON.parse(JSON.stringify(MC_CI_2D_DETAIL)) as ExperimentDetailResponse;
}

function buildValidRepeatedGameDetail(): ExperimentDetailResponse {
  const detail = cloneMcCiDetail();
  detail.published.run_id = "valid_pd_threshold_sample";
  detail.manifest.run_id = "valid_pd_threshold_sample";
  detail.manifest.config = {
    ...detail.manifest.config,
    experiment: {
      ...(detail.manifest.config.experiment as Record<string, unknown>),
      discount_factor: 0.5,
    },
  };
  detail.published.repeated_game = [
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
  return detail;
}

function createDetailFetchRouter(
  details: readonly ExperimentDetailResponse[],
  staticArchiveDetail: ExperimentDetailResponse = cloneBaselineDetail(),
) {
  const byRunId = new Map<string, ExperimentDetailResponse>(
    details.map((d) => [d.published.run_id, d]),
  );
  const listPayload: ExperimentListResponse = {
    core_version: "0.1.0",
    runs: details.map(toSummaryFromDetail),
  };

  return vi.fn<typeof fetch>().mockImplementation(async (input) => {
    const url = typeof input === "string" ? input : input.toString();
    if (url.includes("/data/baseline_published.json")) {
      return new Response(JSON.stringify(staticArchiveDetail), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (url.endsWith("/api/experiments")) {
      return new Response(JSON.stringify(listPayload), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    const match = url.match(/\/api\/experiments\/([^/?#]+)/);
    if (match && match[1]) {
      const hit = byRunId.get(decodeURIComponent(match[1]));
      if (hit) {
        return new Response(JSON.stringify(hit), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ error: "not_found", detail: "Missing run" }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    }
    return new Response("Not found", { status: 404 });
  });
}

function renderResultsPage(fetchImpl: typeof fetch) {
  vi.stubGlobal("fetch", fetchImpl);
  const qc = createVitalLinkQueryClient({ retryDelay: () => 5 });
  return render(
    <ThemeProvider initialTheme="light">
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={["/results"]}>
          <Routes>
            <Route path="/results" element={<ResultsPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </ThemeProvider>,
  );
}

describe("Phase 8E Results & Repeated Game Explorer", () => {
  const origClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientWidth");
  const origClientHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientHeight");

  beforeEach(() => {
    Object.defineProperty(HTMLElement.prototype, "clientWidth", {
      configurable: true,
      get: () => 640,
    });
    Object.defineProperty(HTMLElement.prototype, "clientHeight", {
      configurable: true,
      get: () => 300,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    if (origClientWidth) {
      Object.defineProperty(HTMLElement.prototype, "clientWidth", origClientWidth);
    }
    if (origClientHeight) {
      Object.defineProperty(HTMLElement.prototype, "clientHeight", origClientHeight);
    }
  });

  it("switches runs, displays Simulated results & Based on N scenarios, renders MC asymmetric ErrorBars vs N=0 omitted CIs, and switches metrics", async () => {
    const mc = cloneMcCiDetail();
    const base = cloneBaselineDetail();
    const fetchSpy = createDetailFetchRouter([mc, base]);

    const { container } = renderResultsPage(fetchSpy);

    expect(await screen.findByTestId("experiment-overview-card")).toBeVisible();
    expect(screen.getByTestId("simulated-results-badge")).toHaveTextContent("Simulated results");
    expect(screen.getByTestId("scenario-count-badge")).toHaveTextContent("Based on 2 scenarios");
    expect(screen.getByTestId("overview-scenario-count")).toHaveTextContent("2");
    expect(screen.getByTestId("overview-mc-draws")).toHaveTextContent("3");

    // Verify MC CIs in table & native Recharts ErrorBar elements
    const m0Row = screen.getByTestId("mech-row-M0");
    expect(m0Row).toHaveTextContent("5,320");
    expect(m0Row).toHaveTextContent("[3,620.44, 7,019.56]");
    expect(m0Row).toHaveTextContent("estimated");
    expect(screen.getByTestId("mechanism-comparison-chart")).toHaveTextContent(
      "Error bars show published 95% confidence intervals",
    );
    await waitFor(() => {
      expect(container.querySelectorAll(".recharts-errorBar").length).toBeGreaterThan(0);
    });

    // Change displayed metric to demand_fulfillment_rate
    fireEvent.change(screen.getByTestId("mechanism-metric-select"), {
      target: { value: "demand_fulfillment_rate" },
    });
    expect(screen.getByTestId("mechanism-comparison-table")).toHaveTextContent("Mean (%)");

    // Switch to N=0 deterministic baseline run -> 3 scenarios, CIs omitted & Unavailable
    fireEvent.change(screen.getByTestId("experiment-run-select"), {
      target: { value: base.published.run_id },
    });

    await waitFor(() => {
      expect(screen.getByTestId("scenario-count-badge")).toHaveTextContent("Based on 3 scenarios");
    });
    expect(screen.getByTestId("mechanism-comparison-chart")).toHaveTextContent(
      "Confidence interval error bars omitted: sample count n < 2",
    );
    expect(screen.getByTestId("mech-row-M1")).toHaveTextContent("Unavailable");
    expect(container.querySelectorAll(".recharts-errorBar")).toHaveLength(0);
  });

  it("supports empty API list fallback and API error fallback to shipped /data static archive", async () => {
    const base = cloneBaselineDetail();
    const emptyFetch = createDetailFetchRouter([], base);

    renderResultsPage(emptyFetch);
    expect(await screen.findByText(/No published experiment runs found/i)).toBeVisible();
    fireEvent.click(screen.getByTestId("empty-load-static-archive-btn"));

    expect(await screen.findByTestId("experiment-overview-card")).toBeVisible();
    expect(screen.getByTestId("scenario-count-badge")).toHaveTextContent("Based on 3 scenarios");

    vi.unstubAllGlobals();

    const errorFetch = vi.fn<typeof fetch>().mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("/data/baseline_published.json")) {
        return new Response(JSON.stringify(base), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ error: "unavailable", detail: "Backend offline" }), {
        status: 503,
        headers: { "Content-Type": "application/json" },
      });
    });

    renderResultsPage(errorFetch);
    const fallbackBtn = await screen.findByTestId("fallback-static-archive-btn", {}, { timeout: 5000 });
    fireEvent.click(fallbackBtn);
    await waitFor(() => {
      expect(screen.getAllByTestId("experiment-overview-card").length).toBeGreaterThan(0);
    });
  });

  it("renders PoA/PoS ratios with CIs, non-strategic notes, and Unavailable for null ratios without inventing 0 or 1", async () => {
    const mc = cloneMcCiDetail();
    const nullPoaRun = cloneBaselineDetail();
    nullPoaRun.published.run_id = "null_poa_sample";
    nullPoaRun.manifest.run_id = "null_poa_sample";
    nullPoaRun.published.poa_pos = (nullPoaRun.published.poa_pos ?? []).map((row) => ({
      ...row,
      poa: null,
      pos: null,
      poa_ci_low: null,
      poa_ci_high: null,
      pos_ci_low: null,
      pos_ci_high: null,
      metric_kind: "unavailable",
    }));

    const fetchSpy = createDetailFetchRouter([mc, nullPoaRun]);
    renderResultsPage(fetchSpy);

    expect(await screen.findByTestId("experiment-overview-card")).toBeVisible();
    fireEvent.click(screen.getByRole("tab", { name: /PoA & PoS Efficiency/i }));

    expect(screen.getByTestId("poa-row-M1")).toHaveTextContent("3.2809");
    expect(screen.getByTestId("poa-row-M1")).toHaveTextContent("[1.4084, 5.1535]");
    expect(screen.getByTestId("poa-pos-card")).toHaveTextContent(
      "Not applicable to PoA/PoS: M0, M3-pool, M3-opt",
    );

    // Switch to null-ratio bundle -> chart shows unavailable card and table shows Unavailable
    fireEvent.change(screen.getByTestId("experiment-run-select"), {
      target: { value: "null_poa_sample" },
    });
    expect(await screen.findByTestId("poa-chart-unavailable")).toBeVisible();
    expect(screen.getByTestId("poa-row-M1")).toHaveTextContent("Unavailable");
  });

  it("renders 2D and 1D E7 sensitivity heatmaps and marks omitted cells as hatched N/A rather than 0", async () => {
    const partialGrid = cloneMcCiDetail();
    // Omit the (0.5, 1) cell from theta x transport_scale for social_cost across mechanisms
    partialGrid.published.sweeps = (partialGrid.published.sweeps ?? []).filter(
      (r) =>
        !(
          r.parameter === "theta" &&
          r.param2 === "transport_scale" &&
          r.value === 0.5 &&
          r.value2 === 1
        ),
    );

    const fetchSpy = createDetailFetchRouter([partialGrid]);
    renderResultsPage(fetchSpy);

    expect(await screen.findByTestId("experiment-overview-card")).toBeVisible();
    fireEvent.click(screen.getByRole("tab", { name: /Sensitivity Heatmaps/i }));

    expect(screen.getByTestId("sensitivity-heatmap-svg")).toBeVisible();
    expect(screen.getByTestId("heatmap-cell-0-0.5")).toHaveTextContent("5,320");

    // Verify missing cell renders hatched N/A, never 0, and hover/focus updates readout
    const missingCell = screen.getByTestId("heatmap-cell-0.5-1");
    expect(missingCell).toHaveTextContent("N/A");
    expect(missingCell).not.toHaveTextContent("0");
    expect(screen.getByTestId("sensitivity-heatmap-container")).toHaveTextContent(
      "Hatched N/A (1 absent)",
    );

    fireEvent.focus(missingCell);
    expect(screen.getByTestId("heatmap-cell-readout")).toHaveTextContent("Missing / Not evaluated");

    // Switch layout to 1D OAT x Mechanism
    fireEvent.click(screen.getByRole("radio", { name: "1D OAT × Mech" }));
    expect(screen.getByTestId("sweep-parameter-select")).toBeVisible();
    expect(screen.getByTestId("sensitivity-heatmap-svg")).toHaveTextContent("Access Mechanism");
  });

  it("handles baseline invalid threshold, empty E6 equilibrium state, valid delta* = 0.65 slider, teaching 0.4 example, and Grim Trigger SVG", async () => {
    const base = cloneBaselineDetail();
    const emptyE6 = cloneBaselineDetail();
    emptyE6.published.run_id = "empty_e6_sample";
    emptyE6.manifest.run_id = "empty_e6_sample";
    emptyE6.published.repeated_game = [];
    const validPd = buildValidRepeatedGameDetail();

    const fetchSpy = createDetailFetchRouter([base, emptyE6, validPd]);
    renderResultsPage(fetchSpy);

    expect(await screen.findByTestId("experiment-overview-card")).toBeVisible();
    fireEvent.click(screen.getByRole("tab", { name: /Repeated Game & Grim Trigger/i }));

    // 1. Baseline invalid threshold -> warning badge + disabled slider
    expect(screen.getByTestId("published-validity-badge")).toHaveTextContent(
      "No valid punishment threshold",
    );
    expect(screen.getByTestId("published-delta-slider")).toBeDisabled();
    expect(screen.getByTestId("published-sustainability-badge")).toHaveTextContent(
      "Slider Inapplicable",
    );

    // 2. Teaching Prisoner's Dilemma example is always present and clearly separated from published runs
    const teachingCard = screen.getByTestId("teaching-example-card");
    expect(teachingCard).toHaveTextContent(
      "Illustrative pedagogical example only — separate from VitalLink published hospital experiments.",
    );
    expect(screen.getByTestId("teaching-threshold-value")).toHaveTextContent("0.4");
    expect(screen.getByTestId("teaching-sustainability-badge")).toHaveTextContent(
      "Not sustainable (δ < 0.4)",
    );

    // Move teaching slider across 0.4 boundary (inclusive delta >= 0.4)
    const teachingSlider = screen.getByTestId("teaching-delta-slider");
    fireEvent.change(teachingSlider, { target: { value: "0.4" } });
    expect(screen.getByTestId("teaching-sustainability-badge")).toHaveTextContent(
      "Sustainable (δ ≥ 0.4)",
    );
    fireEvent.change(teachingSlider, { target: { value: "0.7" } });
    expect(screen.getByTestId("teaching-sustainability-badge")).toHaveTextContent(
      "Sustainable (δ ≥ 0.4)",
    );

    // 3. Grim Trigger diagram SVG present
    expect(screen.getByTestId("grim-trigger-svg")).toBeVisible();
    expect(screen.getByTestId("grim-trigger-svg")).toHaveTextContent("Cooperate");
    expect(screen.getByTestId("grim-trigger-svg")).toHaveTextContent("Punish Forever");

    // 4. Switch to empty E6 bundle -> No applicable pure punishment equilibrium
    fireEvent.change(screen.getByTestId("experiment-run-select"), {
      target: { value: "empty_e6_sample" },
    });
    expect(await screen.findByTestId("published-repeated-empty")).toHaveTextContent(
      "zero stage-game pure Nash punishment equilibria existed",
    );

    // 5. Switch to valid PD bundle (delta* = 0.65) and check distinct u_sucker vs u_security vs u_P & slider
    fireEvent.change(screen.getByTestId("experiment-run-select"), {
      target: { value: "valid_pd_threshold_sample" },
    });
    expect(await screen.findByTestId("published-delta-slider")).toBeEnabled();
    expect(screen.getByTestId("published-threshold-readout")).toHaveTextContent("0.65");
    expect(screen.getByTestId("published-sustainability-badge")).toHaveTextContent(
      "Cooperation Not Sustainable",
    );

    const h1Row = screen.getByTestId("repeated-row-H1");
    expect(within(h1Row).getByText("6")).toBeVisible(); // u_P
    expect(within(h1Row).getByText("3")).toBeVisible(); // u_sucker
    expect(within(h1Row).getByText("2.5")).toBeVisible(); // u_security

    const publishedSlider = screen.getByTestId("published-delta-slider");
    fireEvent.change(publishedSlider, { target: { value: "0.65" } });
    expect(screen.getByTestId("published-sustainability-badge")).toHaveTextContent(
      "Cooperation Sustainable (δ ≥ δ*)",
    );
    fireEvent.change(publishedSlider, { target: { value: "0.8" } });
    expect(screen.getByTestId("published-sustainability-badge")).toHaveTextContent(
      "Cooperation Sustainable (δ ≥ δ*)",
    );
  });

  it("displays compatibility warning and suppresses metrics for incompatible major version 2.0.0 and malformed empty version while keeping metadata readable", async () => {
    const incompatible = cloneBaselineDetail();
    incompatible.published.run_id = "incompatible_v2_run";
    incompatible.manifest.run_id = "incompatible_v2_run";
    incompatible.published.schema_version = "2.0.0";
    incompatible.manifest.schema_version = "2.0.0";

    const malformed = cloneBaselineDetail();
    malformed.published.run_id = "malformed_version_run";
    malformed.manifest.run_id = "malformed_version_run";
    malformed.published.schema_version = "";

    const fetchSpy = createDetailFetchRouter([incompatible, malformed]);
    renderResultsPage(fetchSpy);

    expect(await screen.findByTestId("bundle-compatibility-warning")).toHaveTextContent(
      "Incompatible Published Bundle Version",
    );
    expect(screen.getByTestId("experiment-overview-card")).toHaveTextContent("incompatible_v2_run");
    expect(screen.getByTestId("incompatible-bundle-suppressed-card")).toBeVisible();
    expect(screen.queryByTestId("mechanism-comparison-card")).toBeNull();

    fireEvent.change(screen.getByTestId("experiment-run-select"), {
      target: { value: "malformed_version_run" },
    });
    expect(await screen.findByTestId("bundle-compatibility-warning")).toHaveTextContent(
      "Malformed or Missing Bundle Schema Version",
    );
    expect(screen.getByTestId("incompatible-bundle-suppressed-card")).toBeVisible();
  });

  it("describes per-scenario breakdown as point-estimate means without claiming CIs and renders null DFR as Unavailable rather than Unavailable%", async () => {
    expect(formatPercent(null, 2)).toBe("Unavailable");
    expect(formatPercent(undefined, 2)).toBe("Unavailable");
    expect(formatPercent(Number.NaN, 2)).toBe("Unavailable");
    expect(formatPercent(91.2915, 2)).toBe("91.29%");

    const nullDfrRun = cloneBaselineDetail();
    nullDfrRun.published.run_id = "null_dfr_breakdown_run";
    nullDfrRun.manifest.run_id = "null_dfr_breakdown_run";
    nullDfrRun.published.metrics = (nullDfrRun.published.metrics ?? []).map((row, idx) =>
      idx === 0 ? { ...row, dfr: null } : row,
    );

    const fetchSpy = createDetailFetchRouter([nullDfrRun]);
    renderResultsPage(fetchSpy);

    const card = await screen.findByTestId("scenario-metrics-breakdown-card");
    expect(card).toHaveTextContent("point-estimate means");
    expect(card).not.toHaveTextContent("95% CI");
    expect(card).not.toHaveTextContent("±");
    expect(card).not.toHaveTextContent("Unavailable%");
    expect(within(card).getByText("Unavailable")).toBeVisible();
  });
});
