import { buildPageMetadata } from "@/config/seo";
import { AuthPageView } from "@/components/public/AuthPageView";

export const metadata = buildPageMetadata({
  title: "Registro de Cuenta",
  description:
    "Crea tu cuenta académica en RENACER MUSIC ACADEMY para estudiantes y familias.",
  path: "/register",
});

export default function RegisterPage() {
  return <AuthPageView mode="register" />;
}
