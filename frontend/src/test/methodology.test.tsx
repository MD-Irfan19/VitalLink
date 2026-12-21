import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";

import { ThemeProvider } from "@/app/theme";
import { MethodologyPage } from "@/features/methodology/MethodologyPage";
import { MathFormula } from "@/features/methodology/components/MathFormula";

describe("Phase 8F Methodology Page & KaTeX Renderer", () => {
  it("renders mandatory clinical boundary, all 7 formulation sections, 8 blood groups, diagrams, limitations, and KaTeX equations", async () => {
    render(
      <ThemeProvider initialTheme="light">
        <MemoryRouter initialEntries={["/methodology"]}>
          <MethodologyPage />
        </MemoryRouter>
      </ThemeProvider>,
    );

    const boundary = screen.getByTestId("methodology-clinical-boundary");
    expect(boundary).toBeVisible();
    expect(boundary).toHaveTextContent(
      /not a clinical decision-support system and does not authorize transfusions/i,
    );
    expect(boundary).toHaveTextContent(/antibody screening, and crossmatching/i);

    for (const heading of [
      /1\. Problem Formulation/i,
      /2\. Predicate Logic for ABO\/Rh Compatibility/i,
      /3\. Local-First Allocation & Min-Cost Flow/i,
      /4\. Strategic Mechanisms vs\. Centralized Benchmarks/i,
      /5\. Strategic Sharing Game & Future Exposure/i,
      /6\. Indefinitely Repeated Game & Grim Trigger/i,
      /7\. Experimental Evaluation & Metrics/i,
      /8\. Explicit Limitations & Scope Boundaries/i,
    ]) {
      expect(screen.getByText(heading)).toBeInTheDocument();
    }

    for (const group of ["O−", "O+", "A−", "A+", "B−", "B+", "AB−", "AB+"]) {
      expect(screen.getAllByText(group).length).toBeGreaterThan(0);
    }

    expect(screen.getByTestId("diagram-system-pipeline")).toBeInTheDocument();
    expect(screen.getByTestId("diagram-local-first-mcf")).toBeInTheDocument();
    expect(screen.getByTestId("diagram-mechanisms-comparison")).toBeInTheDocument();
    expect(screen.getByTestId("grim-trigger-diagram-card")).toBeInTheDocument();

    const displayEqs = screen.getAllByTestId("methodology-display-equation");
    expect(displayEqs.length).toBeGreaterThanOrEqual(8);

    await waitFor(() => {
      expect(displayEqs[0]).toHaveAttribute("data-katex-state", "rendered");
    });
    expect(displayEqs[0]!.innerHTML).toContain("katex");
  });

  it("shows readable monospace fallback when KaTeX encounters an invalid command rather than leaving a blank region", async () => {
    render(<MathFormula display tex={"\\undefinedMacroFoo{x}"} label="Fallback test" />);

    const eq = screen.getByTestId("methodology-display-equation");
    await waitFor(() => {
      expect(eq).toHaveAttribute("data-katex-state", "fallback");
    });
    expect(eq).toHaveTextContent("\\undefinedMacroFoo{x}");
  });
});
