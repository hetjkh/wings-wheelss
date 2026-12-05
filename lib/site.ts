import { office } from "../app/components/data";

/** Production site origin — used for metadataBase, sitemap, robots, and JSON-LD. */
export const SITE_URL = "https://wwtravels.net";

export const SITE_NAME = "Wings & Wheels Travel and Tourism";

export const SITE_TAGLINE =
  "Corporate, leisure and group travel from Dubai to Africa and worldwide.";

export const DEFAULT_DESCRIPTION =
  "Wings & Wheels Travel and Tourism coordinates flights, hotels, visas, transfers and on-ground support for business, leisure and group travellers from Dubai to Africa and worldwide.";

export const DEFAULT_OG_IMAGE = "/og-default.jpg";

export function absoluteUrl(path = "/") {
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${SITE_URL}${normalized === "/" ? "" : normalized}`;
}

export const organizationSameAs = office.socials.map(social => social.href);

export function organizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": ["TravelAgency", "LocalBusiness"],
    "@id": `${SITE_URL}/#organization`,
    name: SITE_NAME,
    legalName: office.company,
    url: SITE_URL,
    logo: absoluteUrl("/logo-transparent.png"),
    image: absoluteUrl(DEFAULT_OG_IMAGE),
    description: DEFAULT_DESCRIPTION,
    email: office.email,
    telephone: office.phones.map(phone => phone.label),
    address: {
      "@type": "PostalAddress",
      streetAddress: `${office.address[0]}, ${office.address[1]}`,
      addressLocality: "Dubai",
      addressRegion: "Dubai",
      addressCountry: "AE",
    },
    geo: {
      "@type": "GeoCoordinates",
      // Al Khaimah Building, Port Saeed, Deira
      latitude: 25.2542,
      longitude: 55.3315,
    },
    openingHoursSpecification: {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
      opens: "09:00",
      closes: "19:00",
    },
    priceRange: "$$",
    areaServed: [
      { "@type": "AdministrativeArea", name: "United Arab Emirates" },
      { "@type": "Continent", name: "Africa" },
      { "@type": "Place", name: "Worldwide" },
    ],
    sameAs: organizationSameAs,
    contactPoint: [
      {
        "@type": "ContactPoint",
        telephone: office.phones[0].label,
        contactType: "reservations",
        areaServed: ["AE", "Worldwide"],
        availableLanguage: ["English", "Arabic"],
      },
    ],
  };
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function faqPageJsonLd(faqs: { question: string; answer: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map(faq => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };
}

export function blogPostingJsonLd(post: {
  title: string;
  excerpt: string;
  slug: string;
  image: string;
  dateTime: string;
  category: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.excerpt,
    image: [absoluteUrl(post.image)],
    datePublished: post.dateTime,
    dateModified: post.dateTime,
    author: {
      "@type": "Organization",
      name: SITE_NAME,
      url: SITE_URL,
    },
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      logo: {
        "@type": "ImageObject",
        url: absoluteUrl("/logo-transparent.png"),
      },
    },
    mainEntityOfPage: absoluteUrl(`/blog/${post.slug}`),
    articleSection: post.category,
    inLanguage: "en",
  };
}
