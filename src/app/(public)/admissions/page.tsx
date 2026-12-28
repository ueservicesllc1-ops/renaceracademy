import { buildPageMetadata } from "@/config/seo";
import { AdmissionsPageView } from "@/components/public/AdmissionsPageView";

export const metadata = buildPageMetadata({
  title: "Admisiones e Inscripción",
  description:
    "Conoce los requisitos, pasos de admisión, modalidades presencial y online, y formulario de solicitud de RENACER MUSIC ACADEMY en New Jersey.",
  path: "/admissions",
});

export default function AdmissionsPage() {
  return <AdmissionsPageView />;
}
