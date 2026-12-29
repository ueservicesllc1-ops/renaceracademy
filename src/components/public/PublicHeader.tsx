"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Globe, Menu, X } from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { useLanguage } from "@/i18n/LanguageContext";
import { getAllLocalizedPrograms } from "@/i18n/programs-content";
import { cn } from "@/lib/cn";

export function PublicHeader() {
  const pathname = usePathname();
  const { locale, setLocale, t } = useLanguage();
  const programs = getAllLocalizedPrograms(locale);

  const [programsOpen, setProgramsOpen] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [mobileProgramsOpen, setMobileProgramsOpen] = React.useState(false);
  const dropdownRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    setProgramsOpen(false);
    setMobileOpen(false);
  }, [pathname]);

  React.useEffect(() => {
    if (!programsOpen) return;
    const onClickOutside = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setProgramsOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setProgramsOpen(false);
    };
    document.addEventListener("mousedown", onClickOutside);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onClickOutside);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [programsOpen]);

  const isProgramsActive = pathname?.startsWith("/programs");

  const navAfterPrograms = [
    { label: t.common.faculty, href: "/faculty" },
    { label: t.common.onlineLearning, href: "/online-learning" },
    { label: t.common.tuition, href: "/tuition" },
    { label: t.common.admissions, href: "/admissions" },
    { label: t.common.contact, href: "/contact" },
  ];

  const renderLanguageToggle = (compact = false) => (
    <div
      role="group"
      aria-label={t.common.languageLabel}
      className={cn(
        "inline-flex items-center rounded-[2px] border border-border-gray bg-ivory p-0.5 text-[11px] font-semibold",
        compact && "w-fit"
      )}
    >
      <Globe className="mx-1.5 h-3.5 w-3.5 text-neutral-gray" aria-hidden="true" />
      <button
        type="button"
        onClick={() => setLocale("es")}
        aria-pressed={locale === "es"}
        className={cn(
          "rounded-[1px] px-2 py-1 transition-colors cursor-pointer",
          locale === "es"
            ? "bg-charcoal text-white"
            : "text-neutral-gray hover:text-charcoal"
        )}
      >
        ES
      </button>
      <button
        type="button"
        onClick={() => setLocale("en")}
        aria-pressed={locale === "en"}
        className={cn(
          "rounded-[1px] px-2 py-1 transition-colors cursor-pointer",
          locale === "en"
            ? "bg-charcoal text-white"
            : "text-neutral-gray hover:text-charcoal"
        )}
      >
        EN
      </button>
    </div>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-border-gray bg-white/95 backdrop-blur-xs">
      <div className="mx-auto flex h-16 sm:h-20 max-w-7xl items-center justify-between gap-2 sm:gap-3 px-3 sm:px-6 lg:px-8">
        <div className="min-w-0 shrink">
          <BrandLogo variant="primary" href="/" size="sm" />
        </div>

        {/* Desktop Navigation */}
        <nav
          aria-label="Primary navigation"
          className="hidden xl:flex items-center gap-5"
        >
          <Link
            href="/"
            className={cn(
              "relative py-2 text-xs font-medium tracking-wide transition-colors",
              pathname === "/"
                ? "text-charcoal"
                : "text-neutral-gray hover:text-charcoal"
            )}
          >
            {t.common.home}
            {pathname === "/" && (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-0.5 bg-[#E50914]"
              />
            )}
          </Link>

          <Link
            href="/about"
            className={cn(
              "relative py-2 text-xs font-medium tracking-wide transition-colors",
              pathname === "/about"
                ? "text-charcoal"
                : "text-neutral-gray hover:text-charcoal"
            )}
          >
            {t.common.about}
            {pathname === "/about" && (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-0.5 bg-[#E50914]"
              />
            )}
          </Link>

          {/* Academic Programs Dropdown */}
          <div ref={dropdownRef} className="relative">
            <button
              type="button"
              onClick={() => setProgramsOpen((prev) => !prev)}
              aria-expanded={programsOpen}
              aria-haspopup="menu"
              className={cn(
                "inline-flex items-center gap-1 py-2 text-xs font-medium tracking-wide transition-colors cursor-pointer",
                isProgramsActive
                  ? "text-charcoal"
                  : "text-neutral-gray hover:text-charcoal"
              )}
            >
              <span>{t.common.programs}</span>
              <ChevronDown
                className={cn(
                  "h-3.5 w-3.5 transition-transform duration-150",
                  programsOpen && "rotate-180 text-[#E50914]"
                )}
              />
            </button>

            {programsOpen && (
              <div
                role="menu"
                className="absolute left-0 mt-3 w-80 rounded-[2px] border border-border-gray bg-white p-2 shadow-sm"
              >
                <Link
                  href="/programs"
                  role="menuitem"
                  className="block border-b border-border-gray px-3 py-2.5 transition-colors hover:bg-ivory"
                >
                  <span className="block text-xs font-semibold uppercase tracking-[0.14em] text-[#E50914]">
                    {t.common.allPrograms}
                  </span>
                  <span className="mt-0.5 block text-xs text-neutral-gray">
                    {t.common.allProgramsSubtitle}
                  </span>
                </Link>
                <div className="mt-1 grid grid-cols-1 gap-0.5">
                  {programs.map((program) => (
                    <Link
                      key={program.slug}
                      href={`/programs/${program.slug}`}
                      role="menuitem"
                      className={cn(
                        "flex items-center justify-between gap-2 px-3 py-2 text-sm transition-colors hover:bg-ivory",
                        pathname === `/programs/${program.slug}`
                          ? "font-semibold text-charcoal bg-ivory/70"
                          : "text-charcoal/90"
                      )}
                    >
                      <span className="truncate">{program.name}</span>
                      <span className="shrink-0 text-[11px] text-neutral-gray">
                        {program.department}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>

          {navAfterPrograms.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "relative py-2 text-xs font-medium tracking-wide transition-colors whitespace-nowrap",
                  isActive
                    ? "text-charcoal"
                    : "text-neutral-gray hover:text-charcoal"
                )}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-0.5 bg-[#E50914]"
                  />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Desktop Actions */}
        <div className="hidden xl:flex items-center gap-3 shrink-0">
          {renderLanguageToggle()}
          <Link
            href="/login"
            className="px-2 py-2 text-xs font-medium text-charcoal transition-colors hover:text-[#E50914] whitespace-nowrap"
          >
            {t.common.login}
          </Link>
          <Link
            href="/admissions/apply"
            className="inline-flex h-9 items-center justify-center rounded-[2px] border border-[#E50914] bg-[#E50914] px-4 text-[11px] font-semibold uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#C40812] hover:border-[#C40812] whitespace-nowrap"
          >
            {t.common.applyNow}
          </Link>
        </div>

        {/* Tablet & Mobile Controls */}
        <div className="flex items-center gap-2 xl:hidden">
          {renderLanguageToggle(true)}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            className="inline-flex h-10 w-10 items-center justify-center rounded-[2px] border border-border-gray text-charcoal cursor-pointer"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile / Tablet Menu Drawer */}
      {mobileOpen && (
        <div className="border-t border-border-gray bg-white xl:hidden">
          <nav
            aria-label="Mobile navigation"
            className="mx-auto max-w-7xl divide-y divide-border-gray px-4 py-3 sm:px-6"
          >
            <div className="space-y-1 py-2">
              <Link
                href="/"
                className={cn(
                  "block py-2 text-sm font-medium",
                  pathname === "/" ? "text-gold" : "text-charcoal"
                )}
              >
                {t.common.home}
              </Link>
              <Link
                href="/about"
                className={cn(
                  "block py-2 text-sm font-medium",
                  pathname === "/about" ? "text-gold" : "text-charcoal"
                )}
              >
                {t.common.about}
              </Link>
            </div>

            <div className="py-2">
              <button
                type="button"
                onClick={() => setMobileProgramsOpen((prev) => !prev)}
                aria-expanded={mobileProgramsOpen}
                className="flex w-full items-center justify-between py-2 text-sm font-medium text-charcoal cursor-pointer"
              >
                <span>{t.common.programs}</span>
                <ChevronDown
                  className={cn(
                    "h-4 w-4 text-neutral-gray transition-transform",
                    mobileProgramsOpen && "rotate-180 text-gold"
                  )}
                />
              </button>
              {mobileProgramsOpen && (
                <div className="mt-1 space-y-1 border-l border-gold/50 pl-4 pb-2">
                  <Link
                    href="/programs"
                    className="block py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-gold"
                  >
                    {t.common.allPrograms}
                  </Link>
                  {programs.map((program) => (
                    <Link
                      key={program.slug}
                      href={`/programs/${program.slug}`}
                      className="block py-1.5 text-sm text-charcoal/90"
                    >
                      {program.name}
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-1 py-2">
              {navAfterPrograms.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "block py-2 text-sm font-medium",
                    pathname === item.href ? "text-gold" : "text-charcoal"
                  )}
                >
                  {item.label}
                </Link>
              ))}
            </div>

            <div className="flex flex-col gap-2.5 py-4 sm:flex-row">
              <Link
                href="/login"
                className="inline-flex h-10 flex-1 items-center justify-center rounded-[2px] border border-border-gray bg-ivory text-sm font-medium text-charcoal"
              >
                {t.common.login}
              </Link>
              <Link
                href="/admissions/apply"
                className="inline-flex h-10 flex-1 items-center justify-center rounded-[2px] bg-[#E50914] text-xs font-semibold uppercase tracking-[0.12em] text-white hover:bg-[#C40812]"
              >
                {t.common.applyNow}
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
