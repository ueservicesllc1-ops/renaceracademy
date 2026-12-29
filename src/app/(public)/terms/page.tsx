import { buildPageMetadata } from "@/config/seo";
import { LegalPageView } from "@/components/public/LegalPageView";

export const metadata = buildPageMetadata({
  title: "Términos y Condiciones",
  description:
    "Términos de inscripción, mensualidades, asistencia, clases de recuperación y convivencia de RENACER MUSIC ACADEMY.",
  path: "/terms",
});

export default function TermsPage() {
  return <LegalPageView docKey="terms" />;
}
