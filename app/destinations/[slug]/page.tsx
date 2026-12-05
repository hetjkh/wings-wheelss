import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { destinationGuides } from "../../components/destination-guides";
import { DestinationDetailPage } from "../../components/destination-detail-page";
import { JsonLd } from "../../components/json-ld";
import { breadcrumbJsonLd, DEFAULT_OG_IMAGE } from "../../../lib/site";

export function generateStaticParams() {
  return destinationGuides.map(guide => ({ slug: guide.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const guide = destinationGuides.find(item => item.slug === slug);
  if (!guide) notFound();
  const url = `/destinations/${guide.slug}`;
  const description = `${guide.line} Explore ${guide.name} with travel ideas, trip lengths, regional combinations and a journey planned around you.`;
  return {
    title: `${guide.name} Journeys`,
    description,
    alternates: { canonical: url },
    openGraph: {
      title: `${guide.name} Journeys | Wings & Wheels Travel and Tourism`,
      description,
      url,
      images: [
        {
          url: guide.photo || DEFAULT_OG_IMAGE,
          alt: guide.alt || `${guide.name} travel with Wings & Wheels`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: `${guide.name} Journeys`,
      description,
      images: [guide.photo || DEFAULT_OG_IMAGE],
    },
  };
}

export default async function Destination({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const guide = destinationGuides.find(item => item.slug === slug);
  if (!guide) notFound();
  return <>
    <JsonLd data={breadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Destinations", path: "/destinations" },
      { name: guide.name, path: `/destinations/${guide.slug}` },
    ])} />
    <DestinationDetailPage guide={guide} />
  </>;
}
