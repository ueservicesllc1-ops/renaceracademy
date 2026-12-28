"use client";

import * as React from "react";
import Link from "next/link";
import { GraduationCap } from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";
import { getAllLocalizedPrograms } from "@/i18n/programs-content";
import { FacultyCard, type FacultyProfile } from "@/components/public/FacultyCard";
import {
  Card,
  EmptyState,
  FormField,
  PageHeader,
  Select,
} from "@/components/ui";

/**
 * Verified faculty roster. Intentionally empty until official instructors
 * are onboarded—no fabricated teachers, credentials, or biographies.
 */
const VERIFIED_FACULTY: FacultyProfile[] = [];

export function FacultyPageView() {
  const { locale, t } = useLanguage();
  const programs = getAllLocalizedPrograms(locale);

  const [instrumentFilter, setInstrumentFilter] = React.useState("all");
  const [specialtyFilter, setSpecialtyFilter] = React.useState("all");
  const [areaFilter, setAreaFilter] = React.useState("all");

  const filteredFaculty = VERIFIED_FACULTY.filter((member) => {
    if (instrumentFilter !== "all" && member.instrument !== instrumentFilter) {
      return false;
    }
    if (specialtyFilter !== "all" && member.specialty !== specialtyFilter) {
      return false;
    }
    if (areaFilter !== "all" && member.teachingArea !== areaFilter) {
      return false;
    }
    return true;
  });

  return (
    <div>
      <PageHeader
        eyebrow={t.facultyPage.eyebrow}
        title={t.facultyPage.title}
        description={t.facultyPage.subtitle}
        breadcrumbs={[
          { label: t.common.home, href: "/" },
          { label: t.common.faculty },
        ]}
      />

      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-10">
        {/* Directory Filters */}
        <Card padding="md">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField label={t.facultyPage.filterInstrument} htmlFor="fac-inst">
              <Select
                id="fac-inst"
                value={instrumentFilter}
                onChange={(e) => setInstrumentFilter(e.target.value)}
                options={[
                  { value: "all", label: t.facultyPage.allOption },
                  ...programs.map((p) => ({ value: p.slug, label: p.name })),
                ]}
              />
            </FormField>

            <FormField label={t.facultyPage.filterSpecialty} htmlFor="fac-spec">
              <Select
                id="fac-spec"
                value={specialtyFilter}
                onChange={(e) => setSpecialtyFilter(e.target.value)}
                options={[
                  { value: "all", label: t.facultyPage.allOption },
                  ...programs.map((p) => ({
                    value: p.department,
                    label: p.department,
                  })),
                ]}
              />
            </FormField>

            <FormField label={t.facultyPage.filterArea} htmlFor="fac-area">
              <Select
                id="fac-area"
                value={areaFilter}
                onChange={(e) => setAreaFilter(e.target.value)}
                options={[
                  { value: "all", label: t.facultyPage.allOption },
                  { value: "in-person", label: t.common.inPerson },
                  { value: "online", label: t.common.online },
                  { value: "hybrid", label: t.common.hybrid },
                ]}
              />
            </FormField>
          </div>
        </Card>

        {/* Directory Results or Transparent Empty State */}
        {filteredFaculty.length > 0 ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredFaculty.map((member) => (
              <FacultyCard key={member.id} member={member} />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<GraduationCap className="h-5 w-5" />}
            title={t.facultyPage.emptyTitle}
            description={t.facultyPage.emptyDescription}
          />
        )}

        {/* Teacher Recruitment CTA */}
        <Card variant="dark" padding="lg" className="border-gold/50">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <p className="text-eyebrow text-gold mb-2">
                {t.facultyPage.cardStructureHeading}
              </p>
              <h2 className="font-display text-3xl font-medium text-white">
                {t.facultyPage.recruitmentCardTitle}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-ivory/80">
                {t.facultyPage.recruitmentCardBody}
              </p>
              <p className="mt-3 text-xs text-ivory/60">
                {t.facultyPage.cardStructureNote}
              </p>
            </div>
            <div className="shrink-0">
              <Link
                href="/contact"
                className="inline-flex h-11 items-center justify-center rounded-[2px] bg-gold px-6 text-xs font-semibold uppercase tracking-[0.12em] text-deep-black hover:bg-gold-hover"
              >
                {t.facultyPage.recruitmentCardCta}
              </Link>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
