/**
 * How far ahead of the viewport to start fetching photos into HTTP cache.
 * ~1 screen — enough for smooth scroll without flooding the hero's network.
 */
export const IMAGE_PREFETCH_MARGIN = "100% 50%";

/** Max photos a section warm-pass should pull at once (protects LCP bandwidth). */
export const IMAGE_PREFETCH_BATCH = 2;

const warmed = new WeakSet<Element>();
let observer: IntersectionObserver | null = null;
let lcpReady = false;
let lcpWatchStarted = false;
const lcpWaiters = new Set<() => void>();

function warm(img: HTMLImageElement) {
  if (warmed.has(img)) return;
  warmed.add(img);
  if (img.loading === "lazy") img.loading = "eager";
  void img.decode().catch(() => {});
}

/** Hold non-hero warm-ups until the largest paint has had a chance to finish. */
function whenLcpSettled(run: () => void) {
  if (typeof window === "undefined") return () => {};
  if (lcpReady) {
    run();
    return () => {};
  }
  lcpWaiters.add(run);
  if (!lcpWatchStarted) {
    lcpWatchStarted = true;
    const finish = () => {
      if (lcpReady) return;
      lcpReady = true;
      lcpWaiters.forEach(waiter => waiter());
      lcpWaiters.clear();
    };
    const afterLoad = () => {
      const ric = (window as Window & {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      }).requestIdleCallback;
      if (ric) ric(() => finish(), { timeout: 1200 });
      else window.setTimeout(finish, 200);
    };
    if (document.readyState === "complete") afterLoad();
    else window.addEventListener("load", afterLoad, { once: true });
    // Safety: never block warm forever on a stuck load.
    window.setTimeout(finish, 2500);
  }
  return () => { lcpWaiters.delete(run); };
}

function getObserver() {
  if (typeof window === "undefined" || !("IntersectionObserver" in window)) return null;
  if (observer) return observer;
  observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting || !(entry.target instanceof HTMLImageElement)) return;
      warm(entry.target);
      observer?.unobserve(entry.target);
    });
  }, { rootMargin: IMAGE_PREFETCH_MARGIN });
  return observer;
}

/** Register a rendered <img> so it fetches ~1 viewport ahead — only after LCP settles. */
export function watchImagePrefetch(img: HTMLImageElement | null) {
  if (!img || warmed.has(img)) return () => {};
  let stopObserve: (() => void) | undefined;
  const cancelWait = whenLcpSettled(() => {
    const view = getObserver();
    if (!view) {
      warm(img);
      return;
    }
    view.observe(img);
    stopObserve = () => view.unobserve(img);
  });
  return () => {
    cancelWait();
    stopObserve?.();
  };
}

/** Eager-decode a short list of already-mounted images after LCP settles. */
export function warmMountedImages(images: Iterable<HTMLImageElement>, limit = IMAGE_PREFETCH_BATCH) {
  const list = Array.from(images).slice(0, limit);
  return whenLcpSettled(() => {
    list.forEach(warm);
  });
}
