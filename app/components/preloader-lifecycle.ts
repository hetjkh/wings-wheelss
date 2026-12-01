export const PRELOADER_SESSION_KEY = "ww-intro-seen-v1";
export const PRELOADER_DONE_EVENT = "ww-preloader-done";
export const INTRO_TOTAL_MS = 1000;
export const INTRO_EXIT_MS = 200;

declare global {
  interface Window {
    __wwPreloaderDone?: boolean;
  }
}

export function getPreloaderSnapshot() {
  return typeof window !== "undefined" && window.__wwPreloaderDone === true;
}

export function getPreloaderServerSnapshot() {
  // Match the server markup during hydration; the boot script hides repeat visits.
  return false;
}

export function subscribePreloader(run: () => void) {
  window.addEventListener(PRELOADER_DONE_EVENT, run);
  return () => window.removeEventListener(PRELOADER_DONE_EVENT, run);
}

/** Run in the document head so the intro deadline never waits for hydration. */
export const preloaderBootCode = `(()=>{
  var html=document.documentElement;
  function finish(){
    window.__wwPreloaderDone=true;
    html.classList.remove("wl-preloading","wl-intro-leaving");
    html.classList.add("wl-intro-complete");
    window.dispatchEvent(new Event(${JSON.stringify(PRELOADER_DONE_EVENT)}));
  }
  var path=location.pathname;
  if(path.startsWith("/admin")||path.startsWith("/logo")){finish();return;}
  var seen=false;
  try{seen=sessionStorage.getItem(${JSON.stringify(PRELOADER_SESSION_KEY)})==="1";}catch{}
  if(seen){finish();return;}
  try{sessionStorage.setItem(${JSON.stringify(PRELOADER_SESSION_KEY)},"1");}catch{}
  if(matchMedia("(prefers-reduced-motion: reduce)").matches){finish();return;}
  var remaining=Math.max(0,${INTRO_TOTAL_MS}-performance.now());
  if(remaining<=${INTRO_EXIT_MS}){finish();return;}
  html.classList.add("wl-preloading");
  setTimeout(()=>html.classList.add("wl-intro-leaving"),remaining-${INTRO_EXIT_MS});
  setTimeout(finish,remaining);
})();`;
