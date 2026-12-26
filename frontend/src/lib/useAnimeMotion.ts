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
 * Triggers one-shot anime.js entrance animations individually on each matching child inside `containerRef`
 * as it enters the viewport, guaranteeing nothing stays stuck dimmed or at opacity 0.
 */
export function useAnimeScrollGroup(
  containerRef: RefObject<HTMLElement | null>,
  selector: string,
) {
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;
    const targets = Array.from(root.querySelectorAll<HTMLElement>(selector));
    if (targets.length === 0) return;

    if (reducedMotion || !CAN_OBSERVE) {
      for (const el of targets) {
        el.style.opacity = "";
        el.style.transform = "";
      }
      return;
    }

    const revealed = new WeakSet<HTMLElement>();
    const revealElement = (el: HTMLElement) => {
      if (revealed.has(el)) return;
      revealed.add(el);
      animate(el, {
        opacity: [0, 1],
        translateY: [34, 0],
        scale: [0.97, 1],
        duration: 740,
        ease: "outExpo",
      });
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const target = entry.target as HTMLElement;
            revealElement(target);
            observer.unobserve(target);
          }
        }
      },
      { threshold: 0.02, rootMargin: "0px 0px 40px 0px" },
    );

    const vh = window.innerHeight || 900;
    for (const el of targets) {
      const rect = el.getBoundingClientRect();
      if (rect.top < vh * 0.96) {
        el.style.opacity = "1";
        el.style.transform = "none";
        revealed.add(el);
      } else {
        el.style.opacity = "0";
        el.style.transform = "translate3d(0, 34px, 0) scale(0.97)";
        observer.observe(el);
      }
    }

    return () => {
      observer.disconnect();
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
