/**
 * Locks the page before paint so the first visit never flashes content under the
 * brand screen, and so hydration delay can't skip the intro timeline.
 */
export function PreloaderBootScript() {
  if (typeof window !== "undefined") return null;
  return (
    <script
      id="wl-preloader-boot"
      dangerouslySetInnerHTML={{
        __html: `(()=>{try{var p=location.pathname;if(p.indexOf("/admin")===0||p.indexOf("/logo")===0)return;document.documentElement.classList.add("wl-preloading");}catch(e){}})();`,
      }}
    />
  );
}
