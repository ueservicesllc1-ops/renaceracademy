"use client";

import { CheckCircle2 } from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";
import { PublicApplicationFormClient } from "@/components/admissions/PublicApplicationFormClient";
import { Badge, Card, PageHeader, SectionHeader } from "@/components/ui";

export function AdmissionsPageView() {
  const { t } = useLanguage();

  return (
    <div>
      <PageHeader
        eyebrow={t.admissions.eyebrow}
        title={t.admissions.title}
        description={t.admissions.subtitle}
        breadcrumbs={[
          { label: t.common.home, href: "/" },
          { label: t.common.admissions },
        ]}
      />

      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-14">
        {/* 6 Admission Steps */}
        <section>
          <SectionHeader
            eyebrow={t.home.admissionsCta.eyebrow}
            title={t.home.admissionsCta.title}
            description={t.home.admissionsCta.description}
          />
          <ol className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {t.home.admissionsCta.steps.map((step, idx) => (
              <li
                key={step}
                className="flex items-start gap-3.5 rounded-[2px] border border-border-gray bg-white p-5"
              >
                <span className="font-display text-2xl text-gold leading-none">
                  0{idx + 1}
                </span>
                <span className="text-sm font-medium text-charcoal leading-snug">
                  {step}
                </span>
              </li>
            ))}
          </ol>
        </section>

        {/* Application Form + Requirements Sidebar */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <Card padding="lg">
              <h2 className="font-display text-2xl font-medium text-charcoal mb-5">
                {t.admissions.formTitle}
              </h2>
              <PublicApplicationFormClient />
            </Card>
          </div>

          <aside className="lg:col-span-4 space-y-6">
            <Card variant="ivory" padding="md">
              <h3 className="font-display text-xl font-medium text-charcoal">
                {t.admissions.requirementsTitle}
              </h3>
              <ul className="mt-4 space-y-3 text-sm text-neutral-gray">
                {t.admissions.requirements.map((req) => (
                  <li key={req} className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                    <span>{req}</span>
                  </li>
                ))}
              </ul>
            </Card>

            <Card padding="md">
              <h3 className="font-display text-xl font-medium text-charcoal">
                {t.admissions.ageGroupsTitle}
              </h3>
              <div className="mt-4 space-y-3">
                {t.admissions.ageGroups.map((group) => (
                  <div
                    key={group.label}
                    className="border-b border-border-gray pb-3 last:border-b-0 last:pb-0"
                  >
                    <p className="text-sm font-semibold text-charcoal">
                      {group.label}
                    </p>
                    <p className="text-xs text-neutral-gray">{group.detail}</p>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap gap-1.5 pt-3 border-t border-border-gray">
                <Badge variant="gold">{t.common.inPerson}</Badge>
                <Badge variant="gold">{t.common.online}</Badge>
                <Badge variant="default">ES · EN</Badge>
              </div>
            </Card>
          </aside>
        </div>

        {/* Admissions FAQs */}
        <section>
          <SectionHeader title={t.admissions.faqTitle} />
          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
            {t.admissions.faqs.map((faq) => (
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
      </div>
    </div>
  );
}
