import type { Metadata } from "next";
import ServicesPage from "../components/services-page";

export const metadata: Metadata = {
  title: "Travel Services",
  description: "Flights, hotels, visas, transfers, holidays and travel support, coordinated by Wings & Wheels around one journey, from Dubai to Africa and worldwide.",
  alternates: { canonical: "/travel-services" },
  openGraph: { url: "/travel-services" },
};

export default function TravelServices() {
  return <ServicesPage />;
}
