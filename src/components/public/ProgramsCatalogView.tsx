"use client";

import Link from "next/link";
import { useLanguage } from "@/i18n/LanguageContext";
import { getAllLocalizedPrograms } from "@/i18n/programs-content";
import { ProgramCard } from "@/components/public/ProgramCard";
import { Alert, PageHeader } from "@/components/ui";

export function ProgramsCatalogView() {
  const { locale, t } = useLanguage();
  const programs = getAllLocalizedPrograms(locale);

  return (
    <div>
      <PageHeader
        eyebrow={t.home.programs.eyebrow}
        title={t.home.programs.title}
        description={t.home.programs.description}
        breadcrumbs={[
          { label: t.common.home, href: "/" },
          { label: t.common.programs },
        ]}
        actions={
          <Link
            href="/admissions"
            className="inline-flex h-10 items-center justify-center rounded-[2px] bg-charcoal px-5 text-xs font-semibold uppercase tracking-[0.12em] text-white hover:bg-deep-black"
          >
            {t.common.applyNow}
          </Link>
        }
      />

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-8">
        <Alert variant="info">
          {t.home.integrated.description} {t.home.integrated.note}
        </Alert>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {programs.map((program, idx) => (
            <ProgramCard key={program.slug} program={program} index={idx} />
          ))}
        </div>
      </section>
    </div>
  );
}
