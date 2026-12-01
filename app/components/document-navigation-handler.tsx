"use client";

import { useEffect } from "react";
import { documentNavigationUrl } from "./document-navigation";

export function DocumentNavigationHandler() {
  useEffect(() => {
    const navigate = (event: MouseEvent) => {
      const element = event.target instanceof Element ? event.target : null;
      const link = element?.closest<HTMLAnchorElement>("a[href]");
      if (!link || link.hasAttribute("data-client-navigation")) return;
      const url = documentNavigationUrl(link.href, window.location.href, event, link.target, link.hasAttribute("download"));
      if (!url) return;
      // Capture before Next Link's client router handles the click.
      event.preventDefault();
      window.location.assign(url);
    };
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted && !/^\/(admin|logo)(\/|$)/.test(window.location.pathname)) window.location.reload();
    };
    document.addEventListener("click", navigate, true);
    window.addEventListener("pageshow", restore);
    return () => {
      document.removeEventListener("click", navigate, true);
      window.removeEventListener("pageshow", restore);
    };
  }, []);
  return null;
}
