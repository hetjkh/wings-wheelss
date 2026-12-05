import type { Metadata } from "next";
import PartnershipPage from "../components/partnership-page";

export const metadata: Metadata = {
  title: "Corporate Partnerships",
  description: "Not just corporate travel. A corporate travel partnership: preferred rates, partner benefits and a dedicated account manager, arranged around how your company travels.",
  alternates: { canonical: "/corporate-partnerships" },
  openGraph: { url: "/corporate-partnerships" },
};

export default function CorporatePartnerships() {
  return <PartnershipPage />;
}
