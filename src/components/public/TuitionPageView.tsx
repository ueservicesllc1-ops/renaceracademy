"use client";

import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";
import { Alert, Badge, Card, PageHeader, SectionHeader } from "@/components/ui";

export function TuitionPageView() {
  const { t } = useLanguage();

  return (
    <div>
      <PageHeader
        eyebrow={t.tuition.eyebrow}
        title={t.tuition.title}
        description={t.tuition.subtitle}
        breadcrumbs={[
          { label: t.common.home, href: "/" },
          { label: t.common.tuition },
        ]}
      />

      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-12">
        <Alert variant="gold" title={t.tuition.disclaimerTitle}>
          {t.tuition.disclaimerBody}
        </Alert>

        {/* Annual Enrollment Fee */}
        <Card variant="ivory" padding="lg" className="border-gold/60">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-eyebrow text-gold mb-1">
                {t.tuition.enrollmentFeeLabel}
              </p>
              <p className="text-sm text-neutral-gray max-w-2xl">
                {t.tuition.enrollmentFeeDesc}
              </p>
            </div>
            <div className="sm:text-right shrink-0">
              <p className="font-display text-4xl font-medium text-charcoal">
                {t.tuition.enrollmentFeeValue}
              </p>
              <p className="text-xs uppercase tracking-[0.12em] text-neutral-gray">
                {t.tuition.enrollmentFeeCadence}
              </p>
            </div>
          </div>
        </Card>

        {/* Monthly Tuition Grid */}
        <section>
          <SectionHeader title={t.tuition.monthlyHeading} />
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {t.tuition.plans.map((plan) => {
              const isFeatured = "featured" in plan && plan.featured;
              return (
                <Card
                  key={plan.name}
                  variant={isFeatured ? "dark" : "default"}
                  padding="lg"
                  className={isFeatured ? "border-gold flex flex-col justify-between" : "flex flex-col justify-between"}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3
                        className={`font-display text-2xl font-medium ${
                          isFeatured ? "text-white" : "text-charcoal"
                        }`}
                      >
                        {plan.name}
                      </h3>
                    </div>
                    <Badge
                      variant={isFeatured ? "gold" : "default"}
                      className="mt-2"
                    >
                      {plan.audience}
                    </Badge>

                    <p
                      className={`mt-5 font-display text-4xl font-medium ${
                        isFeatured ? "text-gold" : "text-charcoal"
                      }`}
                    >
                      {plan.price}
                    </p>
                    <p
                      className={`text-xs uppercase tracking-[0.12em] ${
                        isFeatured ? "text-ivory/65" : "text-neutral-gray"
                      }`}
                    >
                      {t.tuition.monthlyCadence}
                    </p>

                    <p
                      className={`mt-4 border-t pt-4 text-sm leading-relaxed ${
                        isFeatured
                          ? "border-charcoal text-ivory/80"
                          : "border-border-gray text-neutral-gray"
                      }`}
                    >
                      {plan.summary}
                    </p>
                  </div>

                  <div className="mt-6">
                    <Link
                      href="/admissions/apply"
                      className={`inline-flex h-10 w-full items-center justify-center rounded-[2px] text-xs font-semibold uppercase tracking-[0.12em] transition-colors ${
                        isFeatured
                          ? "bg-[#E50914] text-white hover:bg-[#C40812]"
                          : "bg-[#0A0A0A] text-white hover:bg-[#E50914]"
                      }`}
                    >
                      {t.tuition.cta}
                    </Link>
                  </div>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Includes + Policies */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card padding="lg">
            <h2 className="font-display text-2xl font-medium text-charcoal">
              {t.tuition.includesTitle}
            </h2>
            <ul className="mt-5 space-y-3 text-sm text-charcoal/90">
              {t.tuition.includes.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card variant="ivory" padding="lg">
            <h2 className="font-display text-2xl font-medium text-charcoal">
              {t.tuition.policiesTitle}
            </h2>
            <div className="mt-5 space-y-4 text-sm leading-relaxed text-neutral-gray">
              <p>{t.tuition.frequencyText}</p>
              <p>{t.tuition.discountsText}</p>
              <p>{t.tuition.paymentMethodsText}</p>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
