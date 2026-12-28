"use client";

import { BrandLogo } from "@/components/brand/BrandLogo";
import { AuthFormDemo } from "@/components/public/AuthFormDemo";
import { Card } from "@/components/ui";
import { useLanguage } from "@/i18n/LanguageContext";

export function AuthPageView({ mode }: { mode: "login" | "register" }) {
  const { t } = useLanguage();
  const isRegister = mode === "register";

  return (
    <section className="mx-auto max-w-md px-4 py-16 sm:px-6 lg:py-24">
      <div className="mb-8 flex flex-col items-center text-center">
        <BrandLogo variant="secondary" size="md" />
        <h1 className="mt-6 font-display text-3xl font-medium text-charcoal">
          {isRegister ? t.auth.registerTitle : t.auth.loginTitle}
        </h1>
        <p className="mt-1.5 text-sm text-neutral-gray">
          {isRegister ? t.auth.registerSubtitle : t.auth.loginSubtitle}
        </p>
      </div>

      <Card padding="lg">
        <AuthFormDemo mode={mode} />
      </Card>
    </section>
  );
}
