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

function nextImageUrl(src: string, width: number, quality = 78) {
  if (src.endsWith(".svg") || src.includes("logo") || !src.startsWith("/images/")) {
    return src;
  }
  return `/_next/image?url=${encodeURIComponent(src)}&w=${width}&q=${quality}`;
}

function pickWidth() {
  const w = typeof window !== "undefined" ? window.innerWidth : 1080;
  if (w <= 480) return 640;
  if (w <= 768) return 828;
  if (w <= 1200) return 1080;
  return 1920;
}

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
 * Fetch the current route's critical photos through `/_next/image` so the first
 * paint after the curtain already hits browser cache (especially on cold mobile).
 */
export function warmRouteImages(
  pathname: string,
  onProgress?: (done: number, total: number) => void,
) {
  const width = pickWidth();
  const sources = urlsFor(pathname).map(src => {
    if (src.startsWith("/logo") || src.endsWith(".png")) return src;
    const quality = src.includes("home-private-beach") || src.includes("home-corporate-team") ? 100
      : src.includes("hero") ? 80
      : 78;
    return nextImageUrl(src, width, quality);
  });
  // Prefer listed heroes first; only a couple of already-mounted imgs after that.
  const mounted = Array.from(document.querySelectorAll<HTMLImageElement>("img[src]"))
    .map(img => img.currentSrc || img.src)
    .filter(src => src && !src.startsWith("data:") && !sources.includes(src))
    .slice(0, 3);
  const all = [...new Set([...sources, ...mounted])];
  const mobile = typeof window !== "undefined" && window.innerWidth < 768;
  return loadPool(all, mobile ? 2 : 3, onProgress);
}
