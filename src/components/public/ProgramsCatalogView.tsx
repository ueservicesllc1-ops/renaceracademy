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

        {/* Highlighted Music Kids Initiation Track ($75/mo) */}
        <div className="border-2 border-[#0A0A0A] bg-[#0A0A0A] p-8 text-white sm:p-10">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#E50914]">
                {locale === "es"
                  ? "INICIACIÓN INFANTIL · $75 / MES"
                  : "CHILDREN'S INITIATION · $75 / MONTH"}
              </p>
              <h2 className="mt-2 font-sans text-2xl font-extrabold uppercase tracking-tight text-white sm:text-3xl">
                Music Kids (5 – 9 {locale === "es" ? "años" : "years"})
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-white/80">
                {locale === "es"
                  ? "Programa diseñado especialmente para niños pequeños: sentido rítmico, afinación y canto lúdico, reconocimiento auditivo, coordinación motriz y exploración guiada de piano, percusión y guitarra antes de pasar a un instrumento formal."
                  : "Specially crafted for young children: rhythmic feel, playful singing and pitch awareness, ear games, motor coordination, and guided exploration of piano, percussion, and guitar before entering a formal instrument track."}
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Link
                href="/admissions/apply"
                className="inline-flex h-11 items-center justify-center rounded-[2px] bg-[#E50914] px-7 text-xs font-bold uppercase tracking-[0.14em] text-white transition-colors hover:bg-[#C40812]"
              >
                {locale === "es" ? "Postular a Music Kids" : "Apply for Music Kids"}
              </Link>
              <Link
                href="/tuition"
                className="inline-flex h-11 items-center justify-center rounded-[2px] border border-white/30 px-6 text-xs font-bold uppercase tracking-[0.14em] text-white transition-colors hover:border-white"
              >
                {t.common.tuition}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
