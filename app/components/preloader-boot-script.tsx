import { preloaderBootCode } from "./preloader-lifecycle";

/** Start the short, once-per-session intro before paint and hydration. */
export function PreloaderBootScript() {
  if (typeof window !== "undefined") return null;
  return (
    <script
      id="wl-preloader-boot"
      dangerouslySetInnerHTML={{
        __html: preloaderBootCode,
      }}
    />
  );
}
