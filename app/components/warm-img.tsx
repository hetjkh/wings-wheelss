"use client";

import { useEffect, useRef, type ImgHTMLAttributes } from "react";
import { watchImagePrefetch } from "./image-prefetch";

/** Plain <img> that joins the site prefetch warmer (for picture/getImageProps call sites). */
export function WarmImg(props: ImgHTMLAttributes<HTMLImageElement>) {
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => watchImagePrefetch(ref.current), [props.src]);
  return <img ref={ref} {...props} />;
}
