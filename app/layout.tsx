import type { Metadata } from "next";
import localFont from "next/font/local";
import { SmoothScroll } from "./components/smooth-scroll";
import { DeferredChrome } from "./components/deferred-chrome";
import { SocialOffer } from "./components/social-offer";
import { OfferSeenScript } from "./components/offer-seen-script";
import { PreloaderBootScript } from "./components/preloader-boot-script";
import { SitePreloader } from "./components/site-preloader";
import { GoogleTag } from "./components/google-tag";
import { DocumentNavigationHandler } from "./components/document-navigation-handler";
import { JsonLd } from "./components/json-ld";
import {
  DEFAULT_DESCRIPTION,
  DEFAULT_OG_IMAGE,
  SITE_NAME,
  SITE_TAGLINE,
  SITE_URL,
  organizationJsonLd,
} from "../lib/site";
import "./globals.css";
import "./components/section-edges.css";

const heading = localFont({
  src: [
    { path: "../public/fonts/apris-regular.woff2", weight: "400", style: "normal" },
    { path: "../public/fonts/apris-medium.woff2", weight: "500", style: "normal" },
  ],
  variable: "--font-heading", display: "swap",
});
const body = localFont({
  src: [
    { path: "../public/fonts/founders-light.woff2", weight: "300", style: "normal" },
    { path: "../public/fonts/founders-regular.woff2", weight: "400", style: "normal" },
  ],
  variable: "--font-body", display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} | Corporate, Leisure & Group Travel from Dubai`,
    template: `%s | ${SITE_NAME}`,
  },
  description: DEFAULT_DESCRIPTION,
  applicationName: SITE_NAME,
  authors: [{ name: SITE_NAME, url: SITE_URL }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  keywords: [
    "Wings & Wheels",
    "travel agency Dubai",
    "corporate travel Dubai",
    "group travel UAE",
    "MICE travel",
    "Africa travel from Dubai",
    "safari Kenya",
    "visa assistance Dubai",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_AE",
    url: SITE_URL,
    siteName: SITE_NAME,
    title: `${SITE_NAME} | Corporate, Leisure & Group Travel from Dubai`,
    description: DEFAULT_DESCRIPTION,
    images: [
      {
        url: DEFAULT_OG_IMAGE,
        width: 1200,
        height: 630,
        alt: `${SITE_NAME} — ${SITE_TAGLINE}`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_NAME} | Corporate, Leisure & Group Travel from Dubai`,
    description: DEFAULT_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  icons: {
    icon: [{ url: "/logo-transparent.png", type: "image/png" }],
    apple: [{ url: "/logo-transparent.png" }],
  },
  category: "travel",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${heading.variable} ${body.variable}`} suppressHydrationWarning>
      <head>
        <PreloaderBootScript />
        <OfferSeenScript />
        <JsonLd data={organizationJsonLd()} />
      </head>
      <body>
        <DocumentNavigationHandler />
        <GoogleTag />
        <SitePreloader />
        <SocialOffer />
        <SmoothScroll />
        {children}
        <DeferredChrome />
      </body>
    </html>
  );
}
