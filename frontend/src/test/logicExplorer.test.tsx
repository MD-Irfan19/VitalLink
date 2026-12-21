import fs from "node:fs";
import path from "node:path";
import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createVitalLinkQueryClient } from "@/api/queries";
import type {
  AntigenCode,
  BloodGroupCode,
  CompatDerivationRecord,
  CompatResponse,
} from "@/api/types";
import { ThemeProvider } from "@/app/theme";
import { LogicExplorerPage } from "@/features/logic-explorer/LogicExplorerPage";
import {
  CANONICAL_BLOOD_GROUPS,
  buildHasseLatticeModel,
} from "@/features/logic-explorer/utils/compatibilityPresentation";

function buildOfficialCompatFixture(): CompatResponse {
  const antigens: Record<BloodGroupCode, AntigenCode[]> = {
    "O-": [],
    "O+": ["RhD"],
    "A-": ["A"],
    "A+": ["A", "RhD"],
    "B-": ["B"],
    "B+": ["B", "RhD"],
    "AB-": ["A", "B"],
    "AB+": ["A", "B", "RhD"],
  };

  const matrix: Record<string, Record<string, boolean>> = {};
  const derivations: CompatDerivationRecord[] = [];
  let trueCount = 0;

  for (const donor of CANONICAL_BLOOD_GROUPS) {
    const row: Record<string, boolean> = {};
    for (const recipient of CANONICAL_BLOOD_GROUPS) {
      const rSet = new Set(antigens[recipient]);
      const missing = antigens[donor].filter((a) => !rSet.has(a));
      const compat = missing.length === 0;
      row[recipient] = compat;
      if (compat) trueCount += 1;
      derivations.push({
        donor,
        recipient,
        donor_antigens: antigens[donor],
        recipient_antigens: antigens[recipient],
        missing_antigens: missing,
        compatible: compat,
        penalty_kappa_1: compat ? antigens[recipient].length - antigens[donor].length : null,
      });
    }
    matrix[donor] = row;
  }

  return {
    core_version: "0.1.0",
    antigens,
    matrix,
    derivations,
    true_pair_count: trueCount,
    theorems: [
      { id: "T1", name: "Reflexive", verified: true, statement: "Every blood group can donate to itself: Ant(g) <= Ant(g)." },
      { id: "T2", name: "Transitive", verified: true, statement: "Compat(g, h) and Compat(h, r) implies Compat(g, r)." },
      { id: "T3", name: "Antisymmetric", verified: true, statement: "Mutual compatibility implies identical blood group g = r." },
      { id: "T4", name: "Universal donor", verified: true, statement: "O- (empty antigen set) is compatible with every group." },
      { id: "T5", name: "Universal recipient", verified: true, statement: "AB+ ({A, B, RhD}) can receive from every group." },
      { id: "T6", name: "Rh monotonicity", verified: true, statement: "Rh+ donors never supply Rh- recipients because RhD in Ant(g) requires RhD in Ant(r)." },
      { id: "T7", name: "Exact cardinality", verified: true, statement: "The derived ABO/Rh compatibility relation contains exactly 27 true pairs." },
    ],
  };
}

function renderLogicExplorer(fetchImpl: typeof fetch) {
  vi.stubGlobal("fetch", fetchImpl);
  const qc = createVitalLinkQueryClient({ retryDelay: () => 5 });
  return render(
    <ThemeProvider initialTheme="light">
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={["/logic"]}>
          <LogicExplorerPage />
        </MemoryRouter>
      </QueryClientProvider>
    </ThemeProvider>,
  );
}

