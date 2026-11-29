/** How far ahead of the viewport to start fetching photos into HTTP cache (~2 screens up/down). */
export const IMAGE_PREFETCH_MARGIN = "200% 100%";

const warmed = new WeakSet<Element>();
let observer: IntersectionObserver | null = null;

function warm(img: HTMLImageElement) {
  if (warmed.has(img)) return;
  warmed.add(img);
  if (img.loading === "lazy") img.loading = "eager";
  void img.decode().catch(() => {});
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

/** Register a rendered <img> so it fetches ~1.6 viewports before it enters view. */
export function watchImagePrefetch(img: HTMLImageElement | null) {
  if (!img || warmed.has(img)) return () => {};
  const view = getObserver();
  if (!view) {
    warm(img);
    return () => {};
  }
  view.observe(img);
  return () => view.unobserve(img);
}

/** Eager-decode a list of already-mounted images (e.g. service deck cards). */
export function warmMountedImages(images: Iterable<HTMLImageElement>, limit = Infinity) {
  let count = 0;
  for (const image of images) {
    if (count >= limit) break;
    warm(image);
    count += 1;
  }
}
