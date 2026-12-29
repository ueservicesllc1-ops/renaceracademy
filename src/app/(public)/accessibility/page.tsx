import { buildPageMetadata } from "@/config/seo";
import { LegalPageView } from "@/components/public/LegalPageView";

export const metadata = buildPageMetadata({
  title: "Declaración de Accesibilidad",
  description:
    "Compromiso de accesibilidad web y adaptaciones educativas de RENACER MUSIC ACADEMY.",
  path: "/accessibility",
});

export default function AccessibilityPage() {
  return <LegalPageView docKey="accessibility" />;
}
