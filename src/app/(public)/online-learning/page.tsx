import { buildPageMetadata } from "@/config/seo";
import { OnlineLearningPageView } from "@/components/public/OnlineLearningPageView";

export const metadata = buildPageMetadata({
  title: "Educación Online — RENACER MUSIC CAMPUS",
  description:
    "Aprende música online con RENACER MUSIC ACADEMY: clases en vivo, lecciones grabadas, recursos digitales y el futuro RENACER MUSIC CAMPUS en español e inglés.",
  path: "/online-learning",
});

export default function OnlineLearningPage() {
  return <OnlineLearningPageView />;
}
