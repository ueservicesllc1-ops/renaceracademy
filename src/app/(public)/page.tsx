import { buildPageMetadata } from "@/config/seo";
import { HomePageView } from "@/components/public/HomePageView";

export const metadata = buildPageMetadata({
  title: "Formación Musical con Excelencia y Propósito",
  description:
    "RENACER MUSIC ACADEMY en New Jersey, Estados Unidos: educación musical cristiana presencial y online en español e inglés. Programas oficiales de Piano, Guitarra, Bajo Eléctrico, Batería, Canto y Producción Musical.",
  path: "/",
  keywords: [
    "piano classes New Jersey",
    "guitar lessons New Jersey",
    "vocal training",
    "music production academy",
  ],
});

export default function HomePage() {
  return <HomePageView />;
}
