import { expect, test } from "@playwright/test";

test.describe("Phase 8A.1 Foundation & Visual Identity Smoke Suite", () => {
  test("defaults to light theme, renders RBC hero animation, respects reduced motion, navigates routes, toggles dark mode, and fits desktop/mobile viewports", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });

    // Simulate a slow initial /health cold-start delay (>1.5s) before succeeding.
    await page.route("**/health", async (route) => {
      await new Promise((r) => setTimeout(r, 2300));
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
        body: JSON.stringify({ core_version: "0.1.0", presets: [] }),
      });
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/overview");

    // Light-first default even on first visit.
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

    await expect(
      page.getByRole("heading", {
        name: "When hospitals share blood inventory, cooperation becomes an optimization problem.",
      }),
    ).toBeVisible();

    const rbcFigure = page.getByTestId("rbc-hero-animation");
    await expect(rbcFigure).toBeVisible();
    await expect(rbcFigure).toHaveAttribute("data-motion", "animated");

    // Delayed /health should surface the waking-up uncertainty message before recovering.
    await expect(
      page.getByText("VitalLink backend is taking longer than usual to respond"),
    ).toBeVisible({ timeout: 5_000 });

    await expect(page.getByText("VitalLink API Connected")).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText("core v0.1.0")).toBeVisible();

    // Verify zero horizontal overflow on desktop.
    const desktopOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(desktopOverflow).toBe(false);

    // Emulate prefers-reduced-motion: reduce and verify static fallback engages cleanly.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(rbcFigure).toHaveAttribute("data-motion", "reduced");
    await expect(rbcFigure).toContainText(/Static mode/i);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await expect(rbcFigure).toHaveAttribute("data-motion", "animated");

    // Toggle light -> dark and verify persistence across navigation.
    await page.getByRole("button", { name: "Switch to dark theme" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

    // Navigate directly and verify back/forward navigation.
    await page
      .getByRole("navigation", { name: "Primary navigation" })
      .getByRole("link", { name: /Scenario Lab/i })
      .click();
    await expect(page).toHaveURL(/\/lab$/);
    await expect(
      page.getByRole("heading", { name: "Scenario Lab & Network View", exact: true }),
    ).toBeVisible();

    await page.goBack();
    await expect(page).toHaveURL(/\/overview$/);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

    // Mobile drawer check & zero horizontal overflow at 390px width.
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(rbcFigure).toBeVisible();
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(mobileOverflow).toBe(false);

    await page.getByRole("button", { name: "Open navigation menu" }).click();
    const drawer = page.getByRole("dialog", { name: "Mobile navigation menu" });
    await expect(drawer).toBeVisible();
    await drawer.getByRole("link", { name: /Methodology/i }).click();
    await expect(page).toHaveURL(/\/methodology$/);

    expect(consoleErrors).toEqual([]);
  });
});
