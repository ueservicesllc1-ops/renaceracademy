"use client";

import Link from "next/link";
import { ArrowLeft, CheckCircle2, Laptop, MapPin } from "lucide-react";
import { ACADEMY_MEDIA, type ProgramMediaSlug } from "@/config/media";
import { useLanguage } from "@/i18n/LanguageContext";
import { getLocalizedProgram } from "@/i18n/programs-content";
import { Alert, Badge, Breadcrumbs, Card, SectionHeader } from "@/components/ui";

export function ProgramDetailView({ slug }: { slug: ProgramMediaSlug }) {
  const { locale, t } = useLanguage();
  const program = getLocalizedProgram(slug, locale);

  if (!program) return null;
  const media = ACADEMY_MEDIA.programs[slug];

  return (
    <div>
      {/* 1. Professional Hero Section */}
      <section className="border-b border-charcoal bg-deep-black text-ivory">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <Breadcrumbs
            className="mb-6 [&_a]:text-ivory/65 [&_a:hover]:text-white [&_span]:text-ivory"
            items={[
              { label: t.common.home, href: "/" },
              { label: t.common.programs, href: "/programs" },
              { label: program.name },
            ]}
          />

          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <p className="text-eyebrow text-gold mb-3">
                {t.programDetail.heroEyebrow} · {program.department}
              </p>
              <h1 className="text-display-xl text-white">{program.name}</h1>
              <p className="mt-4 max-w-2xl text-base leading-relaxed text-ivory/80 sm:text-lg">
                {program.shortDescription}
              </p>

              <div className="mt-6 flex flex-wrap gap-2">
                <Badge variant="gold">$100 / {locale === "es" ? "mes" : "month"}</Badge>
                <Badge variant="dark" className="border-ivory/25">
                  {t.common.inPerson} · Paterson, NJ
                </Badge>
                <Badge variant="dark" className="border-ivory/25">
                  {t.common.online}
                </Badge>
                <Badge variant="dark" className="border-ivory/25">
                  {program.audience}
                </Badge>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  href="/admissions/apply"
                  className="inline-flex h-12 items-center justify-center rounded-[2px] border border-[#E50914] bg-[#E50914] px-7 text-xs font-semibold uppercase tracking-[0.14em] text-white transition-colors hover:bg-[#C40812]"
                >
                  {t.programDetail.applyCta}
                </Link>
                <Link
                  href="/tuition"
                  className="inline-flex h-12 items-center justify-center rounded-[2px] border border-ivory/35 px-6 text-xs font-semibold uppercase tracking-[0.14em] text-white transition-colors hover:border-white hover:bg-white/10"
                >
                  {t.common.tuition}
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="overflow-hidden rounded-[2px] border border-charcoal bg-charcoal">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={media.src}
                  alt={media.alt[locale]}
                  className="aspect-[4/3] w-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 space-y-16">
        {/* 2. Program Introduction + 3. Objectives + 4. Skills */}
        <section className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-12">
            <Card padding="lg">
              <p className="text-eyebrow text-gold mb-2">
                {t.programDetail.introTitle}
              </p>
              <p className="max-w-4xl text-base leading-relaxed text-charcoal/90">
                {program.introduction}
              </p>
            </Card>
          </div>

          <div className="lg:col-span-6">
            <Card padding="lg" className="h-full">
              <h2 className="font-display text-2xl font-medium text-charcoal">
                {t.programDetail.objectivesTitle}
              </h2>
              <ul className="mt-5 space-y-3.5 text-sm text-charcoal/90">
                {program.objectives.map((obj) => (
                  <li key={obj} className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                    <span>{obj}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>

          <div className="lg:col-span-6">
            <Card padding="lg" className="h-full">
              <h2 className="font-display text-2xl font-medium text-charcoal">
                {t.programDetail.skillsTitle}
              </h2>
              <ul className="mt-5 space-y-3.5 text-sm text-charcoal/90">
                {program.skills.map((skill) => (
                  <li key={skill} className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-charcoal" />
                    <span>{skill}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </section>

        {/* 5. Academic Curriculum Overview */}
        <section>
          <SectionHeader
            eyebrow={program.department}
            title={t.programDetail.curriculumTitle}
          />
          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {program.curriculumModules.map((mod, idx) => (
              <div
                key={mod.title}
                className="border-t-2 border-gold bg-white p-6 border-x border-b border-x-border-gray border-b-border-gray"
              >
                <span className="font-display text-2xl text-gold">
                  0{idx + 1}
                </span>
                <h3 className="mt-2 font-display text-xl font-medium text-charcoal">
                  {mod.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-neutral-gray">
                  {mod.detail}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* 6. Integrated Music Theory + 7. Methodology */}
        <section className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <Card padding="lg" className="h-full">
              <p className="text-eyebrow text-gold mb-2">
                {t.home.integrated.eyebrow}
              </p>
              <h2 className="font-display text-2xl font-medium text-charcoal">
                {t.programDetail.integratedTheoryTitle}
              </h2>
              <p className="mt-2 text-sm text-neutral-gray">
                {t.programDetail.integratedTheoryNote}
              </p>
              <ul className="mt-5 space-y-3 text-sm text-charcoal/90">
                {program.integratedTheory.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>

          <div className="lg:col-span-5">
            <Card variant="ivory" padding="lg" className="h-full">
              <p className="text-eyebrow text-gold mb-2">
                {t.programDetail.methodologyTitle}
              </p>
              <h2 className="font-display text-2xl font-medium text-charcoal">
                {program.name}
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-charcoal/85">
                {program.methodology}
              </p>
              <Alert variant="info" className="mt-6">
                {t.programDetail.levelsNote}
              </Alert>
            </Card>
          </div>
        </section>

        {/* 8. Academic Levels */}
        <section>
          <SectionHeader
            eyebrow={t.home.levels.eyebrow}
            title={t.programDetail.levelsTitle}
            description={t.home.levels.description}
          />
          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {t.home.levels.items.map((level) => (
              <Card key={level.code} padding="md">
                <span className="font-display text-2xl text-gold">
                  {level.code}
                </span>
                <h3 className="mt-2 font-display text-lg font-medium text-charcoal">
                  {level.name}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-neutral-gray">
                  {level.description}
                </p>
              </Card>
            ))}
          </div>
        </section>

        {/* 9. Modalities + 10. Ideal Student Profile */}
        <section className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-4">
            <h2 className="font-display text-2xl font-medium text-charcoal">
              {t.programDetail.modalitiesTitle}
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Card padding="md">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#E50914]">
                  <MapPin className="h-4 w-4" />
                  <span>{t.common.inPerson} · Paterson, NJ</span>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-neutral-gray">
                  {program.inPersonDetails}
                </p>
                <p className="mt-2 text-xs font-medium text-charcoal">
                  Iglesia Nuevo Nacimiento &apos;New Birth&apos; · 316 Totowa Ave, Paterson, NJ 07502
                </p>
              </Card>
              <Card padding="md">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-gold">
                  <Laptop className="h-4 w-4" />
                  <span>{t.common.online}</span>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-neutral-gray">
                  {program.onlineDetails}
                </p>
              </Card>
            </div>
          </div>

          <div className="lg:col-span-5">
            <Card variant="ivory" padding="md" className="h-full">
              <h2 className="font-display text-2xl font-medium text-charcoal">
                {t.programDetail.idealStudentTitle}
              </h2>
              <ul className="mt-4 space-y-3 text-sm text-charcoal/90">
                {program.idealStudent.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </section>

        {/* 11. Program FAQs */}
        <section>
          <SectionHeader title={t.programDetail.faqTitle} />
          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
            {program.faqs.map((faq) => (
              <Card key={faq.q} padding="md">
                <h3 className="font-display text-xl font-medium text-charcoal">
                  {faq.q}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-neutral-gray">
                  {faq.a}
                </p>
              </Card>
            ))}
          </div>
        </section>

        {/* 12. Enrollment CTA */}
        <section className="rounded-[2px] bg-charcoal p-8 text-ivory sm:p-12">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <p className="text-eyebrow text-gold mb-2">{program.name}</p>
              <h2 className="font-display text-3xl font-medium text-white">
                {t.programDetail.ctaTitle}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ivory/75">
                {t.programDetail.ctaSubtitle}
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Link
                href="/admissions/apply"
                className="inline-flex h-11 items-center justify-center rounded-[2px] border border-[#E50914] bg-[#E50914] px-7 text-xs font-semibold uppercase tracking-[0.14em] text-white hover:bg-[#C40812]"
              >
                {t.common.applyNow}
              </Link>
              <Link
                href="/contact"
                className="inline-flex h-11 items-center justify-center rounded-[2px] border border-ivory/35 px-6 text-xs font-semibold uppercase tracking-[0.14em] text-white hover:border-white hover:bg-white/10"
              >
                {t.common.contactAdmissions}
              </Link>
            </div>
          </div>
        </section>

        <div>
          <Link
            href="/programs"
            className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-charcoal hover:text-gold"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{t.programDetail.backToPrograms}</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
