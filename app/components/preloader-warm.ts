/** Decode only critical mounted images, keeping the browser's chosen srcset/picture URL. */
export async function warmRouteImages(onProgress?: (done: number, total: number) => void) {
  const images = Array.from(document.querySelectorAll<HTMLImageElement>("img[src]"))
    .filter(img => {
      if (img.loading === "lazy") return false;
      if (img.fetchPriority === "high") return true;
      const box = img.getBoundingClientRect();
      return box.width > 0 && box.height > 0 && box.top < window.innerHeight && box.bottom > 0;
    })
    .slice(0, 3);
  let done = 0;
  onProgress?.(done, images.length);
  await Promise.all(images.map(async img => {
    // No new Image() or fetch(): do not also download an original or alternate crop.
    await img.decode().catch(() => {});
    onProgress?.(++done, images.length);
  }));
}
