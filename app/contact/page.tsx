import type { Metadata } from "next";
import { ContactPage } from "../components/contact-page";

export const metadata: Metadata = {
  title: "Contact us",
  description: "Talk to the Wings & Wheels travel team about leisure, corporate and group journeys from the UAE.",
  alternates: { canonical: "/contact" },
  openGraph: { url: "/contact" },
};

export default function Contact() {
  return <ContactPage />;
}
