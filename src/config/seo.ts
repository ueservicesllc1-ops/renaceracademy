import type { Metadata } from "next";
import { BRAND } from "./brand";

export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://renacermusicacademy.example";

export function buildPageMetadata({
  title,
  description,
  path,
  keywords = [],
  image = "/images/hero-conservatory.jpg",
}: {
  title: string;
  description: string;
  path: string;
  keywords?: string[];
  image?: string;
}): Metadata {
  const canonicalUrl = `${SITE_URL}${path}`;
  const fullTitle = `${title} | ${BRAND.name}`;

  return {
    title,
    description,
    keywords: [
      "RENACER MUSIC ACADEMY",
      "music academy New Jersey",
      "academia de música New Jersey",
      "Christian music education",
      "educación musical cristiana",
      "online music classes",
      "clases de música online",
      ...keywords,
    ],
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      type: "website",
      locale: "es_US",
      alternateLocale: ["en_US"],
      url: canonicalUrl,
      siteName: BRAND.name,
      title: fullTitle,
      description,
      images: [
        {
          url: `${SITE_URL}${image}`,
          width: 1200,
          height: 630,
          alt: `${BRAND.name} — ${title}`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: [`${SITE_URL}${image}`],
    },
  };
}
