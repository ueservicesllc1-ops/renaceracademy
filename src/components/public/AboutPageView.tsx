"use client";

import Link from "next/link";
import { useLanguage } from "@/i18n/LanguageContext";
import { Alert, Card, PageHeader, SectionHeader } from "@/components/ui";

export function AboutPageView() {
  const { t } = useLanguage();

  return (
    <div>
      <PageHeader
        eyebrow={t.about.eyebrow}
        title={t.about.title}
        description={t.about.subtitle}
        breadcrumbs={[
          { label: t.common.home, href: "/" },
          { label: t.common.about },
        ]}
      />

      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-14">
        <Alert variant="gold">{t.about.historyNotice}</Alert>

        {/* Identity */}
        <Card padding="lg">
          <p className="text-eyebrow text-gold mb-2">{t.common.location}</p>
          <h2 className="font-display text-3xl font-medium text-charcoal">
            {t.about.identityTitle}
          </h2>
          <p className="mt-3 max-w-4xl text-base leading-relaxed text-neutral-gray">
            {t.about.identityBody}
          </p>
        </Card>

        {/* Mission, Vision, Educational Philosophy */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Card padding="lg">
            <p className="text-eyebrow text-gold mb-2">01</p>
            <h2 className="font-display text-2xl font-medium text-charcoal">
              {t.about.missionTitle}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-neutral-gray">
              {t.about.missionBody}
            </p>
          </Card>

          <Card padding="lg">
            <p className="text-eyebrow text-gold mb-2">02</p>
            <h2 className="font-display text-2xl font-medium text-charcoal">
              {t.about.visionTitle}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-neutral-gray">
              {t.about.visionBody}
            </p>
          </Card>

          <Card padding="lg">
            <p className="text-eyebrow text-gold mb-2">03</p>
            <h2 className="font-display text-2xl font-medium text-charcoal">
              {t.about.philosophyTitle}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-neutral-gray">
              {t.about.philosophyBody}
            </p>
          </Card>
        </div>

        {/* Seven Institutional Values */}
        <section>
          <SectionHeader
            eyebrow={t.about.valuesEyebrow}
            title={t.about.valuesTitle}
          />
          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {t.about.values.map((val, idx) => (
              <Card key={val.name} variant="ivory" padding="md">
                <span className="font-display text-2xl text-gold">
                  0{idx + 1}
                </span>
                <h3 className="mt-2 font-display text-xl font-medium text-charcoal">
                  {val.name}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-neutral-gray">
                  {val.desc}
                </p>
              </Card>
            ))}
          </div>
        </section>

        {/* Methodology, Hybrid Model & Commitment */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card padding="lg">
            <h2 className="font-display text-2xl font-medium text-charcoal">
              {t.about.methodologyTitle}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-neutral-gray">
              {t.about.methodologyBody}
            </p>
          </Card>

          <Card variant="dark" padding="lg" className="border-gold/40">
            <p className="text-eyebrow text-gold mb-2">RENACER MUSIC ACADEMY</p>
            <h2 className="font-display text-2xl font-medium text-white">
              {t.about.commitmentTitle}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-ivory/80">
              {t.about.commitmentBody}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/programs"
                className="inline-flex h-10 items-center justify-center rounded-[2px] bg-gold px-5 text-xs font-semibold uppercase tracking-[0.12em] text-deep-black hover:bg-gold-hover"
              >
                {t.common.programs}
              </Link>
              <Link
                href="/admissions"
                className="inline-flex h-10 items-center justify-center rounded-[2px] border border-ivory/35 px-5 text-xs font-semibold uppercase tracking-[0.12em] text-white hover:border-white"
              >
                {t.common.applyNow}
              </Link>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
