import { animate, onScroll, stagger, type AnimationParams } from "animejs";
import { useEffect, type RefObject } from "react";

import { usePrefersReducedMotion } from "./useScrollReveal";

const CAN_OBSERVE =
  typeof window !== "undefined" && typeof IntersectionObserver !== "undefined";

/**
 * Runs a one-shot anime.js entrance animation on matching children inside `containerRef`.
 * Safely skips in JSDOM/headless environments without IntersectionObserver or when reduced motion is enabled.
 */
export function useAnimeEntrance(
  containerRef: RefObject<HTMLElement | null>,
  selector: string,
  params: Omit<AnimationParams, "autoplay"> = {},
) {
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (reducedMotion || !CAN_OBSERVE) return;
    const root = containerRef.current;
    if (!root) return;
    const targets = root.querySelectorAll(selector);
    if (targets.length === 0) return;

    const anim = animate(targets, {
      opacity: [0, 1],
      translateY: [20, 0],
      duration: 680,
      delay: stagger(75),
      ease: "outExpo",
      ...params,
    });

    return () => {
      anim.revert();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reducedMotion, selector]);
}

/**
 * Attaches an anime.js ScrollObserver reveal on matching elements inside `containerRef`
 * that triggers once as the section enters the viewport.
 */
export function useAnimeScrollGroup(
  containerRef: RefObject<HTMLElement | null>,
  selector: string,
) {
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (reducedMotion || !CAN_OBSERVE) return;
    const root = containerRef.current;
    if (!root) return;
    const targets = Array.from(root.querySelectorAll<HTMLElement>(selector));
    if (targets.length === 0) return;

    for (const el of targets) {
      el.style.opacity = "0";
      el.style.transform = "translate3d(0, 24px, 0)";
    }

    const anim = animate(targets, {
      opacity: [0, 1],
      translateY: [24, 0],
      duration: 720,
      delay: stagger(85),
      ease: "outExpo",
      autoplay: onScroll({
        target: root,
        enter: "bottom-=60 top",
      }),
    });

    return () => {
      anim.revert();
      for (const el of targets) {
        el.style.opacity = "";
        el.style.transform = "";
      }
    };
  }, [containerRef, reducedMotion, selector]);
}

/**
 * Scrubs an anime.js animation continuously with scroll progress across `triggerRef`.
 */
export function useAnimeScrollScrub(
  triggerRef: RefObject<HTMLElement | null>,
  targetRef: RefObject<HTMLElement | null>,
  params: AnimationParams,
  enter = "bottom-=120 top",
  leave = "center top",
) {
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (reducedMotion || !CAN_OBSERVE) return;
    const trigger = triggerRef.current;
    const target = targetRef.current;
    if (!trigger || !target) return;

    const anim = animate(target, {
      ...params,
      autoplay: onScroll({
        target: trigger,
        enter,
        leave,
        sync: 0.75,
      }),
    });

    return () => {
      anim.revert();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reducedMotion, enter, leave]);
}
