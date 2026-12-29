"use client";

import Link from "next/link";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { BRAND } from "@/config/brand";
import { useLanguage } from "@/i18n/LanguageContext";
import { getAllLocalizedPrograms } from "@/i18n/programs-content";

export function PublicFooter() {
  const { locale, t } = useLanguage();
  const programs = getAllLocalizedPrograms(locale);

  return (
    <footer className="border-t border-charcoal bg-deep-black text-ivory">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-12">
          {/* Brand & Institutional Description */}
          <div className="lg:col-span-4 space-y-4">
            <BrandLogo variant="light" href="/" size="md" />
            <p className="text-sm leading-relaxed text-ivory/75 max-w-sm">
              {t.footer.description}
            </p>
            <p className="text-xs italic text-[#E50914]">
              {locale === "es" ? BRAND.tagline.es : BRAND.tagline.en}
            </p>
            <div className="pt-2 space-y-1 text-xs text-ivory/75">
              <p>{BRAND.placeholders.address}</p>
              <p>{BRAND.placeholders.email}</p>
            </div>
          </div>

          {/* Academic Programs */}
          <div className="lg:col-span-3">
            <h3 className="font-sans text-xs font-semibold uppercase tracking-[0.16em] text-gold mb-4">
              {t.footer.programsHeading}
            </h3>
            <ul className="space-y-2.5 text-sm text-ivory/75">
              {programs.map((program) => (
                <li key={program.slug}>
                  <Link
                    href={`/programs/${program.slug}`}
                    className="transition-colors hover:text-white"
                  >
                    {program.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Admissions & Institution */}
          <div className="lg:col-span-2">
            <h3 className="font-sans text-xs font-semibold uppercase tracking-[0.16em] text-gold mb-4">
              {t.footer.admissionsHeading}
            </h3>
            <ul className="space-y-2.5 text-sm text-ivory/75">
              <li>
                <Link href="/about" className="hover:text-white transition-colors">
                  {t.common.about}
                </Link>
              </li>
              <li>
                <Link href="/faculty" className="hover:text-white transition-colors">
                  {t.common.faculty}
                </Link>
              </li>
              <li>
                <Link
                  href="/online-learning"
                  className="hover:text-white transition-colors"
                >
                  {t.common.onlineLearning}
                </Link>
              </li>
              <li>
                <Link href="/tuition" className="hover:text-white transition-colors">
                  {t.common.tuition}
                </Link>
              </li>
              <li>
                <Link
                  href="/admissions"
                  className="hover:text-white transition-colors"
                >
                  {t.common.admissions}
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-white transition-colors">
                  {t.common.contact}
                </Link>
              </li>
            </ul>
          </div>

          {/* Portals & Social */}
          <div className="lg:col-span-3 space-y-6">
            <div>
              <h3 className="font-sans text-xs font-semibold uppercase tracking-[0.16em] text-gold mb-4">
                {t.footer.portalsHeading}
              </h3>
              <ul className="space-y-2 text-sm text-ivory/75">
                <li>
                  <Link
                    href="/student"
                    className="hover:text-white transition-colors"
                  >
                    {t.common.studentPortal}
                  </Link>
                </li>
                <li>
                  <Link
                    href="/teacher"
                    className="hover:text-white transition-colors"
                  >
                    {t.common.teacherPortal}
                  </Link>
                </li>
                <li>
                  <Link
                    href="/parent"
                    className="hover:text-white transition-colors"
                  >
                    {t.common.parentPortal}
                  </Link>
                </li>
                <li>
                  <Link href="/admin" className="hover:text-white transition-colors">
                    {t.common.adminPortal}
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="font-sans text-xs font-semibold uppercase tracking-[0.16em] text-gold mb-3">
                {t.footer.socialHeading}
              </h3>
              <div className="flex flex-wrap gap-2 text-xs text-ivory/70">
                {BRAND.placeholders.social.map((item) => (
                  <span
                    key={item.label}
                    className="border border-charcoal px-2.5 py-1 text-ivory/75"
                  >
                    {item.label}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-charcoal pt-6 text-xs text-ivory/55 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} {BRAND.name}. {t.footer.rights}
          </p>
          <div className="flex flex-wrap gap-5">
            <Link href="/privacy" className="hover:text-white transition-colors">
              {t.footer.privacy}
            </Link>
            <Link href="/terms" className="hover:text-white transition-colors">
              {t.footer.terms}
            </Link>
            <Link href="/accessibility" className="hover:text-white transition-colors">
              {t.footer.accessibility}
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
