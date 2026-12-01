import type { ImageLoaderProps } from "next/image";
import manifest from "./responsive-images.json";

type ResponsiveImage = {
  hash: string;
  width: number;
  height: number;
  variants: [number, string][];
};

const images = manifest as unknown as Record<string, ResponsiveImage>;

/** Never upscale or add lossy compression; use the original at its native size. */
export default function responsiveImageLoader({ src, width }: ImageLoaderProps): string {
  const image = images[src];
  if (!image || width >= image.width) return src;
  return image.variants.find(([candidate]) => candidate >= width)?.[1] ?? src;
}
