"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "lenis/dist/lenis.css";

let activeLenis: Lenis | null = null;

/** Scroll the page through Lenis when it is active, otherwise native window scroll. */
export function scrollPageTo(top: number, options?: { immediate?: boolean; behavior?: ScrollBehavior }) {
  const immediate = options?.immediate ?? options?.behavior === "auto";
  if (activeLenis) {
    activeLenis.scrollTo(top, { immediate, force: true });
    return;
  }
  window.scrollTo({ top, behavior: options?.behavior ?? (immediate ? "auto" : "smooth") });
}

/** One eased scroll for every page, driven by GSAP's ticker so pinned chapters move in step with it. */
export function SmoothScroll() {
  const pathname = usePathname();

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.config({ limitCallbacks: true, ignoreMobileResize: true });
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";

    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const tick = (time: number) => activeLenis?.raf(time * 1000);
    const sync = () => {
      const muted = reduced.matches || !!document.querySelector('[data-motion-paused="true"]');
      document.documentElement.classList.toggle("is-motion-muted", muted);
      if (muted) {
        gsap.ticker.remove(tick);
        activeLenis?.destroy();
        activeLenis = null;
      } else if (!activeLenis) {
        // Lenis alone eases the scroll. Keep ScrollTrigger scrub:true so
        // chapter motion rides that same glide instead of lagging behind it.
        activeLenis = new Lenis({
          lerp: .1,
          wheelMultiplier: .9,
          touchMultiplier: 1,
          anchors: { offset: -100 },
          allowNestedScroll: true,
          autoRaf: false,
          // Touch retains its native momentum; only wheel input is eased.
          syncTouch: false,
        });
        activeLenis.on("scroll", ScrollTrigger.update);
        gsap.ticker.add(tick);
        gsap.ticker.fps(60);
      }
    };
    const pauseBackground = () => document.documentElement.classList.toggle("is-backgrounded", document.hidden);
    pauseBackground();
    document.addEventListener("visibilitychange", pauseBackground);
    const observer = new MutationObserver(sync);
    observer.observe(document.body, { subtree: true, attributes: true, attributeFilter: ["data-motion-paused"] });
    reduced.addEventListener("change", sync);
    sync();
    gsap.ticker.lagSmoothing(0);
    return () => {
      observer.disconnect();
      reduced.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", pauseBackground);
      document.documentElement.classList.remove("is-backgrounded", "is-motion-muted");
      gsap.ticker.remove(tick);
      activeLenis?.destroy();
      activeLenis = null;
    };
  }, []);

  useEffect(() => {
    // Client navigations must land at the top — Lenis + ScrollTrigger otherwise keep the prior offset.
    const toTop = () => scrollPageTo(0, { immediate: true });
    toTop();
    const frame = requestAnimationFrame(toTop);
    return () => cancelAnimationFrame(frame);
  }, [pathname]);

  return null;
}
