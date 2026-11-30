/** Route heroes + first-scroll photos the preloader pulls into HTTP cache. */
const SHARED = [
  "/logo-transparent.png",
  "/images/journey/hero.webp",
];

const BY_ROUTE: Record<string, string[]> = {
  "/": [
    "/images/library/home-flights-wing-v2.webp",
    "/images/library/passport-preparation.webp",
    "/images/library/home-private-beach-v2.webp",
    "/images/library/home-corporate-team-v2.webp",
  ],
  "/travel-services": [
    "/images/journey/hero.webp",
    "/images/library/services-principle-v4-desktop.webp",
    "/images/library/services-principle-v4-mobile.webp",
  ],
  "/destinations": [
    "/images/journey/hero.webp",
    "/images/library/africa-dawn.webp",
    "/images/library/destinations-africa-mobile-v2.webp",
  ],
  "/about": ["/images/about/hero-v3.webp", "/images/about/people-and-journeys.webp"],
  "/africa": [
    "/images/africa-hero/waterhole-master.webp",
    "/images/africa-mobile/header-savannah-mobile-v1.webp",
  ],
  "/corporate-travel": ["/images/library/corporate-executive-view.webp"],
  "/corporate-partnerships": ["/images/library/corporate-partnership-hero-v2.webp"],
  "/groups-mice": ["/images/library/groups-gala.webp"],
  "/franchise": ["/images/journey/hero.webp"],
  "/contact": ["/images/contact/travel-consultation-hero.webp"],
  "/blog": ["/images/library/blog-east-africa-v2.webp"],
};

function urlsFor(pathname: string) {
  const key = pathname.startsWith("/blog/") ? "/blog"
    : pathname.startsWith("/destinations/") ? "/destinations"
    : pathname;
  return [...new Set([...SHARED, ...(BY_ROUTE[key] ?? [])])];
}

function loadOne(src: string) {
  return new Promise<void>(resolve => {
    const img = new Image();
    const done = () => resolve();
    img.decoding = "async";
    img.onload = done;
    img.onerror = done;
    img.src = src;
  });
}

/** Load a few at a time so the intro animation isn't starved on mobile. */
async function loadPool(urls: string[], concurrency: number, onProgress?: (done: number, total: number) => void) {
  let done = 0;
  const total = urls.length;
  onProgress?.(0, total);
  let index = 0;
  const workers = Array.from({ length: Math.min(concurrency, total) }, async () => {
    while (index < urls.length) {
      const src = urls[index++];
      await loadOne(src);
      done += 1;
      onProgress?.(done, total);
    }
  });
  await Promise.all(workers);
}

/**
 * Warm critical route photos as static WebP URLs (no /_next/image encode).
 * First paint after the curtain already hits browser + CDN cache.
 */
export function warmRouteImages(
  pathname: string,
  onProgress?: (done: number, total: number) => void,
) {
  const sources = urlsFor(pathname);
  const mounted = Array.from(document.querySelectorAll<HTMLImageElement>("img[src]"))
    .map(img => {
      try {
        const url = new URL(img.currentSrc || img.src, window.location.origin);
        return url.origin === window.location.origin ? url.pathname : "";
      } catch {
        return "";
      }
    })
    .filter(src => src && !src.startsWith("data:") && !sources.includes(src))
    .slice(0, 3);
  const all = [...new Set([...sources, ...mounted])];
  const mobile = typeof window !== "undefined" && window.innerWidth < 768;
  return loadPool(all, mobile ? 2 : 3, onProgress);
}
