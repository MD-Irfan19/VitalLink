import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { RbcHeroAnimation } from "@/features/overview/components/RbcHeroAnimation";

function stubMatchMedia(reducedMotion: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockImplementation((query: string) => ({
      matches: query === "(prefers-reduced-motion: reduce)" ? reducedMotion : false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );
}

describe("RbcHeroAnimation", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders accessible scientific SVG channel in animated mode when motion is allowed", () => {
    stubMatchMedia(false);
    render(<RbcHeroAnimation />);

    const figure = screen.getByTestId("rbc-hero-animation");
    expect(figure).toHaveAttribute("data-motion", "animated");
    expect(figure).toHaveClass("overflow-hidden");
    expect(screen.getByText(/Laminar flow/i)).toBeInTheDocument();

    const svg = figure.querySelector("svg");
    expect(svg).not.toBeNull();
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).toHaveAttribute("focusable", "false");
    expect(figure.querySelectorAll(".vl-rbc-motion-a, .vl-rbc-motion-b")).toHaveLength(5);
  });

  it("disables continuous animation when prefers-reduced-motion is enabled", () => {
    stubMatchMedia(true);
    render(<RbcHeroAnimation />);

    const figure = screen.getByTestId("rbc-hero-animation");
    expect(figure).toHaveAttribute("data-motion", "reduced");
    expect(screen.getByText(/Static mode/i)).toBeInTheDocument();
    expect(figure.querySelectorAll(".vl-rbc-motion-a, .vl-rbc-motion-b")).toHaveLength(0);
  });

  it("pauses animation when document becomes hidden", () => {
    stubMatchMedia(false);
    const visibilityDescriptor = Object.getOwnPropertyDescriptor(document, "visibilityState");

    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "visible",
    });

    render(<RbcHeroAnimation />);
    const figure = screen.getByTestId("rbc-hero-animation");
    expect(figure).toHaveAttribute("data-paused", "false");

    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "hidden",
    });
    fireEvent(document, new Event("visibilitychange"));
    expect(figure).toHaveAttribute("data-paused", "true");

    if (visibilityDescriptor) {
      Object.defineProperty(document, "visibilityState", visibilityDescriptor);
    }
  });
});