describe("Phase 8B Logic Explorer", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shows honest loading, error state on /api/compat failure, and recovers on manual retry without fabricated fallback data", async () => {
    const user = userEvent.setup();
    const fixture = buildOfficialCompatFixture();
    let callCount = 0;

    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async () => {
      callCount += 1;
      if (callCount === 1) {
        return new Response(
          JSON.stringify({ detail: "Compatibility service failed", core_version: "0.1.0" }),
          { status: 500, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(JSON.stringify(fixture), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });

    renderLogicExplorer(fetchMock);

    expect(screen.getByText(/Loading derived compatibility matrix/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(
        screen.getByText(/Unable to load compatibility model from \/api\/compat/i),
      ).toBeInTheDocument();
    });
    expect(screen.queryByTestId("compatibility-matrix")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Retry compatibility request" }));

    await waitFor(() => {
      expect(screen.getByTestId("compatibility-matrix")).toBeInTheDocument();
    });
  });

  it("validates 8x8 matrix orientation, 27 compatible cells, O- row, AB+ column, and synchronized derivation panel", async () => {
    const user = userEvent.setup();
    const fixture = buildOfficialCompatFixture();

    renderLogicExplorer(
      vi.fn<typeof fetch>().mockResolvedValue(
        new Response(JSON.stringify(fixture), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );

    const matrix = await screen.findByTestId("compatibility-matrix");
    const rowHeaders = within(matrix).getAllByRole("rowheader");
    expect(rowHeaders).toHaveLength(8);
    expect(rowHeaders[0]).toHaveTextContent("O−");
    expect(rowHeaders[7]).toHaveTextContent("AB+");

    const colHeaders = within(matrix).getAllByRole("columnheader");
    expect(colHeaders).toHaveLength(9); // corner + 8 recipient groups

    const cells = within(matrix).getAllByRole("button");
    expect(cells).toHaveLength(64);

    const compatibleCells = cells.filter(
      (cell) => cell.getAttribute("data-compatible") === "true",
    );
    expect(compatibleCells).toHaveLength(27);

    // O- donor row has 8/8 compatible pairs; AB+ recipient column has 8/8 compatible pairs.
    for (const recipient of CANONICAL_BLOOD_GROUPS) {
      expect(screen.getByTestId(`compat-cell-O--${recipient}`)).toHaveAttribute(
        "data-compatible",
        "true",
      );
    }
    for (const donor of CANONICAL_BLOOD_GROUPS) {
      expect(screen.getByTestId(`compat-cell-${donor}-AB+`)).toHaveAttribute(
        "data-compatible",
        "true",
      );
    }

    // Default pair O- -> A+ shows compatible subset relation.
    const panel = screen.getByTestId("derivation-panel");
    expect(panel).toHaveTextContent("O− → A+");
    expect(panel).toHaveTextContent("∅ ⊆ {A, RhD}");

    // Click A+ donor -> O- recipient via click/keyboard and confirm missing {A, RhD}.
    const incompatibleCell = screen.getByTestId("compat-cell-A+-O-");
    await user.click(incompatibleCell);
    await user.keyboard("{Enter}");

    expect(panel).toHaveTextContent("A+ → O−");
    expect(panel).toHaveTextContent("{A, RhD} ⊈ ∅");
    expect(panel).toHaveTextContent(/Missing recipient antigens \{A, RhD\}/i);
    expect(within(panel).getByText("Incompatible")).toBeInTheDocument();

    // Verify no stale compatible text remains when switched.
    expect(panel).not.toHaveTextContent("Donation permitted");
  });

  it("derives exact 8-node 12-edge Hasse lattice structure, highlights selected node, and expands T1-T7 proof sketches", async () => {
    const user = userEvent.setup();
    const fixture = buildOfficialCompatFixture();

    // Pure structural check of lattice model helper against backend fixture.
    const model = buildHasseLatticeModel(fixture);
    expect(model.nodes).toHaveLength(8);
    expect(model.edges).toHaveLength(12);
    const edgeIds = new Set(model.edges.map((e) => e.id));
    expect(edgeIds.size).toBe(12);

    const bottom = model.nodes.find((n) => n.group === "O-");
    const top = model.nodes.find((n) => n.group === "AB+");
    expect(bottom?.antigenLabel).toBe("∅");
    expect(top?.antigenLabel).toBe("{A, B, RhD}");
    expect((bottom?.y ?? 0) > (top?.y ?? 999)).toBe(true);

    renderLogicExplorer(
      vi.fn<typeof fetch>().mockResolvedValue(
        new Response(JSON.stringify(fixture), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );

    const latticeCard = await screen.findByTestId("hasse-lattice-card");
    const quickSelector = within(latticeCard).getByRole("group", {
      name: "Blood group lattice selector",
    });
    await user.click(within(quickSelector).getByRole("button", { name: "A+" }));

    const inspector = screen.getByTestId("hasse-node-inspector");
    expect(inspector).toHaveTextContent("A+");
    expect(inspector).toHaveTextContent("Ant = {A, RhD}");
    expect(inspector).toHaveTextContent("Level 2 of 3");

    // All 7 theorem cards T1-T7 rendered cleanly with core verification and proof toggle.
    const theoremGrid = screen.getByTestId("theorem-cards-grid");
    for (const id of ["T1", "T2", "T3", "T4", "T5", "T6", "T7"]) {
      expect(within(theoremGrid).getByTestId(`theorem-card-${id}`)).toBeInTheDocument();
    }

    const t4Card = screen.getByTestId("theorem-card-T4");
    expect(t4Card).toHaveTextContent("Verified by vitallink_core");
    const expandBtn = within(t4Card).getByRole("button", { name: /Show proof sketch/i });
    expect(expandBtn).toHaveAttribute("aria-expanded", "false");

    await user.click(expandBtn);
    expect(expandBtn).toHaveAttribute("aria-expanded", "true");
    expect(t4Card).toHaveTextContent(/Ant\(O−\) = ∅/i);
  });

  it("canonical static compat_reference.json matches official backend CompatResponse structure across all 64 pairs and T1-T7", () => {
    const raw = fs.readFileSync(
      path.resolve(process.cwd(), "public/data/compat_reference.json"),
      "utf-8",
    );
    const refData = JSON.parse(raw) as CompatResponse;
    const expected = buildOfficialCompatFixture();

    expect(refData.core_version).toBeTruthy();
    expect(refData.true_pair_count).toBe(27);
    expect(refData.antigens).toEqual(expected.antigens);
    expect(refData.matrix).toEqual(expected.matrix);
    expect(refData.derivations).toEqual(expected.derivations);
    expect(refData.theorems.map((t) => ({ id: t.id, verified: t.verified }))).toEqual(
      expected.theorems.map((t) => ({ id: t.id, verified: t.verified })),
    );
  });

  it("supports explicit opt-in loading of /data/compat_reference.json when /api/compat is offline without silent substitution", async () => {
    const user = userEvent.setup();
    const rawRef = fs.readFileSync(
      path.resolve(process.cwd(), "public/data/compat_reference.json"),
      "utf-8",
    );
    const liveFixture = buildOfficialCompatFixture();
    let apiOnline = false;

    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("/data/compat_reference.json")) {
        return new Response(rawRef, {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (!apiOnline) {
        return new Response(JSON.stringify({ detail: "API offline", core_version: "0.1.0" }), {
          status: 503,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify(liveFixture), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });

    renderLogicExplorer(fetchMock);

    const fallbackBtn = await screen.findByTestId(
      "load-compat-reference-btn",
      {},
      { timeout: 5000 },
    );
    expect(screen.queryByTestId("compatibility-matrix")).not.toBeInTheDocument();

    await user.click(fallbackBtn);

    expect(await screen.findByTestId("compat-reference-banner")).toBeVisible();
    expect(screen.getByTestId("compatibility-matrix")).toBeVisible();
    expect(screen.getByText(/27 \/ 64/i)).toBeInTheDocument();

    apiOnline = true;
    await user.click(screen.getByTestId("try-live-compat-btn"));
    await waitFor(() => {
      expect(screen.queryByTestId("compat-reference-banner")).not.toBeInTheDocument();
    });
    expect(screen.getByTestId("compatibility-matrix")).toBeVisible();
  });
});
