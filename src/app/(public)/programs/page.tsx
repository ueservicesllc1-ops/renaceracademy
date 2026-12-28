import { buildPageMetadata } from "@/config/seo";
import { ProgramsCatalogView } from "@/components/public/ProgramsCatalogView";

export const metadata = buildPageMetadata({
  title: "Programas Académicos",
  description:
    "Explora los seis programas académicos oficiales de RENACER MUSIC ACADEMY en New Jersey y online: Piano y Teclado, Guitarra, Bajo Eléctrico, Batería y Percusión, Canto y Producción Musical.",
  path: "/programs",
});

export default function ProgramsPage() {
  return <ProgramsCatalogView />;
}
