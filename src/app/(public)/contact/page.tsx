import { buildPageMetadata } from "@/config/seo";
import { ContactPageView } from "@/components/public/ContactPageView";

export const metadata = buildPageMetadata({
  title: "Contacto",
  description:
    "Comunícate con RENACER MUSIC ACADEMY en New Jersey para consultas sobre programas académicos, admisiones, educación online, matrícula o postulación docente.",
  path: "/contact",
});

export default function ContactPage() {
  return <ContactPageView />;
}
