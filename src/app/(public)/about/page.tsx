import { buildPageMetadata } from "@/config/seo";
import { AboutPageView } from "@/components/public/AboutPageView";

export const metadata = buildPageMetadata({
  title: "Nosotros — Identidad, Misión y Valores",
  description:
    "Conoce la misión, visión, filosofía educativa y valores cristianos de RENACER MUSIC ACADEMY, academia privada independiente de música en New Jersey y online.",
  path: "/about",
});

export default function AboutPage() {
  return <AboutPageView />;
}
