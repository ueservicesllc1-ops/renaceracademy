import { buildPageMetadata } from "@/config/seo";
import { LegalPageView } from "@/components/public/LegalPageView";

export const metadata = buildPageMetadata({
  title: "Política de Privacidad",
  description:
    "Política de privacidad y protección de datos de estudiantes, familias y menores de RENACER MUSIC ACADEMY.",
  path: "/privacy",
});

export default function PrivacyPage() {
  return <LegalPageView docKey="privacy" />;
}
