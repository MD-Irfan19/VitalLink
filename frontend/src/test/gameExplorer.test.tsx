import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createVitalLinkQueryClient } from "@/api/queries";
import type { GameSolveRequest, GameSolveResponse } from "@/api/types";
import { ThemeProvider } from "@/app/theme";
import { GameExplorerPage } from "@/features/game-explorer/GameExplorerPage";
import {
  buildEfficiencyDisplayModel,
  buildPayoffSliceGrid,
  enrichProfileRows,
} from "@/features/game-explorer/utils/gamePresentation";
import { useScenarioStore } from "@/features/scenario-lab/store/scenarioStore";
import {
  BASELINE_GAME_SOLVE_M1,
  BASELINE_GAME_SOLVE_M2,
} from "./fixtures/baselineGameSolveFixtures";

function buildPhase4BaselineResponse(mechanism: "M1" | "M2" = "M1"): GameSolveResponse {
  const source = mechanism === "M2" ? BASELINE_GAME_SOLVE_M2 : BASELINE_GAME_SOLVE_M1;
  return JSON.parse(JSON.stringify(source)) as GameSolveResponse;
}

function LabHandoffProbe() {
  const draft = useScenarioStore((s) => s.draftConfig);
  const notice = useScenarioStore((s) => s.gameHandoffNotice);
  return (
    <div data-testid="lab-handoff-probe">
      <span>{draft ? JSON.stringify(draft.profile) : "empty"}</span>
      <span>{draft?.mechanism}</span>
      <span>{draft?.scenario.id}</span>
      <span>{notice?.sourceSummary}</span>
    </div>
  );
}

