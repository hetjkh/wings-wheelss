"use client";

import { useEffect, useState } from "react";
import Script from "next/script";

export const GTM_ID = "GTM-PQ8BG4QH";
export const COOKIE_CONSENT_KEY = "ww-cookie-consent";
export const COOKIE_CONSENT_EVENT = "ww-cookie-consent";

declare global {
  interface Window {
    dataLayer?: Record<string, unknown>[];
  }
}

/** Loads Google Tag Manager only after analytics cookie consent. */
export function GoogleTag() {
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    const sync = () => setAllowed(localStorage.getItem(COOKIE_CONSENT_KEY) === "accepted");
    sync();
    window.addEventListener(COOKIE_CONSENT_EVENT, sync);
    return () => window.removeEventListener(COOKIE_CONSENT_EVENT, sync);
  }, []);

  if (!allowed) return null;

  return <>
    <Script id="gtm-init" strategy="afterInteractive">{`
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ "gtm.start": new Date().getTime(), event: "gtm.js" });
    `}</Script>
    <Script
      id="gtm"
      src={`https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`}
      strategy="afterInteractive"
    />
  </>;
}

/** Fallback for browsers with JS disabled — only meaningful if consent already allows tags. */
export function GoogleTagNoscript() {
  return (
    <noscript>
      <iframe
        src={`https://www.googletagmanager.com/ns.html?id=${GTM_ID}`}
        height="0"
        width="0"
        style={{ display: "none", visibility: "hidden" }}
        title="Google Tag Manager"
      />
    </noscript>
  );
}
