"use client";

import Link from "next/link";
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  GraduationCap,
  HeartHandshake,
  Laptop,
  MapPin,
  Music,
  Sparkles,
  Users,
} from "lucide-react";
import { ACADEMY_MEDIA } from "@/config/media";
import { useLanguage } from "@/i18n/LanguageContext";
import { getAllLocalizedPrograms } from "@/i18n/programs-content";
import { ProgramCard } from "@/components/public/ProgramCard";
import { TestimonialsSection } from "@/components/public/TestimonialsSection";
import { Alert, Badge, Card, SectionHeader } from "@/components/ui";

const INTRO_ICONS = [BookOpen, Users, Award, Music, HeartHandshake, Compass];

export function HomePageView() {
  const { locale, t } = useLanguage();
  const programs = getAllLocalizedPrograms(locale);

  return (
    <div>
      {/* B. Hero Section */}
      <section className="relative overflow-hidden bg-deep-black text-ivory">
        <div className="absolute inset-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={ACADEMY_MEDIA.hero.src}
            alt={ACADEMY_MEDIA.hero.alt[locale]}
            className="h-full w-full object-cover object-center opacity-50"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-deep-black/92 via-deep-black/72 to-deep-black/35"
          />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 py-24 sm:px-6 sm:py-32 lg:px-8 lg:py-38">
          <div className="max-w-2xl">
            <p className="text-eyebrow text-gold mb-4">{t.home.hero.eyebrow}</p>
            <h1 className="text-display-xl text-white">
              {t.home.hero.headline}
            </h1>
            <p className="mt-4 font-display text-lg italic text-gold/95">
              {t.home.hero.secondaryTagline}
            </p>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-ivory/85 sm:text-lg">
              {t.home.hero.subtitle}
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-4">
              <Link
                href="/programs"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-[2px] border border-gold bg-gold px-7 text-xs font-semibold uppercase tracking-[0.14em] text-deep-black transition-colors hover:bg-gold-hover hover:border-gold-hover"
              >
                <span>{t.home.hero.primaryCta}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/admissions"
                className="inline-flex h-12 items-center justify-center rounded-[2px] border border-ivory/45 bg-transparent px-7 text-xs font-semibold uppercase tracking-[0.14em] text-white transition-colors hover:border-white hover:bg-white/10"
              >
                {t.home.hero.secondaryCta}
              </Link>
            </div>

            <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-ivory/20 pt-5 text-xs text-ivory/70">
              <span>{t.common.christianSpecialty}</span>
              <span>•</span>
              <span>{t.common.audiences}</span>
              <span>•</span>
              <span>
                {t.common.inPerson} &amp; {t.common.online}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* C. Institutional Introduction */}
      <section className="border-b border-border-gray bg-white py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeader
            eyebrow={t.home.intro.eyebrow}
            title={t.home.intro.title}
            description={t.home.intro.description}
          />

          <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {t.home.intro.pillars.map((pillar, idx) => {
              const Icon = INTRO_ICONS[idx % INTRO_ICONS.length];
              return (
                <Card key={pillar.title} variant="ivory" padding="md">
                  <div className="flex h-10 w-10 items-center justify-center rounded-[2px] border border-border-gray bg-white text-gold">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 font-display text-xl font-medium text-charcoal">
                    {pillar.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-neutral-gray">
                    {pillar.description}
                  </p>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* D. Academic Programs (6 Official Image Cards) */}
      <section className="border-b border-border-gray bg-ivory py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeader
            eyebrow={t.home.programs.eyebrow}
            title={t.home.programs.title}
            description={t.home.programs.description}
            action={
              <Link
                href="/programs"
                className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-charcoal transition-colors hover:text-gold"
              >
                <span>{t.common.allPrograms}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />

          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {programs.map((program, idx) => (
              <ProgramCard key={program.slug} program={program} index={idx} />
            ))}
          </div>
        </div>
      </section>

      {/* E. Integrated Music Education */}
      <section className="border-b border-border-gray bg-white py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeader
            eyebrow={t.home.integrated.eyebrow}
            title={t.home.integrated.title}
            description={t.home.integrated.description}
          />

          <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {t.home.integrated.subjects.map((subject, idx) => (
              <div
                key={subject.title}
                className="border-t-2 border-gold bg-ivory/65 p-6"
              >
                <span className="font-display text-2xl text-gold">
                  0{idx + 1}
                </span>
                <h3 className="mt-2 font-display text-xl font-medium text-charcoal">
                  {subject.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-neutral-gray">
                  {subject.description}
                </p>
              </div>
            ))}
          </div>

          <Alert variant="info" className="mt-8">
            {t.home.integrated.note}
          </Alert>
        </div>
      </section>

      {/* F. Hybrid Education */}
      <section className="border-b border-border-gray bg-ivory py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeader
            eyebrow={t.home.hybrid.eyebrow}
            title={t.home.hybrid.title}
            description={t.home.hybrid.description}
          />

          <div className="mt-12 grid grid-cols-1 gap-8 lg:grid-cols-2">
            {/* In-Person Card */}
            <Card padding="none" className="overflow-hidden flex flex-col">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={ACADEMY_MEDIA.inPersonStudio.src}
                alt={ACADEMY_MEDIA.inPersonStudio.alt[locale]}
                loading="lazy"
                className="aspect-[16/10] w-full object-cover"
              />
              <div className="flex flex-1 flex-col justify-between p-6 sm:p-8">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-gold">
                      <MapPin className="h-4 w-4" />
                      <span>{t.common.location}</span>
                    </span>
                    <Badge variant="default">{t.common.inPerson}</Badge>
                  </div>
                  <h3 className="mt-3 font-display text-2xl font-medium text-charcoal">
                    {t.home.hybrid.inPersonTitle}
                  </h3>
                  <ul className="mt-5 space-y-2.5 text-sm text-charcoal/85">
                    {t.home.hybrid.inPersonItems.map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-7 pt-5 border-t border-border-gray">
                  <Link
                    href="/admissions"
                    className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-charcoal hover:text-gold transition-colors"
                  >
                    <span>{t.home.hybrid.inPersonCta}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </Card>

            {/* Online Card */}
            <Card padding="none" className="overflow-hidden flex flex-col">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={ACADEMY_MEDIA.onlineStudio.src}
                alt={ACADEMY_MEDIA.onlineStudio.alt[locale]}
                loading="lazy"
                className="aspect-[16/10] w-full object-cover"
              />
              <div className="flex flex-1 flex-col justify-between p-6 sm:p-8">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-gold">
                      <Laptop className="h-4 w-4" />
                      <span>RENACER MUSIC CAMPUS</span>
                    </span>
                    <Badge variant="gold">{t.common.online}</Badge>
                  </div>
                  <h3 className="mt-3 font-display text-2xl font-medium text-charcoal">
                    {t.home.hybrid.onlineTitle}
                  </h3>
                  <ul className="mt-5 space-y-2.5 text-sm text-charcoal/85">
                    {t.home.hybrid.onlineItems.map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-7 pt-5 border-t border-border-gray">
                  <Link
                    href="/online-learning"
                    className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-charcoal hover:text-gold transition-colors"
                  >
                    <span>{t.home.hybrid.onlineCta}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </section>

      {/* G. Academic Levels */}
      <section className="border-b border-border-gray bg-white py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeader
            eyebrow={t.home.levels.eyebrow}
            title={t.home.levels.title}
            description={t.home.levels.description}
          />

          <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-5">
            {t.home.levels.items.map((level) => (
              <Card key={level.code} variant="ivory" padding="md">
                <span className="font-display text-3xl font-medium text-gold">
                  {level.code}
                </span>
                <h3 className="mt-3 font-display text-xl font-medium text-charcoal">
                  {level.name}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-neutral-gray">
                  {level.description}
                </p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* H. Faculty Section (Institutional Educator Invitation — No Fake Teachers) */}
      <section className="border-b border-border-gray bg-ivory py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeader
            eyebrow={t.home.faculty.eyebrow}
            title={t.home.faculty.title}
            description={t.home.faculty.description}
          />

          <Card padding="lg" className="mt-10 border-gold/50">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-2xl">
                <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-gold mb-2">
                  <GraduationCap className="h-4 w-4" />
                  <span>{t.common.faculty}</span>
                </div>
                <h3 className="font-display text-2xl font-medium text-charcoal">
                  {t.home.faculty.recruitmentTitle}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-neutral-gray">
                  {t.home.faculty.recruitmentBody}
                </p>
              </div>
              <div className="shrink-0">
                <Link
                  href="/faculty"
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-[2px] bg-charcoal px-6 text-xs font-semibold uppercase tracking-[0.12em] text-white transition-colors hover:bg-deep-black"
                >
                  <span>{t.home.faculty.recruitmentCta}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </Card>
        </div>
      </section>

      {/* I. Student Experience */}
      <section className="border-b border-border-gray bg-white py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeader
            eyebrow={t.home.experience.eyebrow}
            title={t.home.experience.title}
            description={t.home.experience.description}
          />

          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {t.home.experience.items.map((item) => (
              <div
                key={item}
                className="flex items-start gap-3 rounded-[2px] border border-border-gray bg-ivory/60 p-5"
              >
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                <span className="text-sm font-medium text-charcoal leading-snug">
                  {item}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* K. Reusable Testimonials Component (hidden when no real testimonials exist) */}
      <TestimonialsSection testimonials={[]} />

      {/* J. Admissions CTA */}
      <section className="bg-charcoal py-20 text-ivory lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <p className="text-eyebrow text-gold mb-3">
              {t.home.admissionsCta.eyebrow}
            </p>
            <h2 className="text-page-heading text-white">
              {t.home.admissionsCta.title}
            </h2>
            <p className="mt-3 text-base leading-relaxed text-ivory/75">
              {t.home.admissionsCta.description}
            </p>
          </div>

          <ol className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {t.home.admissionsCta.steps.map((step, idx) => (
              <li
                key={step}
                className="flex items-start gap-3.5 rounded-[2px] border border-ivory/15 bg-deep-black/50 p-5"
              >
                <span className="font-display text-2xl text-gold leading-none">
                  0{idx + 1}
                </span>
                <span className="text-sm font-medium text-ivory/90 leading-snug">
                  {step}
                </span>
              </li>
            ))}
          </ol>

          <div className="mt-10 flex flex-wrap items-center gap-4">
            <Link
              href="/admissions"
              className="inline-flex h-12 items-center justify-center rounded-[2px] border border-gold bg-gold px-8 text-xs font-semibold uppercase tracking-[0.14em] text-deep-black transition-colors hover:bg-gold-hover"
            >
              {t.common.applyNow}
            </Link>
            <Link
              href="/contact"
              className="inline-flex h-12 items-center justify-center rounded-[2px] border border-ivory/35 px-8 text-xs font-semibold uppercase tracking-[0.14em] text-white transition-colors hover:border-white hover:bg-white/10"
            >
              {t.common.contactAdmissions}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
