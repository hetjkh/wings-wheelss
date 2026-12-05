import type { Metadata } from "next";
import { AboutPage } from "../components/about-page";
import { JsonLd } from "../components/json-ld";
import { breadcrumbJsonLd } from "../../lib/site";

export const metadata: Metadata = {
  title: "About Us",
  description:
    "Our story, our team and how Wings & Wheels coordinates corporate, leisure and group travel from Dubai to Africa and worldwide since 2013.",
  alternates: { canonical: "/about" },
  openGraph: {
    title: "About Us | Wings & Wheels Travel and Tourism",
    description:
      "Our story, our team and how Wings & Wheels coordinates corporate, leisure and group travel from Dubai to Africa and worldwide since 2013.",
    url: "/about",
  },
};

export default function About() {
  return <>
    <JsonLd data={breadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "About Us", path: "/about" },
    ])} />
    <AboutPage />
  </>;
}
