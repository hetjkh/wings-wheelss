import type { Metadata } from "next";
import FranchisePage from "../components/franchise-page";

export const metadata: Metadata = {
  title: "Franchise Opportunities",
  description: "Local ambition. International opportunity. Wings & Wheels is inviting conversations with prospective franchise partners in Saudi Arabia, Egypt and Morocco.",
  alternates: { canonical: "/franchise" },
  openGraph: { url: "/franchise" },
};

export default function Franchise() {
  return <FranchisePage />;
}
