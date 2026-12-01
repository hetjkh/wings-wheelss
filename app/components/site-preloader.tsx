"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { usePathname } from "next/navigation";
import { warmRouteImages } from "./preloader-warm";
import "./site-preloader-intro.css";

export const PRELOADER_DONE_EVENT = "ww-preloader-done";

/** From flight start until exit: plane cruise (~2.1s) plus a short hold on the wordmark. */
const INTRO_MS = 2500;
/** Never hold the white screen longer than this waiting for the plane image. */
const PLANE_WAIT_MS = 900;
/** Release even if an image server stalls. */
const ASSET_WAIT_MS = 8000;
/** Time from `.is-leaving` until the page soft-reveals underneath the lifting sheet. */
const EXIT_REVEAL_MS = 220;
/** Time from `.is-leaving` until the overlay unmounts. */
const EXIT_DONE_MS = 1100;
const REDUCED_MS = 700;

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
  (window as Window & { __wwPreloaderDone?: boolean }).__wwPreloaderDone = true;
  window.dispatchEvent(new Event(PRELOADER_DONE_EVENT));
}

export function whenPreloaderDone(run: () => void) {
  if ((window as Window & { __wwPreloaderDone?: boolean }).__wwPreloaderDone || !document.querySelector(".wl-pre")) {
    run();
    return () => {};
  }
  window.addEventListener(PRELOADER_DONE_EVENT, run, { once: true });
  return () => window.removeEventListener(PRELOADER_DONE_EVENT, run);
}

function alreadyDone() {
  return Boolean((typeof window !== "undefined") && (window as Window & { __wwPreloaderDone?: boolean }).__wwPreloaderDone);
}

/**
 * Full-screen brand intro on the first full document load only: a real airliner
 * crosses a white sheet and leaves the wordmark behind it.
 * Public page links reload the document so each destination gets its own intro.
 */
export function SitePreloader() {
  const pathname = usePathname();
  const plane = useRef<HTMLImageElement>(null);
  const [done, setDone] = useState(alreadyDone);
  const [flying, setFlying] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [progress, setProgress] = useState(0);
  const skip = pathname.startsWith("/admin") || pathname.startsWith("/logo");

  useEffect(() => {
    // Navigations remount nothing in layout — but this effect must not re-arm.
    if (alreadyDone() || done) {
      document.documentElement.classList.remove("wl-preloading");
      return;
    }
    if (skip) {
      document.documentElement.classList.remove("wl-preloading");
      markPreloaderDone();
      queueMicrotask(() => setDone(true));
      return;
    }

    const html = document.documentElement;
    html.classList.add("wl-preloading");
    html.classList.remove("wl-revealing");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let cancelled = false;
    let exitStarted = false;
    let started = 0;
    let introReady = false;
    let assetsReady = false;
    const timers: number[] = [];

    const setPct = (value: number) => {
      if (!cancelled) setProgress(Math.max(0, Math.min(100, Math.round(value))));
    };

    const beginExit = () => {
      if (cancelled || exitStarted) return;
      exitStarted = true;
      setLeaving(true);
      setPct(100);
      timers.push(window.setTimeout(() => {
        html.classList.add("wl-revealing");
        html.classList.remove("wl-preloading");
      }, reduced ? 120 : EXIT_REVEAL_MS));
      timers.push(window.setTimeout(() => {
        if (cancelled) return;
        html.classList.remove("wl-revealing");
        setDone(true);
        markPreloaderDone();
      }, reduced ? REDUCED_MS : EXIT_DONE_MS));
    };

    const exitWhenReady = () => {
      if (introReady && assetsReady) beginExit();
    };
    const finishAssets = () => {
      if (cancelled) return;
      assetsReady = true;
      exitWhenReady();
    };
    // Components have mounted; prepare their opening images/fonts under the curtain.
    void warmRouteImages((doneCount, total) => {
      if (cancelled || exitStarted) return;
      setPct(total ? (doneCount / total) * 90 : 90);
    }).then(finishAssets, finishAssets);
    timers.push(window.setTimeout(finishAssets, ASSET_WAIT_MS));

    if (reduced) {
      timers.push(window.setTimeout(() => { introReady = true; exitWhenReady(); }, REDUCED_MS));
      return () => {
        cancelled = true;
        timers.forEach(clearTimeout);
      };
    }

    // Take off only once the aircraft is decoded, so the sweep never starts on an empty sheet.
    const takeOff = () => {
      if (cancelled || started) return;
      started = performance.now();
      setFlying(true);
      timers.push(window.setTimeout(() => { introReady = true; exitWhenReady(); }, INTRO_MS));
    };
    const img = plane.current;
    const ready = () => { void (img?.decode?.() ?? Promise.resolve()).catch(() => {}).then(takeOff); };
    if (!img || img.complete) ready();
    else {
      img.addEventListener("load", ready, { once: true });
      img.addEventListener("error", takeOff, { once: true });
    }
    timers.push(window.setTimeout(takeOff, PLANE_WAIT_MS));

    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
      img?.removeEventListener("load", ready);
      img?.removeEventListener("error", takeOff);
      // Do not strip wl-preloading here on nav cleanup — only the exit path should.
    };
  // Intentionally once: client navigations must not restart the brand screen.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (skip || done) return null;

  return <div
    className={`wl-pre${flying ? " is-flying" : ""}${leaving ? " is-leaving" : ""}`}
    aria-hidden="true"
    data-lenis-prevent
    style={{ "--wl-n": progress } as CSSProperties}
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
      <img ref={plane} className="wl-pre-plane" src={PLANE_SRC} alt="" width={1628} height={1576} decoding="async" fetchPriority="high" draggable={false} />
    </div>

    <span className="wl-pre-meta wl-pre-meta-tl">Wings &amp; Wheels</span>
    <span className="wl-pre-meta wl-pre-meta-tr">Dubai — Worldwide</span>
    <span className="wl-pre-meta wl-pre-meta-bl">Travel. Thoughtfully managed.</span>
    <span className="wl-pre-meta wl-pre-meta-br"><span className="wl-pre-count" style={{ "--wl-n": progress } as CSSProperties} /></span>
  </div>;
}
