import { buildPageMetadata } from "@/config/seo";
import { TuitionPageView } from "@/components/public/TuitionPageView";

export const metadata = buildPageMetadata({
  title: "Matrícula y Costos",
  description:
    "Estructura propuesta de matrícula anual ($50) y mensualidades sugeridas de RENACER MUSIC ACADEMY en New Jersey y modalidad online. Tarifas preliminares sujetas a confirmación.",
  path: "/tuition",
});

export default function TuitionPage() {
  return <TuitionPageView />;
}