function renderGameExplorer(fetchImpl: typeof fetch) {
  vi.stubGlobal("fetch", fetchImpl);
  const qc = createVitalLinkQueryClient({ retryDelay: () => 5 });
  return render(
    <ThemeProvider initialTheme="light">
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={["/game"]}>
          <Routes>
            <Route path="/game" element={<GameExplorerPage />} />
            <Route path="/lab" element={<LabHandoffProbe />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </ThemeProvider>,
  );
}

describe("Phase 8D Game Explorer", () => {
  beforeEach(() => {
    useScenarioStore.getState().resetStore();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    useScenarioStore.getState().resetStore();
  });

  it("renders all 27 Phase 4 baseline profiles, 6 weak NE, PoA/PoS, filtering, sorting, slice parity, and Lab handoff with 0.5 preserved", async () => {
    const baselineResp = buildPhase4BaselineResponse("M1");
    let capturedRequest: GameSolveRequest | null = null;

    const fetchSpy = vi.fn<typeof fetch>().mockImplementation(async (_input, init) => {
      capturedRequest = JSON.parse(String(init?.body ?? "{}")) as GameSolveRequest;
      return new Response(JSON.stringify(baselineResp), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });

    renderGameExplorer(fetchSpy);

    expect(await screen.findByTestId("summary-profile-count")).toHaveTextContent("27");
    expect(screen.getByTestId("summary-eq-count")).toHaveTextContent("6");
    expect(screen.getByTestId("summary-strict-count")).toHaveTextContent("0");
    expect(screen.getByTestId("summary-weak-count")).toHaveTextContent("6");
    expect(screen.getByTestId("summary-poa-value")).toHaveTextContent("1.7997");
    expect(screen.getByTestId("summary-pos-value")).toHaveTextContent("1.7997");

    expect(capturedRequest).not.toBeNull();
    expect(capturedRequest!.hospitals).toHaveLength(3);
    expect(capturedRequest!.scenarios).toHaveLength(3);
    expect(capturedRequest!.mechanism).toBe("M1");

    // Verify (0, 0, 0) weak NE inspector distinguishes strict (H1) vs weak (H2/H3) from backend
    const inspectorInit = screen.getByTestId("selected-profile-inspector");
    expect(inspectorInit).toHaveTextContent("Weak Nash Equilibrium");
    expect(inspectorInit).not.toHaveTextContent("Profitable deviation");
    expect(within(inspectorInit).getAllByText("Best response")).toHaveLength(3);
    expect(within(inspectorInit).getByTestId("inspector-player-H1")).toHaveTextContent(
      "Strictly beats all unilateral deviations.",
    );
    expect(within(inspectorInit).getByTestId("inspector-player-H2")).toHaveTextContent(
      "Weak best response (ties or beats all unilateral deviations).",
    );

    // Verify all 27 rows exist in desktop profile table
    const tableCard = screen.getByTestId("profile-table-card");
    const desktopRows = within(tableCard).getAllByTestId(/^profile-row-/);
    expect(desktopRows).toHaveLength(27);

    // Verify non-equilibrium row (1, 0, 1) shows backend profitable deviation indicators (Δ→0) and
    // selecting it surfaces backend deltas (+266.1 for H1, +47.25 for H3) and BR for H2.
    const row101 = within(tableCard).getByTestId("profile-row-1|0|1");
    expect(row101).toHaveTextContent("Δ→0");
    fireEvent.click(within(row101).getByRole("button", { name: "Inspect" }));
    expect(within(inspectorInit).getByTestId("inspector-player-H1")).toHaveTextContent("+266.1");
    expect(within(inspectorInit).getByTestId("inspector-player-H2")).toHaveTextContent("Best response");
    expect(within(inspectorInit).getByTestId("inspector-player-H3")).toHaveTextContent("+47.25");

    // Re-select (0, 0, 0) before filtering/sorting checks
    fireEvent.click(within(within(tableCard).getByTestId("profile-row-0|0|0")).getByRole("button", { name: "Inspect" }));

    // Filter: Pure NE only -> 6 rows
    fireEvent.click(screen.getByTestId("profile-filter-nash"));
    expect(within(tableCard).getAllByTestId(/^profile-row-/)).toHaveLength(6);

    // Filter: Strict NE -> empty state cleanly displayed
    fireEvent.click(screen.getByTestId("profile-filter-strict"));
    expect(within(tableCard).queryAllByTestId(/^profile-row-/)).toHaveLength(0);
    expect(tableCard).toHaveTextContent(/No profiles match this filter/i);

    // Reset filter & sort by social cost ascending -> (1, 0, 1) at 8,593.20 is first
    fireEvent.click(screen.getByTestId("profile-filter-all"));
    fireEvent.click(screen.getByTestId("sort-social-cost-btn"));
    const sortedRows = within(tableCard).getAllByTestId(/^profile-row-/);
    expect(sortedRows[0]).toHaveAttribute("data-testid", "profile-row-1|0|1");

    // Payoff-slice parity check across all 9 cells of slice & backend arrow direction
    const sliceGrid = screen.getByTestId("payoff-slice-grid");
    const sliceCells = within(sliceGrid).getAllByTestId(/^slice-cell-/);
    expect(sliceCells).toHaveLength(9);
    const cell100 = within(sliceGrid).getByTestId("slice-cell-1|0|0");
    expect(within(cell100).getByLabelText("H1 improves upward")).toBeInTheDocument();
    // Change fixed H3 commitment from 0 -> 0.5 and verify cell (1, 0.5, 0.5) updates
    const fixedGroup = screen.getByRole("radiogroup", { name: "Fixed commitment for H3" });
    fireEvent.click(within(fixedGroup).getByRole("radio", { name: "0.5" }));
    expect(screen.getByTestId("slice-fixed-summary")).toHaveTextContent("Fixed: H3 = 0.5");

    // Click cell (0, 0.5, 0.5) in slice -> verify exact 0.5 preserved & transfer into Scenario Lab
    fireEvent.click(screen.getByTestId("slice-cell-0|0.5|0.5"));
    expect(screen.getByTestId("selected-profile-inspector")).toHaveTextContent("(0, 0.5, 0.5)");
    fireEvent.change(screen.getByTestId("lab-handoff-scenario-select"), {
      target: { value: "surge_h2" },
    });
    fireEvent.click(screen.getByTestId("open-in-scenario-lab-btn"));

    const probe = await screen.findByTestId("lab-handoff-probe");
    expect(probe).toHaveTextContent('{"H1":0,"H2":0.5,"H3":0.5}');
    expect(probe).toHaveTextContent("M1");
    expect(probe).toHaveTextContent("surge_h2");
  });

  it("handles no-pure-NE fallback and zero-optimum PoA/PoS honestly without fabricating equilibria", () => {
    const fallbackResp: GameSolveResponse = {
      ...buildPhase4BaselineResponse("M1"),
      equilibrium_count: 0,
      strict_equilibrium_count: 0,
      weak_equilibrium_count: 0,
      equilibria: [],
      epsilon_fallback: {
        profile: [0.5, 0.5, 0],
        profile_key: "0.5,0.5,0",
        max_regret: 120,
        player_regrets: { H1: 120, H2: 40, H3: 0 },
        is_pure_nash: false,
        is_epsilon_fallback: true,
      },
      efficiency: {
        has_pure_equilibrium: false,
        metric_kind: "epsilon_fallback_ratio",
        social_optimum_profile: [1, 0, 1],
        social_optimum_cost: 8593.2,
        worst_equilibrium_profile: null,
        worst_equilibrium_cost: null,
        best_equilibrium_profile: null,
        best_equilibrium_cost: null,
        poa: null,
        pos: null,
        poa_gap: null,
        pos_gap: null,
        epsilon_fallback: {
          profile: [0.5, 0.5, 0],
          profile_key: "0.5,0.5,0",
          max_regret: 120,
          player_regrets: { H1: 120, H2: 40, H3: 0 },
          is_pure_nash: false,
          is_epsilon_fallback: true,
        },
        fallback_social_cost: 12856.8,
        fallback_ratio: 12856.8 / 8593.2,
        fallback_gap: 4263.6,
      },
    };

    const enriched = enrichProfileRows(fallbackResp);
    const fbRow = enriched.find((r) => r.profileKey === "0.5,0.5,0");
    expect(fbRow?.isEpsilonFallback).toBe(true);
    expect(fbRow?.isNashEquilibrium).toBe(false);

    const effDisplay = buildEfficiencyDisplayModel(fallbackResp.efficiency);
    expect(effDisplay.poaDefined).toBe(false);
    expect(effDisplay.poaRatioDisplay).toContain("Undefined");
    expect(effDisplay.explanation).toMatch(/not a Nash equilibrium/i);

    const zeroOptDisplay = buildEfficiencyDisplayModel({
      ...fallbackResp.efficiency,
      has_pure_equilibrium: true,
      metric_kind: "absolute_gap",
      social_optimum_cost: 0,
      poa: null,
      pos: null,
      poa_gap: 0,
      pos_gap: 0,
    });
    expect(zeroOptDisplay.poaDefined).toBe(false);
    expect(zeroOptDisplay.poaRatioDisplay).toContain("Undefined (0 optimum)");

    const slice = buildPayoffSliceGrid(enriched, fallbackResp.players, [0, 0.5, 1], 0, 1, 0);
    expect(slice?.fixedHospitalId).toBe("H3");
    expect(slice?.cells.flat()).toHaveLength(9);
  });

  it("aborts in-flight POST on parameter switch, never auto-retries failed POSTs, and recovers on manual retry", async () => {
    let callCount = 0;
    const signals: AbortSignal[] = [];

    const fetchSpy = vi.fn<typeof fetch>().mockImplementation(async (_input, init) => {
      callCount += 1;
      const body = JSON.parse(String(init?.body ?? "{}")) as GameSolveRequest;
      if (init?.signal) signals.push(init.signal);

      if (callCount === 1) {
        return new Promise<Response>((resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(new DOMException("Aborted", "AbortError"));
          });
          setTimeout(() => {
            resolve(
              new Response(JSON.stringify(buildPhase4BaselineResponse(body.mechanism)), {
                status: 200,
                headers: { "Content-Type": "application/json" },
              }),
            );
          }, 5_000);
        });
      }

      if (callCount === 2) {
        return new Response(
          JSON.stringify({ core_version: "0.1.0", detail: "Simulated solver failure" }),
          { status: 500, headers: { "Content-Type": "application/json" } },
        );
      }

      return new Response(JSON.stringify(buildPhase4BaselineResponse(body.mechanism)), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });

    renderGameExplorer(fetchSpy);

    await waitFor(() => {
      expect(callCount).toBe(1);
    });

    // Switch M1 -> M2 immediately while #1 is pending -> #1 must abort cleanly; #2 fails HTTP 500 without auto-retry
    const mechGroup = screen.getByRole("radiogroup", { name: "Game mechanism" });
    fireEvent.click(within(mechGroup).getByRole("radio", { name: "M2 · Reciprocity" }));

    await waitFor(() => {
      expect(signals[0]?.aborted).toBe(true);
      expect(callCount).toBe(2);
    });

    expect(await screen.findByText(/Strategic game solve failed \(500\)/i)).toBeInTheDocument();
    // Wait briefly to confirm POST is never auto-retried
    await new Promise((r) => setTimeout(r, 80));
    expect(callCount).toBe(2);

    // Explicit manual retry recovers cleanly
    fireEvent.click(screen.getByRole("button", { name: "Retry game solve" }));
    expect(await screen.findByTestId("summary-eq-count")).toHaveTextContent("6");
    expect(screen.getByTestId("summary-profile-count")).toHaveTextContent("27");
    expect(callCount).toBe(3);
  });

  it("never computes client-side best responses when backend best_responses is empty", async () => {
    const strippedResp: GameSolveResponse = {
      ...buildPhase4BaselineResponse("M1"),
      payoff_table: BASELINE_GAME_SOLVE_M1.payoff_table.map((row) => ({
        ...row,
        best_responses: [],
      })),
    };

    const enriched = enrichProfileRows(strippedResp);
    expect(enriched.every((r) => r.playerBestResponses.every((br) => br === null))).toBe(true);

    const slice = buildPayoffSliceGrid(enriched, strippedResp.players, [0, 0.5, 1], 0, 1, 0);
    expect(slice?.hasBestResponses).toBe(false);
    expect(
      slice?.cells
        .flat()
        .every(
          (c) =>
            !c.rowPlayerHasImprovementUp &&
            !c.rowPlayerHasImprovementDown &&
            !c.colPlayerHasImprovementLeft &&
            !c.colPlayerHasImprovementRight,
        ),
    ).toBe(true);

    const fetchSpy = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify(strippedResp), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    renderGameExplorer(fetchSpy);

    const inspector = await screen.findByTestId("selected-profile-inspector");
    expect(within(inspector).getAllByText("Unavailable")).toHaveLength(3);
    expect(inspector).toHaveTextContent("Best-response diagnostics unavailable for this profile.");
    expect(screen.getByTestId("payoff-slice-card")).toHaveTextContent(
      "Best-response deviation arrows unavailable for this response.",
    );
    const tableCard = screen.getByTestId("profile-table-card");
    expect(within(tableCard).queryAllByText(/Δ→/)).toHaveLength(0);
    expect(within(tableCard).queryAllByText("BR")).toHaveLength(0);
  });
});
