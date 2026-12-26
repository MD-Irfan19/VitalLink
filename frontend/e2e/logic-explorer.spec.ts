import { expect, test } from "@playwright/test";

function createCompatPayload() {
  const groups = ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"] as const;
  const antigens: Record<string, ("A" | "B" | "RhD")[]> = {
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
  const derivations: Array<Record<string, unknown>> = [];

  for (const donor of groups) {
    const row: Record<string, boolean> = {};
    const donorAnts = antigens[donor] ?? [];
    for (const recipient of groups) {
      const recipAnts = antigens[recipient] ?? [];
      const rSet = new Set(recipAnts);
      const missing = donorAnts.filter((a) => !rSet.has(a));
      const compat = missing.length === 0;
      row[recipient] = compat;
      derivations.push({
        donor,
        recipient,
        donor_antigens: donorAnts,
        recipient_antigens: recipAnts,
        missing_antigens: missing,
        compatible: compat,
        penalty_kappa_1: compat ? recipAnts.length - donorAnts.length : null,
      });
    }
    matrix[donor] = row;
  }

  return {
    core_version: "0.1.0",
    antigens,
    matrix,
    derivations,
    true_pair_count: 27,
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

test.describe("Phase 8B Logic Explorer User Journey", () => {
  test("navigates from Overview, inspects matrix pairs, selects lattice nodes, expands theorem proofs, toggles dark mode, and works cleanly on mobile", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });

    await page.route("**/health", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ status: "ok", core_version: "0.1.0" }),
      });
    });

    await page.route("**/api/compat", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(createCompatPayload()),
      });
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/overview");

    // 1. Navigate from Overview to Logic Explorer
    await page
      .getByRole("navigation", { name: "Primary navigation" })
      .getByRole("link", { name: /Logic Explorer/i })
      .click();
    await expect(page).toHaveURL(/\/logic$/);

    // 2. Wait for compatibility data to load & inspect matrix
    const matrix = page.getByTestId("compatibility-matrix");
    await expect(matrix).toBeVisible();
    await expect(matrix.locator("[data-compatible='true']")).toHaveCount(27);

    // 3. Click A+ donor -> O- recipient and confirm active trace shows missing {A, RhD}
    const incompatibleCell = page.getByTestId("compat-cell-A+-O-");
    await incompatibleCell.click();
    await expect(incompatibleCell).toHaveAttribute("aria-pressed", "true");
    const panel = page.getByTestId("derivation-panel");
    const activePair = panel.getByTestId("derivation-active-pair");
    const statusBadge = panel.getByTestId("derivation-status-badge");
    const outcome = panel.getByTestId("derivation-outcome");
    await expect(activePair).toHaveText("A+ → O−");
    await expect(activePair).toHaveAttribute("data-donor", "A+");
    await expect(activePair).toHaveAttribute("data-recipient", "O-");
    await expect(statusBadge).toHaveText("Incompatible");
    await expect(panel.getByTestId("derivation-predicate")).toContainText("{A, RhD} ⊈ ∅");
    await expect(outcome).toContainText("Missing recipient antigens {A, RhD}");

    // 4. Select O- in the lattice and confirm its antigen set and highlight
    const oMinusNode = page.getByTestId("hasse-node-O-");
    await oMinusNode.getByRole("button").click();
    await expect(oMinusNode).toHaveAttribute("data-selected", "true");
    await expect(page.getByTestId("hasse-node-inspector")).toContainText("Ant = ∅");
    await expect(page.locator(".react-flow__node")).toHaveCount(8);
    await expect(page.locator(".react-flow__edge")).toHaveCount(12);

    // 5. Expand a theorem card
    const t7Card = page.getByTestId("theorem-card-T7");
    await t7Card.getByRole("button", { name: /Show proof sketch/i }).click();
    await expect(t7Card).toContainText("27 compatible pairs");

    // 6. Toggle dark theme cleanly
    await page.getByRole("button", { name: "Switch to dark theme" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

    // 7. Repeat key interactions at mobile width (390x844) with zero page overflow
    await page.setViewportSize({ width: 390, height: 844 });
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(mobileOverflow).toBe(false);

    const compatibleCell = page.getByTestId("compat-cell-O--A+");
    await compatibleCell.click();
    await expect(compatibleCell).toHaveAttribute("aria-pressed", "true");
    await expect(activePair).toHaveText("O− → A+");
    await expect(activePair).toHaveAttribute("data-donor", "O-");
    await expect(activePair).toHaveAttribute("data-recipient", "A+");
    await expect(statusBadge).toHaveText("Compatible");
    await expect(panel.getByTestId("derivation-donor-set")).toContainText("Ant(O−)");
    await expect(panel.getByTestId("derivation-donor-set")).toContainText("∅");
    await expect(panel.getByTestId("derivation-recipient-set")).toContainText("Ant(A+)");
    await expect(panel.getByTestId("derivation-recipient-set")).toContainText("{A, RhD}");
    await expect(panel.getByTestId("derivation-predicate")).toContainText("∅ ⊆ {A, RhD}");
    await expect(outcome).toContainText("4. Outcome: Donation permitted");
    await expect(outcome).toContainText("Substitution penalty (κ = 1): 2");
    await expect(outcome).not.toContainText("Missing recipient antigens");

    expect(consoleErrors).toEqual([]);
  });
});
