/** Prepare opening images, fonts and layout using the browser's chosen responsive URLs. */
export async function warmRouteImages(onProgress?: (done: number, total: number) => void) {
  const mounted = Array.from(document.querySelectorAll<HTMLImageElement>("header img[src], main img[src]"))
    .filter(img => { const box = img.getBoundingClientRect(); return box.width > 0 && box.height > 0; });
  const critical = mounted.filter(img => {
    const box = img.getBoundingClientRect();
    return img.fetchPriority === "high" || (box.top < window.innerHeight && box.bottom > 0);
  });
  const seen = new Set<string>();
  const images = [...critical, ...mounted].filter(img => {
    const url = img.currentSrc || img.src;
    if (seen.has(url)) return false;
    seen.add(url);
    return true;
  }).slice(0, 8);
  let done = 0;
  onProgress?.(done, images.length);
  images.forEach(img => { img.loading = "eager"; });
  await Promise.all(images.map(async img => {
    // Decode the mounted responsive image; never separately fetch its original.
    await img.decode().catch(() => {});
    onProgress?.(++done, images.length);
  }));
  await document.fonts.ready;
  await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
}
