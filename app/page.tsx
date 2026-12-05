import type { Metadata } from "next";
import HomePage from "./components/home-page";
import { JsonLd } from "./components/json-ld";
import { faqs } from "./components/faqs";
import { DEFAULT_DESCRIPTION, SITE_NAME, SITE_URL, faqPageJsonLd } from "../lib/site";

export const metadata: Metadata = {
  title: {
    absolute: `${SITE_NAME} | Corporate, Leisure & Group Travel from Dubai`,
  },
  description: DEFAULT_DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: {
    url: SITE_URL,
  },
};

export default function Home() {
  return <>
    <JsonLd data={faqPageJsonLd(faqs)} />
    <HomePage />
  </>;
}
