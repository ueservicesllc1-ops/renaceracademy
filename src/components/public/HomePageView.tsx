"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Check, Headphones, MapPin, Play } from "lucide-react";
import { ACADEMY_MEDIA } from "@/config/media";
import { useLanguage } from "@/i18n/LanguageContext";
import { getAllLocalizedPrograms } from "@/i18n/programs-content";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { TestimonialsSection } from "@/components/public/TestimonialsSection";

export function HomePageView() {
  const { locale, t } = useLanguage();
  const isEs = locale === "es";
  const programs = getAllLocalizedPrograms(locale);
  const [activeIdx, setActiveIdx] = React.useState(0);
  const activeProgram = programs[activeIdx] ?? programs[0];

  return (
    <div className="bg-white text-charcoal">
      {/* =====================================================================
          1. CINEMATIC FULL-BLEED HERO (Black-left fade over studio background)
         ===================================================================== */}
      <section className="relative overflow-hidden bg-[#0A0A0A] text-white">
        {/* Full-bleed background photograph */}
        <div aria-hidden="true" className="absolute inset-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={ACADEMY_MEDIA.hero.src}
            alt=""
            className="h-full w-full object-cover object-right sm:object-center"
          />
          {/* Mobile readability scrim + Left-to-right solid black fade on tablet/desktop */}
          <div className="absolute inset-0 bg-[#0A0A0A]/75 sm:bg-transparent" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0A0A0A] via-[#0A0A0A]/85 via-45% to-[#0A0A0A]/25" />
          {/* Subtle top/bottom studio vignette + faint red studio glow */}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0A]/90 via-transparent to-[#0A0A0A]/45" />
          <div
            className="absolute inset-0 opacity-25"
            style={{
              backgroundImage:
                "radial-gradient(circle at 22% 30%, rgba(229, 9, 20, 0.28), transparent 45%)",
            }}
          />
        </div>

        <div className="relative z-10 mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-24 lg:px-8 lg:py-32">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2.5 border border-white/15 bg-black/50 px-3 py-1.5 text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.18em] sm:tracking-[0.2em] text-white/90 backdrop-blur-xs">
              <span className="h-2 w-2 shrink-0 bg-[#E50914]" aria-hidden="true" />
              <span>
                {isEs
                  ? "NEW JERSEY · PRESENCIAL & ONLINE"
                  : "NEW JERSEY · IN-PERSON & ONLINE"}
              </span>
            </div>

            <h1 className="mt-6 sm:mt-7">
              <span className="sr-only">RENACER MUSIC ACADEMY</span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/renacer-logo-light.png"
                alt="RENACER MUSIC ACADEMY"
                className="w-full max-w-[290px] sm:max-w-[440px] lg:max-w-[540px] h-auto object-contain"
              />
            </h1>

            <p className="mt-5 sm:mt-6 max-w-lg text-sm leading-relaxed text-white/85 sm:text-base lg:text-lg">
              {t.home.hero.subtitle}
            </p>

            <div className="mt-8 sm:mt-9 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 sm:gap-4">
              <Link
                href="/admissions/apply"
                className="inline-flex h-12 sm:h-13 w-full sm:w-auto items-center justify-center gap-2.5 bg-[#E50914] px-7 sm:px-8 text-xs font-bold uppercase tracking-[0.16em] text-white transition-all hover:bg-[#C40812]"
              >
                <span>{isEs ? "Postular Ahora" : "Apply Now"}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/programs"
                className="inline-flex h-12 sm:h-13 w-full sm:w-auto items-center justify-center gap-2 border border-white/35 bg-black/35 px-7 text-xs font-bold uppercase tracking-[0.16em] text-white backdrop-blur-xs transition-colors hover:border-white hover:bg-white hover:text-[#0A0A0A]"
              >
                <span>{t.home.hero.primaryCta}</span>
              </Link>
            </div>

            {/* Crisp Editorial Stats Row */}
            <div className="mt-12 grid max-w-xs grid-cols-2 gap-8 border-t border-white/20 pt-7">
              <div>
                <p className="font-sans text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                  06
                </p>
                <p className="mt-1 text-[11px] uppercase tracking-[0.14em] text-white/65">
                  {isEs ? "Programas" : "Programs"}
                </p>
              </div>
              <div>
                <p className="font-sans text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                  05
                </p>
                <p className="mt-1 text-[11px] uppercase tracking-[0.14em] text-white/65">
                  {isEs ? "Niveles" : "Levels"}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          2. RHYTHM TICKER STRIP (All 6 Official Programs separated by red `/`)
         ===================================================================== */}
      <div className="border-y border-white/10 bg-[#121212] py-3.5 sm:py-4 text-white">
        <div className="no-scrollbar mx-auto flex max-w-7xl items-center gap-x-4 overflow-x-auto whitespace-nowrap px-4 text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.18em] sm:tracking-[0.22em] sm:px-6 lg:justify-between lg:px-8">
          {programs.map((p, i) => (
            <React.Fragment key={p.slug}>
              <Link
                href={`/programs/${p.slug}`}
                className="text-white/80 transition-colors hover:text-white"
              >
                {p.name}
              </Link>
              {i < programs.length - 1 && (
                <span className="font-extrabold text-[#E50914]" aria-hidden="true">
                  /
                </span>
              )}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* =====================================================================
          3. INTERACTIVE 6-PROGRAM STUDIO SHOWCASE (No boring 3x2 grid)
         ===================================================================== */}
      <section className="border-b border-border-gray bg-white py-20 lg:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#E50914]">
                {t.home.programs.eyebrow}
              </p>
              <h2 className="mt-2 font-sans text-3xl font-extrabold uppercase tracking-[-0.02em] text-[#0A0A0A] sm:text-4xl">
                {t.home.programs.title}
              </h2>
            </div>
            <Link
              href="/programs"
              className="inline-flex items-center gap-2 border-b-2 border-[#0A0A0A] pb-1 text-xs font-bold uppercase tracking-[0.16em] text-[#0A0A0A] transition-colors hover:border-[#E50914] hover:text-[#E50914]"
            >
              <span>{t.common.allPrograms}</span>
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
            {/* Interactive Instrument Selector List */}
            <div className="divide-y divide-border-gray border-y border-border-gray lg:col-span-5">
              {programs.map((program, idx) => {
                const isActive = idx === activeIdx;
                return (
                  <button
                    key={program.slug}
                    type="button"
                    onMouseEnter={() => setActiveIdx(idx)}
                    onClick={() => setActiveIdx(idx)}
                    className={`group flex w-full items-center justify-between gap-4 py-5 text-left transition-all cursor-pointer ${
                      isActive ? "pl-3" : "hover:pl-2"
                    }`}
                  >
                    <div className="flex items-baseline gap-4">
                      <span
                        className={`font-sans text-xs font-extrabold tracking-widest ${
                          isActive ? "text-[#E50914]" : "text-neutral-gray"
                        }`}
                      >
                        0{idx + 1}
                      </span>
                      <span
                        className={`font-sans text-lg font-bold tracking-tight sm:text-xl ${
                          isActive
                            ? "text-[#0A0A0A]"
                            : "text-neutral-gray group-hover:text-[#0A0A0A]"
                        }`}
                      >
                        {program.name}
                      </span>
                    </div>
                    <span
                      className={`text-sm font-extrabold transition-transform ${
                        isActive
                          ? "translate-x-0 text-[#E50914]"
                          : "-translate-x-1 text-neutral-gray/40 group-hover:translate-x-0"
                      }`}
                    >
                      /
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Live Studio Preview Stage */}
            {activeProgram && (
              <div className="lg:col-span-7">
                <div className="overflow-hidden border border-[#0A0A0A]/15 bg-[#0A0A0A] text-white">
                  <div className="relative aspect-[16/10] w-full overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={ACADEMY_MEDIA.programs[activeProgram.slug].src}
                      alt={ACADEMY_MEDIA.programs[activeProgram.slug].alt[locale]}
                      className="h-full w-full object-cover object-center transition-all duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0A] via-[#0A0A0A]/25 to-transparent" />
                    <div className="absolute left-5 top-5 bg-[#E50914] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-white">
                      0{activeIdx + 1} / 06
                    </div>
                  </div>
                  <div className="p-6 sm:p-8">
                    <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#E50914]">
                      {t.common.inPerson} · {t.common.online}
                    </p>
                    <h3 className="mt-2 font-sans text-2xl font-extrabold uppercase tracking-tight text-white sm:text-3xl">
                      {activeProgram.name}
                    </h3>
                    <p className="mt-3 text-sm leading-relaxed text-white/75 sm:text-base">
                      {activeProgram.shortDescription}
                    </p>
                    <div className="mt-6 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 sm:gap-4">
                      <Link
                        href={`/programs/${activeProgram.slug}`}
                        className="inline-flex h-11 w-full sm:w-auto items-center justify-center gap-2 bg-white px-6 text-xs font-bold uppercase tracking-[0.15em] text-[#0A0A0A] transition-colors hover:bg-[#E50914] hover:text-white"
                      >
                        <span>{isEs ? "Ver Programa" : "Explore Program"}</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                      <Link
                        href="/admissions/apply"
                        className="inline-flex h-11 w-full sm:w-auto items-center justify-center gap-2 border border-white/30 px-6 text-xs font-bold uppercase tracking-[0.15em] text-white transition-colors hover:border-white"
                      >
                        <span>{isEs ? "Postular" : "Apply"}</span>
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* =====================================================================
          4. ASYMMETRIC EDITORIAL STUDIO PHILOSOPHY (No generic icon grids)
         ===================================================================== */}
      <section className="border-b border-border-gray bg-[#F7F5F0] py-20 lg:py-28">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-5">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#E50914]">
              {t.home.intro.eyebrow}
            </p>
            <h2 className="mt-3 font-sans text-3xl font-extrabold uppercase leading-[1.05] tracking-[-0.02em] text-[#0A0A0A] sm:text-4xl">
              {t.home.intro.title}
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-neutral-gray sm:text-base">
              {t.home.intro.description}
            </p>
            <div className="mt-8 overflow-hidden border border-border-gray bg-[#0A0A0A]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={ACADEMY_MEDIA.inPersonStudio.src}
                alt={ACADEMY_MEDIA.inPersonStudio.alt[locale]}
                className="aspect-[4/3] w-full object-cover"
              />
            </div>
          </div>

          <div className="divide-y divide-[#0A0A0A]/15 border-t border-[#0A0A0A]/15 lg:col-span-7">
            {t.home.intro.pillars.map((pillar, idx) => (
              <div
                key={pillar.title}
                className="grid grid-cols-1 gap-3 py-6 sm:grid-cols-12 sm:items-baseline"
              >
                <span className="font-sans text-xs font-extrabold tracking-widest text-[#E50914] sm:col-span-2">
                  0{idx + 1} /
                </span>
                <div className="sm:col-span-10">
                  <h3 className="font-sans text-lg font-bold tracking-tight text-[#0A0A0A]">
                    {pillar.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-neutral-gray">
                    {pillar.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* =====================================================================
          5. HYBRID ARCHITECTURE: NEW JERSEY STUDIO + DIGITAL MUSIC CAMPUS
         ===================================================================== */}
      <section className="border-b border-border-gray bg-white py-20 lg:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#E50914]">
              {t.home.hybrid.eyebrow}
            </p>
            <h2 className="mt-2 font-sans text-3xl font-extrabold uppercase tracking-[-0.02em] text-[#0A0A0A] sm:text-4xl">
              {t.home.hybrid.title}
            </h2>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* In-Person Studio Card */}
            <div className="flex flex-col justify-between bg-[#0A0A0A] p-8 text-white sm:p-10">
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[#E50914]">
                    <MapPin className="h-4 w-4" />
                    316 Totowa Ave, Paterson, NJ 07502
                  </span>
                  <span className="text-xs font-bold text-white/40">01 /</span>
                </div>
                <h3 className="mt-5 font-sans text-2xl font-extrabold uppercase tracking-tight">
                  {t.home.hybrid.inPersonTitle}
                </h3>
                <ul className="mt-6 space-y-2.5 text-sm text-white/85">
                  {t.home.hybrid.inPersonItems.map((pt) => (
                    <li key={pt} className="flex items-start gap-2.5">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#E50914]" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-8 pt-6 border-t border-white/15">
                <Link
                  href="/admissions/apply"
                  className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-white hover:text-[#E50914]"
                >
                  <span>{isEs ? "Postular Presencial" : "Apply In-Person"}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            {/* Online Music Campus Card */}
            <div className="flex flex-col justify-between border-2 border-[#0A0A0A] bg-white p-8 text-[#0A0A0A] sm:p-10">
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[#E50914]">
                    <Headphones className="h-4 w-4" />
                    Renacer Music Campus
                  </span>
                  <span className="text-xs font-bold text-neutral-gray">02 /</span>
                </div>
                <h3 className="mt-5 font-sans text-2xl font-extrabold uppercase tracking-tight">
                  {t.home.hybrid.onlineTitle}
                </h3>
                <ul className="mt-6 space-y-2.5 text-sm text-charcoal">
                  {t.home.hybrid.onlineItems.map((pt) => (
                    <li key={pt} className="flex items-start gap-2.5">
                      <Play className="mt-0.5 h-4 w-4 shrink-0 text-[#E50914]" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-8 pt-6 border-t border-border-gray">
                <Link
                  href="/online-learning"
                  className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-[#0A0A0A] hover:text-[#E50914]"
                >
                  <span>
                    {isEs ? "Conocer Campus Online" : "Explore Online Campus"}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          6. TESTIMONIALS
         ===================================================================== */}
      <TestimonialsSection />

      {/* =====================================================================
          7. BOLD CLOSING ADMISSIONS STAGE (Official White + Red Logo)
         ===================================================================== */}
      <section className="bg-[#0A0A0A] py-20 text-white lg:py-24">
        <div className="mx-auto flex max-w-5xl flex-col items-center px-4 text-center sm:px-6 lg:px-8">
          <BrandLogo variant="light" size="lg" />
          <h2 className="mt-8 font-sans text-3xl font-extrabold uppercase tracking-[-0.02em] text-white sm:text-5xl">
            {isEs
              ? "TU LUGAR EN EL ESTUDIO TE ESPERA."
              : "YOUR SPOT IN THE STUDIO AWAITS."}
          </h2>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-white/70 sm:text-base">
            {isEs
              ? "Inicia tu solicitud de admisión en menos de 3 minutos. Nuestro equipo académico revisará tu perfil y te enviará los pasos de matrícula."
              : "Submit your admissions application in under 3 minutes. Our academic team will review your profile and send your enrollment steps."}
          </p>
          <div className="mt-8 sm:mt-9 flex w-full sm:w-auto flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4">
            <Link
              href="/admissions/apply"
              className="inline-flex h-12 sm:h-13 w-full sm:w-auto items-center justify-center gap-2.5 bg-[#E50914] px-9 text-xs font-bold uppercase tracking-[0.16em] text-white transition-colors hover:bg-[#C40812]"
            >
              <span>{isEs ? "Postular Ahora" : "Apply Now"}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/tuition"
              className="inline-flex h-12 sm:h-13 w-full sm:w-auto items-center justify-center border border-white/30 px-8 text-xs font-bold uppercase tracking-[0.16em] text-white transition-colors hover:border-white hover:bg-white hover:text-[#0A0A0A]"
            >
              {t.common.tuition}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
