import { expect, test } from "@playwright/test";

test.describe("Enlighten-Aligned / Standalone Landing Page", () => {
  test("renders at / without AppShell, passes 360/768/1280/1920 overflow checks, supports dropdowns & sticky tabs, and transitions via both CTAs", async ({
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

    for (const vp of [
      { width: 360, height: 780 },
      { width: 768, height: 1024 },
      { width: 1280, height: 800 },
      { width: 1920, height: 1080 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto("/");

      await expect(
        page.getByRole("heading", {
          level: 1,
          name: /When hospitals hold back,\s*shortages can grow\./i,
        }),
      ).toBeVisible();

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow).toBe(false);
    }

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");

    // Light-first default visual surface (#f7f6f3 -> rgb(247, 246, 243)), switching to dark (#000000) and persisting across reload
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    const lightBg = await page
      .locator(".vl-landing-root")
      .evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(lightBg).toBe("rgb(247, 246, 243)");

    await page.getByRole("button", { name: "Switch to dark theme" }).first().click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.locator("html")).toHaveClass(/dark/);
    const darkBg = await page
      .locator(".vl-landing-root")
      .evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(darkBg).toBe("rgb(0, 0, 0)");

    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.locator(".vl-landing-root")).toHaveCSS("background-color", "rgb(0, 0, 0)");
    await page.getByRole("button", { name: "Switch to light theme" }).first().click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

    // Must NOT show AppShell primary navigation
    await expect(
      page.getByRole("navigation", { name: "Primary navigation" }),
    ).toHaveCount(0);

    // Header dropdown hover & keyboard Escape
    const nav = page.getByRole("navigation", { name: "Landing navigation" });
    const platformBtn = nav.getByRole("button", { name: "Platform" });
    await platformBtn.hover();
    await expect(platformBtn).toHaveAttribute("aria-expanded", "true");
    await expect(nav.getByRole("link", { name: /Logic Explorer/i })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(platformBtn).toHaveAttribute("aria-expanded", "false");

    // Sticky capability tabs switching
    await page.getByRole("tab", { name: /Flow Optimization/i }).click();
    await expect(page.getByRole("tabpanel")).toContainText("Local patients first, then min-cost flow");
    await expect(page.getByRole("tabpanel").getByRole("link", { name: /Learn More/i })).toHaveAttribute(
      "href",
      "/lab",
    );

    // Under the hood + Research questions 001-004
    await expect(page.getByRole("heading", { name: "Predicate Logic" })).toBeVisible();
    await expect(page.getByText("001", { exact: true })).toBeVisible();
    await expect(page.getByText("004", { exact: true })).toBeVisible();

    // Closing CTA hover dots + crimson pulse navigation to /overview
    const enterBtn = page.getByRole("link", { name: /Enter the Network/i });
    await enterBtn.scrollIntoViewIfNeeded();
    await enterBtn.hover();
    await expect(page.getByTestId("landing-cta-stage")).toHaveAttribute("data-engaged", "true");

    await enterBtn.click();
    await expect(page).toHaveURL(/\/overview$/);
    await expect(
      page.getByRole("heading", {
        name: "When hospitals share blood inventory, cooperation becomes an optimization problem.",
      }),
    ).toBeVisible();

    // Reduced motion immediate navigation + header Get Started direct link
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.getByTestId("landing-hero-network")).toHaveAttribute("data-motion", "reduced");
    await page.getByRole("link", { name: /Enter the Network/i }).click();
    await expect(page).toHaveURL(/\/overview$/);

    await page.goto("/");
    await page.getByRole("banner").getByRole("link", { name: /Get Started/i }).click();
    await expect(page).toHaveURL(/\/overview$/);

    // Mobile drawer check at 360px
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto("/");
    await page.getByRole("button", { name: "Open menu" }).click();
    const drawer = page.getByRole("dialog", { name: "Mobile navigation" });
    await expect(drawer).toBeVisible();
    await drawer.getByRole("link", { name: /Enter VitalLink Workspace/i }).click();
    await expect(page).toHaveURL(/\/overview$/);

    expect(consoleErrors).toEqual([]);
  });
});
