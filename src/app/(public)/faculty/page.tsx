import { buildPageMetadata } from "@/config/seo";
import { FacultyPageView } from "@/components/public/FacultyPageView";

export const metadata = buildPageMetadata({
  title: "Docentes — Directorio Académico",
  description:
    "Directorio docente de RENACER MUSIC ACADEMY en New Jersey y modalidad online. Convocatoria abierta para educadores musicales calificados.",
  path: "/faculty",
});

export default function FacultyPage() {
  return <FacultyPageView />;
}
