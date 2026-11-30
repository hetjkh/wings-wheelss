"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { usePathname } from "next/navigation";
import { warmRouteImages } from "./preloader-warm";
import "./site-preloader.css";

export const PRELOADER_DONE_EVENT = "ww-preloader-done";

/** Intro must finish before exit can start (letters + plane settle). */
const INTRO_MS = 2200;
/** Short readable hold after intro, even when cache is hot. */
const MIN_HOLD_MS = 600;
/** Never trap a visitor if a photo stalls. */
const MAX_WAIT_MS = 8000;
/** Let the plane/line start before competing network downloads. */
const WARM_DELAY_MS = 450;
/** Time from `.is-leaving` until curtain starts (site soft-reveals underneath). */
const EXIT_REVEAL_MS = 280;
/** Time from `.is-leaving` until the overlay unmounts. */
const EXIT_DONE_MS = 1400;
const REDUCED_MS = 700;

const ROUTE = "M-60 560 C 240 430 470 660 720 500 S 1150 300 1500 420";
const VIEW_W = 1440;
const VIEW_H = 900;
type Point = [number, number];
const SEGMENTS: [Point, Point, Point, Point][] = [
  [[-60, 560], [240, 430], [470, 660], [720, 500]],
  [[720, 500], [970, 340], [1150, 300], [1500, 420]],
];

function bezier(p: [Point, Point, Point, Point], u: number): Point {
  const v = 1 - u;
  const a = v * v * v, b = 3 * v * v * u, c = 3 * v * u * u, d = u * u * u;
  return [a * p[0][0] + b * p[1][0] + c * p[2][0] + d * p[3][0], a * p[0][1] + b * p[1][1] + c * p[2][1] + d * p[3][1]];
}

function ease(t: number, x1: number, y1: number, x2: number, y2: number) {
  let lo = 0, hi = 1, s = t;
  for (let i = 0; i < 30; i++) {
    s = (lo + hi) / 2;
    const x = 3 * (1 - s) * (1 - s) * s * x1 + 3 * (1 - s) * s * s * x2 + s * s * s;
    if (x < t) lo = s; else hi = s;
  }
  return 3 * (1 - s) * (1 - s) * s * y1 + 3 * (1 - s) * s * s * y2 + s * s * s;
}

/** Bake plane motion into linear keyframes so it stays compositor-only during hydration. */
function planeKeyframes() {
  const samples: Point[] = [];
  SEGMENTS.forEach(segment => { for (let i = 0; i <= 80; i++) samples.push(bezier(segment, i / 80)); });
  const yAt = (x: number) => {
    const j = samples.findIndex(point => point[0] >= x);
    if (j <= 0) return samples[Math.max(0, j)][1];
    const [ax, ay] = samples[j - 1], [bx, by] = samples[j];
    return ay + (by - ay) * ((x - ax) / (bx - ax || 1));
  };
  const steps = 24;
  const move: string[] = [];
  const turn: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = ease(t, .45, 0, .2, 1) * VIEW_W;
    const y = yAt(x);
    const angle = Math.atan2(yAt(x + 6) - yAt(x - 6), 12) * 180 / Math.PI;
    const at = (t * 100).toFixed(2);
    move.push(`${at}%{transform:translate3d(${(x / VIEW_W * 100).toFixed(3)}%,${(y / VIEW_H * 100).toFixed(3)}%,0)}`);
    turn.push(`${at}%{transform:rotate(${angle.toFixed(2)}deg)}`);
  }
  return `@keyframes wl-plane-move{${move.join("")}}@keyframes wl-plane-turn{${turn.join("")}}`;
}

const PLANE_KEYFRAMES = planeKeyframes();

