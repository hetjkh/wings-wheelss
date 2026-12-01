"use client";

import { useEffect, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { warmRouteImages } from "./preloader-warm";
import { getPreloaderSnapshot, getPreloaderServerSnapshot, subscribePreloader, PRELOADER_DONE_EVENT } from "./preloader-lifecycle";
import "./site-preloader-intro.css";

export { PRELOADER_DONE_EVENT } from "./preloader-lifecycle";

const PLANE_SRC = "/images/preloader/plane-top.webp";

function Sky() {
  return <div className="wl-pre-sky" aria-hidden="true">
    <span className="wl-pre-glow wl-pre-glow-a" />
    <span className="wl-pre-glow wl-pre-glow-b" />
    <span className="wl-pre-glow wl-pre-glow-c" />
    <svg className="wl-pre-routes" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
      <path d="M-40 620 C 220 480 420 700 680 520 S 1100 280 1480 400" />
      <path d="M-60 280 C 260 360 520 120 780 260 S 1180 420 1500 300" />
      <path d="M120 820 C 360 700 620 780 900 640 S 1220 560 1460 620" />
      <circle cx="720" cy="500" r="3.2" />
      <circle cx="420" cy="560" r="2.2" />
      <circle cx="1040" cy="360" r="2.2" />
    </svg>
    <span className="wl-pre-grain" />
    <span className="wl-pre-vignette" />
  </div>;
}

export function markPreloaderDone() {
  window.__wwPreloaderDone = true;
  document.documentElement.classList.remove("wl-preloading", "wl-intro-leaving");
  document.documentElement.classList.add("wl-intro-complete");
  window.dispatchEvent(new Event(PRELOADER_DONE_EVENT));
}

export function whenPreloaderDone(run: () => void) {
  if (getPreloaderSnapshot() || !document.querySelector(".wl-pre")) {
    run();
    return () => {};
  }
  window.addEventListener(PRELOADER_DONE_EVENT, run, { once: true });
  return () => window.removeEventListener(PRELOADER_DONE_EVENT, run);
}

/** Shared markup; the head script owns timing independently of hydration. */
export function SitePreloader() {
  const pathname = usePathname();
  const done = useSyncExternalStore(subscribePreloader, getPreloaderSnapshot, getPreloaderServerSnapshot);
  const skip = pathname.startsWith("/admin") || pathname.startsWith("/logo");

  useEffect(() => whenPreloaderDone(() => { void warmRouteImages(); }), []);

  if (skip || done) return null;

  return <div
    className="wl-pre is-flying"
    aria-hidden="true"
    data-lenis-prevent
  >
    {/* Soft sky under the wordmark — same layers ride with the travelling cover so the wipe matches. */}
    <Sky />

    <div className="wl-pre-mark">
      <p className="wl-pre-word">
        <span className="wl-pre-wings">Wings</span>
        <span className="wl-pre-amp">&amp;</span>
        <span className="wl-pre-wheels">Wheels</span>
      </p>
      <p className="wl-pre-tag"><span className="wl-pre-tag-rule" />Travel &amp; Tourism<span className="wl-pre-tag-rule" /></p>
    </div>

    {/* Track carries the plane and the sheet behind its tail, so the wordmark appears in its wake. */}
    <div className="wl-pre-track">
      <div className="wl-pre-cover">
        <div className="wl-pre-cover-inner">
          <Sky />
          <p className="wl-pre-intro">From Dubai, <em>to anywhere.</em></p>
        </div>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element -- must be in the SSR HTML so it downloads before hydration */}
      <img className="wl-pre-plane" src={PLANE_SRC} alt="" width={1628} height={1576} decoding="async" fetchPriority="low" draggable={false} />
    </div>

    <span className="wl-pre-meta wl-pre-meta-tl">Wings &amp; Wheels</span>
    <span className="wl-pre-meta wl-pre-meta-tr">Dubai — Worldwide</span>
    <span className="wl-pre-meta wl-pre-meta-bl">Travel. Thoughtfully managed.</span>
    <span className="wl-pre-meta wl-pre-meta-br"><span className="wl-pre-count" /></span>
  </div>;
}
