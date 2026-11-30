"use client";

import { useEffect, useRef } from "react";
import NextImage, { type ImageProps } from "next/image";
import { watchImagePrefetch } from "./image-prefetch";

type TravelImageProps = ImageProps & {
  /** Kept for call sites that pin sizes during hover/expand animations. */
  lockSizes?: boolean;
  /** Deprecated: blur-up placeholders are off. Kept so existing call sites still type-check. */
  reveal?: boolean;
};

/** Keep broken 1px candidates out. Cap oversized vw hints so we never request beyond viewport. */
function normalizeSizes(sizes?: string) {
  if (!sizes) return sizes;
  return sizes
    .replace(/,\s*1px\b/gi, "")
    .replace(/\b1px\b/gi, "100vw")
    .replace(/\b(\d{3,})vw\b/g, (match, width: string) => Number(width) > 100 ? "100vw" : match);
}

/**
 * Site image wrapper: lazy by default, viewport-safe sizes.
 * Photos are ready WebP under /public — next.config sets images.unoptimized so
 * the browser hits the static file (CDN cache) instead of /_next/image encodes.
 * Nearby images warm ~1 viewport ahead after LCP. Pass priority/preload for heroes only.
 */
export default function TravelImage({
  sizes,
  quality: _quality,
  lockSizes: _lockSizes = false,
  reveal: _reveal = false,
  placeholder,
  blurDataURL,
  decoding,
  loading,
  priority,
  fetchPriority,
  unoptimized,
  ...props
}: TravelImageProps) {
  const imgRef = useRef<HTMLImageElement>(null);
  const eager = Boolean(priority || loading === "eager" || (props as { preload?: boolean }).preload);

  useEffect(() => {
    if (eager) return;
    return watchImagePrefetch(imgRef.current);
  }, [eager, props.src]);

  return <NextImage
    {...props}
    ref={imgRef}
    sizes={normalizeSizes(sizes)}
    unoptimized={unoptimized ?? true}
    placeholder={placeholder ?? "empty"}
    blurDataURL={blurDataURL}
    decoding={decoding ?? "async"}
    loading={eager ? "eager" : (loading ?? "lazy")}
    priority={priority}
    fetchPriority={fetchPriority ?? (eager ? "high" : "auto")}
  />;
}