function Letters({ word, from }: { word: string; from: number }) {
  return <>{Array.from(word).map((char, i) => (
    <span key={i} className="wl-pre-char" style={{ "--i": from + i } as CSSProperties}>{char}</span>
  ))}</>;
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
 * Full-screen brand intro on the first full document load only.
 * Client-side navigations never re-run it (that was causing the white flash).
 */
export function SitePreloader() {
  const pathname = usePathname();
  const route = useRef(pathname);
  const [done, setDone] = useState(alreadyDone);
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
      setDone(true);
      return;
    }

    const html = document.documentElement;
    html.classList.add("wl-preloading");
    html.classList.remove("wl-revealing");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const started = performance.now();
    let cancelled = false;
    let assetsReady = false;
    let exitStarted = false;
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

    const tryExit = () => {
      const elapsed = performance.now() - started;
      if ((assetsReady && elapsed >= INTRO_MS + MIN_HOLD_MS) || elapsed >= MAX_WAIT_MS) beginExit();
    };

    if (reduced) {
      timers.push(window.setTimeout(() => {
        void warmRouteImages(route.current).finally(() => { assetsReady = true; });
      }, 100));
      timers.push(window.setTimeout(beginExit, REDUCED_MS));
      return () => {
        cancelled = true;
        timers.forEach(clearTimeout);
      };
    }

    // Wait for the plane wipe to be on the compositor before warming photos.
    timers.push(window.setTimeout(() => {
      void warmRouteImages(route.current, (doneCount, total) => {
        const loadPct = total ? (doneCount / total) * 92 : 92;
        const timePct = Math.min(65, ((performance.now() - started) / (INTRO_MS + MIN_HOLD_MS)) * 65);
        setPct(Math.max(loadPct, timePct));
        if (doneCount >= total) {
          assetsReady = true;
          tryExit();
        }
      }).finally(() => {
        assetsReady = true;
        tryExit();
      });
    }, WARM_DELAY_MS));

    timers.push(window.setTimeout(tryExit, INTRO_MS + MIN_HOLD_MS));
    timers.push(window.setTimeout(beginExit, MAX_WAIT_MS));

    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
      // Do not strip wl-preloading here on nav cleanup — only the exit path should.
    };
  // Intentionally once: client navigations must not restart the brand screen.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (skip || done) return null;

  return <div className={`wl-pre${leaving ? " is-leaving" : ""}`} aria-hidden="true" data-lenis-prevent style={{ "--wl-n": progress } as CSSProperties}>
    <div className="wl-pre-panel wl-pre-top" />
    <div className="wl-pre-panel wl-pre-bottom" />

    <style>{PLANE_KEYFRAMES}</style>
    <div className="wl-pre-stage">
      <svg className="wl-pre-route-ghost" viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} aria-hidden="true"><path d={ROUTE} /></svg>
      <div className="wl-pre-wipe">
        <svg className="wl-pre-route" viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} aria-hidden="true"><path d={ROUTE} /></svg>
      </div>
      <div className="wl-pre-plane-track">
        <span className="wl-pre-plane">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21.5 12c0 .7-.9 1.1-2 1.1H14L9.2 21H7.4l2.6-7.9H5l-1.7 2.5H2l.9-3.6L2 8.4h1.3L5 10.9h5L7.4 3h1.8l4.8 7.9h5.5c1.1 0 2 .4 2 1.1Z" /></svg>
        </span>
      </div>
    </div>

    <div className="wl-pre-word">
      <span className="wl-pre-line wl-pre-wings"><Letters word="WINGS" from={0} /></span>
      <span className="wl-pre-amp"><span className="wl-pre-rule" /><span className="wl-pre-amp-mark">&amp;</span><span className="wl-pre-rule" /></span>
      <span className="wl-pre-line wl-pre-wheels"><Letters word="WHEELS" from={6} /></span>
    </div>

    <span className="wl-pre-meta wl-pre-meta-tl">Travel &amp; Tourism</span>
    <span className="wl-pre-meta wl-pre-meta-tr">Dubai — Worldwide</span>
    <span className="wl-pre-meta wl-pre-meta-bl">Travel. Thoughtfully managed.</span>
    <span className="wl-pre-meta wl-pre-meta-br"><span className="wl-pre-count" /></span>
  </div>;
}
