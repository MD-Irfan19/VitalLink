import { useRef, useState } from "react";

import { useAnimeScrollGroup } from "@/lib/useAnimeMotion";
import { LandingCapabilities } from "./components/LandingCapabilities";
import { LandingClosingCta } from "./components/LandingClosingCta";
import { LandingExpertise } from "./components/LandingExpertise";
import { LandingFooter } from "./components/LandingFooter";
import { LandingHeader } from "./components/LandingHeader";
import { LandingHero } from "./components/LandingHero";
import { LandingIntroBand } from "./components/LandingIntroBand";
import { LandingPlatform } from "./components/LandingPlatform";
import { LandingQuestions } from "./components/LandingQuestions";
import { useLandingScroll, useReducedMotion } from "./hooks";
import "./landing.css";

export function LandingPage() {
  const reducedMotion = useReducedMotion();
  const [menuOpen, setMenuOpen] = useState(false);
  const { headerVisible } = useLandingScroll(menuOpen, reducedMotion);
  const mainRef = useRef<HTMLElement | null>(null);

  useAnimeScrollGroup(mainRef, "[data-reveal]");

  return (
    <div className="vl-landing-root min-h-screen">
      <a
        href="#landing-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:bg-[var(--vl-land-crimson)] focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-[var(--vl-land-on-crimson)]"
      >
        Skip to main content
      </a>

      <LandingHeader visible={headerVisible} onMenuOpenChange={setMenuOpen} />

      <main ref={mainRef} id="landing-main" tabIndex={-1} className="focus:outline-none">
        <LandingHero />
        <LandingIntroBand />
        <LandingPlatform />
        <LandingCapabilities />
        <LandingExpertise />
        <LandingQuestions />
        <LandingClosingCta />
      </main>

      <LandingFooter />
    </div>
  );
}

export default LandingPage;
