import { useCallback, useContext, useEffect, useRef, useState } from "react";

import {
  THEME_STORAGE_KEY,
  ThemeContext,
  applyThemeToDocument,
  resolveInitialTheme,
  type ThemeMode,
} from "@/app/themeContext";
import { writeStorageItem } from "@/lib/storage";

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return false;
    }
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = (event: MediaQueryListEvent) => setReduced(event.matches);
    setReduced(mql.matches);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  return reduced;
}

/**
 * Safely connects to ThemeProvider when mounted inside App, and falls back to
 * document/storage theme handling when rendered standalone in unit tests.
 */
export function useLandingTheme(): { theme: ThemeMode; toggleTheme: () => void } {
  const ctx = useContext(ThemeContext);
  const [localTheme, setLocalTheme] = useState<ThemeMode>(() => resolveInitialTheme());

  const toggleLocal = useCallback(() => {
    setLocalTheme((prev) => {
      const next: ThemeMode = prev === "light" ? "dark" : "light";
      applyThemeToDocument(next);
      writeStorageItem(THEME_STORAGE_KEY, next);
      return next;
    });
  }, []);

  if (ctx) {
    return { theme: ctx.theme, toggleTheme: ctx.toggleTheme };
  }
  return { theme: localTheme, toggleTheme: toggleLocal };
}

/**
 * Tracks fixed header visibility (visible at top and scroll-up, hidden on scroll-down)
 * along with normalized document scroll progress (0..1) and hero parallax pixels.
 */
export function useLandingScroll(forceHeaderVisible: boolean, reducedMotion: boolean) {
  const [headerVisible, setHeaderVisible] = useState(true);
  const [progress, setProgress] = useState(0);
  const [heroOffsetPx, setHeroOffsetPx] = useState(0);
  const lastYRef = useRef(0);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (forceHeaderVisible) {
      setHeaderVisible(true);
    }
  }, [forceHeaderVisible]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    lastYRef.current = window.scrollY;

    const update = () => {
      rafRef.current = null;
      const currentY = window.scrollY;

      if (forceHeaderVisible || currentY <= 96 || currentY < lastYRef.current) {
        setHeaderVisible(true);
      } else if (currentY > lastYRef.current + 6) {
        setHeaderVisible(false);
      }
      lastYRef.current = currentY;

      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const nextProgress = docHeight > 0 ? Math.min(1, Math.max(0, currentY / docHeight)) : 0;
      setProgress(nextProgress);

      if (!reducedMotion) {
        setHeroOffsetPx(Math.min(72, Math.round(currentY * 0.14)));
      } else {
        setHeroOffsetPx(0);
      }
    };

    const onScroll = () => {
      if (rafRef.current === null) {
        rafRef.current = window.requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, [forceHeaderVisible, reducedMotion]);

  return {
    headerVisible: forceHeaderVisible || headerVisible,
    progress,
    heroOffsetPx,
  };
}

/**
 * One-shot IntersectionObserver reveal hook. Defaults to visible immediately when
 * IntersectionObserver is unavailable (e.g. JSDOM unit tests) or reduced motion is enabled.
 */
export function useRevealOnce(reducedMotion: boolean) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(() => {
    if (reducedMotion) return true;
    return typeof IntersectionObserver === "undefined";
  });

  useEffect(() => {
    if (reducedMotion || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }

    const node = ref.current;
    if (!node || visible) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.1, rootMargin: "0px 0px -36px 0px" },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [reducedMotion, visible]);

  return { ref, visible };
}
