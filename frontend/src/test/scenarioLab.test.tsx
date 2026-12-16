import { QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { VitalLinkApiClient } from "@/api/client";
import { createVitalLinkQueryClient } from "@/api/queries";
import type {
  ClearMechanismCode,
  ClearRequest,
  ClearResponse,
  DemoPreset,
  PresetsResponse,
  SharingLevel,
} from "@/api/types";
import { ThemeProvider } from "@/app/theme";
import { ScenarioLabPage } from "@/features/scenario-lab/ScenarioLabPage";
import { useScenarioStore } from "@/features/scenario-lab/store/scenarioStore";
import {
  BLOOD_GROUPS,
  aggregateDirectedTransfers,
  computeClearComparison,
  fingerprintClearRequest,
  summarizeHospitalsFromClearResponse,
  validateClearRequestDraft,
} from "@/features/scenario-lab/utils/scenarioPresentation";

function buildGroupDict(overrides: Readonly<Record<string, number>> = {}): Record<string, number> {
  const out: Record<string, number> = {};
  for (const g of BLOOD_GROUPS) {
    out[g] = overrides[g] ?? 0;
  }
  return out;
}

function buildWorkedExamplePreset(): DemoPreset {
  return {
    id: "worked_example",
    name: "Three-Hospital Worked Example (O+)",
    description: "Golden §11 single-group O+ test case (A=30/10/8, B=5/20/0, C=15/12/5).",
    request: {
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
      mechanism: "M1",
      profile: { A: 0.5, B: 0, C: 0 },
    },
  };
}

function buildBaselineNormalPreset(): DemoPreset {
  const base = buildWorkedExamplePreset().request;
  return {
    id: "baseline_normal",
    name: "Baseline Network — Normal Demand",
    description: "Three-hospital baseline scenario.",
    request: {
      ...base,
      scenario: {
        ...base.scenario,
        id: "normal",
        name: "Normal",
        demand: {
          A: buildGroupDict({ "O+": 10 }),
          B: buildGroupDict({ "O+": 10 }),
          C: buildGroupDict({ "O+": 10 }),
        },
      },
      profile: { A: 0, B: 0, C: 0 },
    },
  };
}

/**
 * Simulates the §11 backend ClearResponse deterministically ONLY for test fixtures
 * representing the frozen worked example values from PROJECT_OVERVIEW.md §11.
 */
function buildWorkedClearResponseFixture(req: ClearRequest): ClearResponse {
  const aShare = req.profile.A ?? 0;
  const bShare = req.profile.B ?? 0;
  const aStock = req.hospitals.find((h) => h.id === "A")?.inventory?.["O+"] ?? 30;
  const aDemand = req.scenario.demand?.A?.["O+"] ?? 10;
  const aReserve = req.hospitals.find((h) => h.id === "A")?.reserve?.["O+"] ?? 8;
  const bStock = req.hospitals.find((h) => h.id === "B")?.inventory?.["O+"] ?? 5;
  const bDemand = req.scenario.demand?.B?.["O+"] ?? 20;
  const cStock = req.hospitals.find((h) => h.id === "C")?.inventory?.["O+"] ?? 15;
  const cDemand = req.scenario.demand?.C?.["O+"] ?? 12;

  const aLocal = Math.min(aStock, aDemand);
  const bLocal = Math.min(bStock, bDemand);
  const cLocal = Math.min(cStock, cDemand);
  const aSurplus = Math.max(0, aStock - aLocal - aReserve);
  const bShortageBefore = Math.max(0, bDemand - bLocal);

  const exportA = req.mechanism === "M0" ? 0 : Math.floor(aShare * aSurplus);
  const inflowB =
    req.mechanism === "M0"
      ? 0
      : req.mechanism === "M2"
        ? Math.floor(bShare * bShortageBefore)
        : bShortageBefore;

  const transferred = Math.min(exportA, bShortageBefore, inflowB);
  const unmetB = bShortageBefore - transferred;
  const leftoverA = Math.max(0, aStock - aLocal - transferred);
  const leftoverC = Math.max(0, cStock - cLocal);

  return {
    core_version: "0.1.0",
    mechanism: req.mechanism,
    scenario_id: req.scenario.id,
    profile: { ...req.profile },
    local_first: [
      ...(aLocal > 0 ? [{ hospital: "A", blood_group: "O+" as const, units: aLocal }] : []),
      ...(bLocal > 0 ? [{ hospital: "B", blood_group: "O+" as const, units: bLocal }] : []),
      ...(cLocal > 0 ? [{ hospital: "C", blood_group: "O+" as const, units: cLocal }] : []),
    ],
    local_subs: [],
    transfers:
      transferred > 0
        ? [
            {
              from_hospital: "A",
              to_hospital: "B",
              donor_group: "O+",
              recipient_group: "O+",
              units: transferred,
            },
          ]
        : [],
    unmet: unmetB > 0 ? [{ hospital: "B", blood_group: "O+" as const, units: unmetB }] : [],
    leftover: [
      ...(leftoverA > 0 ? [{ hospital: "A", blood_group: "O+" as const, units: leftoverA }] : []),
      ...(leftoverC > 0 ? [{ hospital: "C", blood_group: "O+" as const, units: leftoverC }] : []),
    ],
    export_caps: exportA > 0 ? [{ hospital: "A", blood_group: "O+" as const, units: exportA }] : [],
    inflow_caps:
      (req.mechanism === "M2" || req.mechanism === "M0") && inflowB > 0
        ? [{ hospital: "B", blood_group: "O+" as const, units: inflowB }]
        : [],
    total_unmet: unmetB,
    transport_cost: transferred * 2 * req.weights.lambda_t,
    substitution_cost: 0,
    objective: unmetB * 100 + transferred * 2 * req.weights.lambda_t,
    lambda_s_used: 100,
    cost_scale: 1,
    weight_scale: 2,
    hospital_attributions: [
      { hospital: "A", shortage_units: 0, transport_cost: 0, substitution_cost: 0 },
      {
        hospital: "B",
        shortage_units: unmetB,
        transport_cost: transferred * 2 * req.weights.lambda_t,
        substitution_cost: 0,
      },
      { hospital: "C", shortage_units: 0, transport_cost: 0, substitution_cost: 0 },
    ],
  };
}

function renderScenarioLab(fetchImpl: typeof fetch) {
  vi.stubGlobal("fetch", fetchImpl);
  const qc = createVitalLinkQueryClient({ retryDelay: () => 5 });
  return render(
    <ThemeProvider initialTheme="light">
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={["/lab"]}>
          <ScenarioLabPage />
        </MemoryRouter>
      </QueryClientProvider>
    </ThemeProvider>,
  );
}

describe("Phase 8C Scenario Lab & Network View", () => {
  beforeEach(() => {
    useScenarioStore.getState().resetStore();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    useScenarioStore.getState().resetStore();
  });

  it("manages presets, sharing overrides, and resets cleanly in Zustand without localStorage", () => {
    const p1 = buildWorkedExamplePreset();
    const p2 = buildBaselineNormalPreset();
    const store = useScenarioStore.getState();

    store.hydratePresets([p1, p2]);
    expect(useScenarioStore.getState().activePresetId).toBe("worked_example");
    expect(useScenarioStore.getState().isCustomEdited).toBe(false);

    useScenarioStore.getState().setMechanism("M2");
    useScenarioStore.getState().setHospitalSharing("B", 1);
    expect(useScenarioStore.getState().isCustomEdited).toBe(true);
    expect(useScenarioStore.getState().draftConfig?.mechanism).toBe("M2");
    expect(useScenarioStore.getState().draftConfig?.profile.B).toBe(1);

    useScenarioStore.getState().resetActivePreset();
    expect(useScenarioStore.getState().isCustomEdited).toBe(false);
    expect(useScenarioStore.getState().draftConfig?.mechanism).toBe("M1");
    expect(useScenarioStore.getState().draftConfig?.profile.B).toBe(0);

    useScenarioStore.getState().selectPreset("baseline_normal");
    expect(useScenarioStore.getState().activePresetId).toBe("baseline_normal");
    expect(window.localStorage.length).toBe(0);
  });

  it("validates hospital limits, negative numbers, and canonical request fingerprints", () => {
    const base = buildWorkedExamplePreset().request;
    expect(validateClearRequestDraft(base)).toEqual([]);

    const invalidNeg = structuredClone(base);
    invalidNeg.hospitals[0]!.inventory!["O+"] = -4;
    expect(validateClearRequestDraft(invalidNeg)[0]?.field).toBe("inventory.A.O+");

    const fourHospitals = structuredClone(base);
    fourHospitals.hospitals.push({
      id: "D",
      name: "Hospital D",
      inventory: buildGroupDict(),
      reserve: buildGroupDict(),
      replenishment: {},
    });
    expect(validateClearRequestDraft(fourHospitals).some((i) => i.field === "hospitals")).toBe(
      true,
    );

    const reordered = structuredClone(base);
    reordered.hospitals = [base.hospitals[2]!, base.hospitals[0]!, base.hospitals[1]!];
    expect(fingerprintClearRequest(base)).toBe(fingerprintClearRequest(reordered));
  });

  it("verifies §11 M1 (15 / 9 / 3) and M2 (received 0 / 7 / 12, unmet 15 / 8 / 3) worked-example parity and What Changed deltas", async () => {
    const preset = buildWorkedExamplePreset();
    const presetsPayload: PresetsResponse = { core_version: "0.1.0", presets: [preset] };

    const fetchSpy = vi.fn<typeof fetch>().mockImplementation(async (input, init) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes("/api/presets")) {
        return new Response(JSON.stringify(presetsPayload), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/api/clear")) {
        const parsed = JSON.parse(String(init?.body ?? "{}")) as ClearRequest;
        return new Response(JSON.stringify(buildWorkedClearResponseFixture(parsed)), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      throw new Error(`Unexpected URL ${url}`);
    });

    renderScenarioLab(fetchSpy);

    // Initial M1 load has a_A = 0.5 -> B unmet = 9, 6u transferred A -> B.
    expect(await screen.findByTestId("kpi-total-unmet")).toHaveTextContent("9u");
    expect(screen.getByTestId("kpi-transferred-units")).toHaveTextContent("6u");
    const transferTable = screen.getByTestId("transfer-list-table");
    expect(transferTable).toHaveTextContent("A");
    expect(transferTable).toHaveTextContent("B");
    expect(transferTable).toHaveTextContent("6u");
    expect(screen.getByTestId("what-changed-panel")).toHaveTextContent(/Baseline anchored/i);

    const summariesInit = summarizeHospitalsFromClearResponse(
      preset.request,
      buildWorkedClearResponseFixture(preset.request),
    );
    expect(summariesInit.find((s) => s.hospitalId === "B")?.unmetUnits).toBe(9);
    expect(summariesInit.find((s) => s.hospitalId === "B")?.incomingTransferUnits).toBe(6);
    expect(
      aggregateDirectedTransfers([
        {
          from_hospital: "A",
          to_hospital: "B",
          donor_group: "O-",
          recipient_group: "O+",
          units: 2,
        },
        {
          from_hospital: "A",
          to_hospital: "B",
          donor_group: "O+",
          recipient_group: "O+",
          units: 4,
        },
      ])[0]?.totalUnits,
    ).toBe(6);

    // Switch A sharing commitment to 0 -> B unmet = 15, empty transfers banner shown.
    const rowA = screen.getByTestId("strategy-row-A");
    fireEvent.click(within(rowA).getByRole("radio", { name: "0" }));

    await waitFor(() => {
      expect(screen.getByTestId("kpi-total-unmet")).toHaveTextContent("15u");
    });
    expect(screen.getByTestId("network-empty-transfers-banner")).toHaveTextContent(
      /No inter-hospital transfers/i,
    );
    expect(screen.getByTestId("delta-total-unmet")).toHaveTextContent("+6u");

    // Switch A sharing commitment to 1 -> B unmet = 3, 12u transferred, delta -12u.
    fireEvent.click(within(rowA).getByRole("radio", { name: "1" }));
    await waitFor(() => {
      expect(screen.getByTestId("kpi-total-unmet")).toHaveTextContent("3u");
    });
    expect(screen.getByTestId("kpi-transferred-units")).toHaveTextContent("12u");
    expect(screen.getByTestId("delta-total-unmet")).toHaveTextContent("−12u");

    // Switch to M2 reciprocity with A=1, B=0 -> received=0, unmet=15.
    const mechGroup = screen.getByRole("radiogroup", { name: "Access mechanism" });
    fireEvent.click(within(mechGroup).getByRole("radio", { name: "M2" }));
    await waitFor(() => {
      expect(screen.getByTestId("kpi-total-unmet")).toHaveTextContent("15u");
    });
    expect(screen.getByTestId("hospital-unmet-B")).toHaveTextContent("15");

    // Set B=0.5 under M2 -> received=7, unmet=8.
    const rowB = screen.getByTestId("strategy-row-B");
    fireEvent.click(within(rowB).getByRole("radio", { name: "0.5" }));
    await waitFor(() => {
      expect(screen.getByTestId("kpi-total-unmet")).toHaveTextContent("8u");
    });
    expect(screen.getByTestId("kpi-transferred-units")).toHaveTextContent("7u");
    expect(screen.getByTestId("delta-total-unmet")).toHaveTextContent("−7u");

    // Set B=1 under M2 -> received=12, unmet=3.
    fireEvent.click(within(rowB).getByRole("radio", { name: "1" }));
    await waitFor(() => {
      expect(screen.getByTestId("kpi-total-unmet")).toHaveTextContent("3u");
    });
    expect(screen.getByTestId("kpi-transferred-units")).toHaveTextContent("12u");
    expect(screen.getByTestId("delta-total-unmet")).toHaveTextContent("−5u");
  });

  it("debounces rapid edits into a single POST, drops stale out-of-order responses, blocks invalid inputs, and never auto-retries failed POSTs", async () => {
    vi.useFakeTimers();
    const preset = buildWorkedExamplePreset();
    const presetsPayload: PresetsResponse = { core_version: "0.1.0", presets: [preset] };

    type Deferred = {
      req: ClearRequest;
      resolve: (res: Response) => void;
      reject: (err: unknown) => void;
      aborted: boolean;
    };
    const clearQueue: Deferred[] = [];
    let clearCallCount = 0;

    const fetchSpy = vi.fn<typeof fetch>().mockImplementation((input, init) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes("/api/presets")) {
        return Promise.resolve(
          new Response(JSON.stringify(presetsPayload), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
        );
      }
      if (url.includes("/api/clear")) {
        clearCallCount += 1;
        const parsed = JSON.parse(String(init?.body ?? "{}")) as ClearRequest;
        return new Promise<Response>((resolve, reject) => {
          const entry: Deferred = { req: parsed, resolve, reject, aborted: false };
          init?.signal?.addEventListener("abort", () => {
            entry.aborted = true;
            reject(new DOMException("Aborted", "AbortError"));
          });
          clearQueue.push(entry);
        });
      }
      return Promise.reject(new Error(`Unexpected URL ${url}`));
    });

    renderScenarioLab(fetchSpy);

    // Flush presets query and initial 0ms timer.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(20);
    });
    expect(clearCallCount).toBe(1);

    // Resolve initial request (a_A = 0.5 -> 9u unmet).
    await act(async () => {
      clearQueue[0]!.resolve(
        new Response(JSON.stringify(buildWorkedClearResponseFixture(clearQueue[0]!.req)), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );
      await Promise.resolve();
    });
    expect(screen.getByTestId("kpi-total-unmet")).toHaveTextContent("9u");

    // Trigger rapid sharing clicks within < 350ms -> collapses into only ONE POST!
    const rowA = screen.getByTestId("strategy-row-A");
    act(() => {
      fireEvent.click(within(rowA).getByRole("radio", { name: "0" }));
      fireEvent.click(within(rowA).getByRole("radio", { name: "1" }));
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });
    expect(clearCallCount).toBe(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });
    expect(clearCallCount).toBe(2);
    expect(clearQueue[1]!.req.profile.A).toBe(1);

    // Out-of-order response guard: start request #3 cleanly before #2 settles,
    // verify #2 is aborted and even a forced stale #2 payload would not overwrite #3.
    act(() => {
      fireEvent.click(within(rowA).getByRole("radio", { name: "0" }));
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });
    expect(clearCallCount).toBe(3);
    expect(clearQueue[1]!.aborted).toBe(true);

    // Resolve newer #3 (a_A=0 -> 15u unmet).
    await act(async () => {
      clearQueue[2]!.resolve(
        new Response(JSON.stringify(buildWorkedClearResponseFixture(clearQueue[2]!.req)), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );
      await Promise.resolve();
    });
    expect(screen.getByTestId("kpi-total-unmet")).toHaveTextContent("15u");

    // Client-side negative input shows validation banner and sends ZERO invalid POSTs.
    const invInput = screen.getByTestId("inventory-input-A-O+");
    act(() => {
      fireEvent.change(invInput, { target: { value: "-5" } });
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    expect(screen.getByTestId("client-validation-errors")).toBeInTheDocument();
    expect(clearCallCount).toBe(3);

    // Restore valid inventory value identical to existing config -> fingerprint check skips duplicate call!
    act(() => {
      fireEvent.change(invInput, { target: { value: "30" } });
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    expect(clearCallCount).toBe(3);

    // Trigger valid edit whose POST fails with HTTP 500 -> NEVER auto-retried, preserves last valid result & What Changed!
    act(() => {
      fireEvent.click(within(rowA).getByRole("radio", { name: "1" }));
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });
    expect(clearCallCount).toBe(4);

    await act(async () => {
      clearQueue[3]!.resolve(
        new Response(
          JSON.stringify({ core_version: "0.1.0", detail: "Simulated solver error" }),
          { status: 500, headers: { "Content-Type": "application/json" } },
        ),
      );
      await vi.advanceTimersByTimeAsync(2_000);
    });
    expect(clearCallCount).toBe(4);
    expect(screen.getByTestId("clear-error-banner")).toHaveTextContent(/500/);
    expect(screen.getByTestId("kpi-total-unmet")).toHaveTextContent("15u");
    // Ensure comparison did NOT change to reflect failed request.
    expect(screen.getByTestId("delta-total-unmet")).toHaveTextContent("+6u");

    void VitalLinkApiClient;
    void computeClearComparison;
    void ((): ClearMechanismCode => "M1");
    void ((): SharingLevel => 0.5);
  });
});
