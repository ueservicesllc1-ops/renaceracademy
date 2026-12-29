import type { Metadata, Viewport } from "next";
import { BRAND } from "@/config/brand";
import { SITE_URL } from "@/config/seo";
import { NotificationProvider } from "@/components/ui/NotificationToast";
import { LanguageProvider } from "@/i18n/LanguageContext";
import { StructuredData } from "@/components/seo/StructuredData";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0A0A0A",
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${BRAND.name} — ${BRAND.tagline.es}`,
    template: `%s | ${BRAND.name}`,
  },
  description:
    "RENACER MUSIC ACADEMY — Academia privada independiente en New Jersey, Estados Unidos, especializada en educación musical cristiana presencial y online en español e inglés.",
  icons: {
    icon: "/brand/favicon.svg",
  },
  openGraph: {
    type: "website",
    siteName: BRAND.name,
    locale: "es_US",
    alternateLocale: ["en_US"],
    images: [
      {
        url: "/images/hero-conservatory.jpg",
        width: 1200,
        height: 630,
        alt: `${BRAND.name} — ${BRAND.tagline.en}`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
  },
};

const ORGANIZATION_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "MusicSchool",
  name: BRAND.name,
  description:
    "Independent private music academy in New Jersey, United States specializing in Christian music education through hybrid in-person and online programs in Spanish and English.",
  url: SITE_URL,
  areaServed: [
    { "@type": "State", name: "New Jersey" },
    { "@type": "Country", name: "United States" },
  ],
  availableLanguage: ["Spanish", "English"],
  knowsAbout: [
    "Piano and Keyboard",
    "Acoustic and Electric Guitar",
    "Electric Bass",
    "Drums and Percussion",
    "Singing and Vocal Training",
    "Music Production",
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" data-scroll-behavior="smooth">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
        />
        <StructuredData data={ORGANIZATION_SCHEMA} />
      </head>
      <body className="min-h-screen bg-ivory text-charcoal antialiased">
        <LanguageProvider>
          <NotificationProvider>{children}</NotificationProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
