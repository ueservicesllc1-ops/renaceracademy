import { buildPageMetadata } from "@/config/seo";
import { AuthPageView } from "@/components/public/AuthPageView";

export const metadata = buildPageMetadata({
  title: "Iniciar Sesión",
  description:
    "Acceso a la plataforma académica de RENACER MUSIC ACADEMY para estudiantes, docentes, padres y administración.",
  path: "/login",
});

export default function LoginPage() {
  return <AuthPageView mode="login" />;
}
