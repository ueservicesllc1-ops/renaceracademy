"use client";

import Link from "next/link";
import {
  BookOpen,
  FileMusic,
  Laptop,
  MessageSquare,
  TrendingUp,
  Video,
} from "lucide-react";
import { ACADEMY_MEDIA } from "@/config/media";
import { useLanguage } from "@/i18n/LanguageContext";
import { Badge, Card, PageHeader } from "@/components/ui";

const FEATURE_ICONS = [
  BookOpen,
  Video,
  Laptop,
  FileMusic,
  TrendingUp,
  MessageSquare,
];

export function OnlineLearningPageView() {
  const { locale, t } = useLanguage();

  return (
    <div>
      <PageHeader
        eyebrow={t.onlinePage.eyebrow}
        title={t.onlinePage.title}
        description={t.onlinePage.subtitle}
        breadcrumbs={[
          { label: t.common.home, href: "/" },
          { label: t.common.onlineLearning },
        ]}
        actions={
          <Link
            href="/admissions"
            className="inline-flex h-10 items-center justify-center rounded-[2px] bg-charcoal px-5 text-xs font-semibold uppercase tracking-[0.12em] text-white hover:bg-deep-black"
          >
            {t.onlinePage.ctaApply}
          </Link>
        }
      />

      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-14">
        {/* Features Grid */}
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {t.onlinePage.features.map((feat, idx) => {
            const Icon = FEATURE_ICONS[idx % FEATURE_ICONS.length];
            return (
              <Card key={feat.title} padding="md">
                <div className="flex h-10 w-10 items-center justify-center rounded-[2px] border border-border-gray bg-ivory text-gold">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="mt-4 font-display text-xl font-medium text-charcoal">
                  {feat.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-neutral-gray">
                  {feat.desc}
                </p>
              </Card>
            );
          })}
        </div>

        {/* RENACER MUSIC CAMPUS Spotlight */}
        <Card padding="none" className="overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12">
            <div className="lg:col-span-5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={ACADEMY_MEDIA.onlineStudio.src}
                alt={ACADEMY_MEDIA.onlineStudio.alt[locale]}
                loading="lazy"
                className="h-full w-full object-cover min-h-64"
              />
            </div>
            <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center">
              <Badge variant="gold" className="w-fit mb-3">
                RENACER MUSIC CAMPUS
              </Badge>
              <h2 className="font-display text-3xl font-medium text-charcoal">
                {t.onlinePage.campusTitle}
              </h2>
              <p className="mt-4 text-sm sm:text-base leading-relaxed text-neutral-gray">
                {t.onlinePage.campusBody}
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  href="/admissions"
                  className="inline-flex h-11 items-center justify-center rounded-[2px] bg-charcoal px-6 text-xs font-semibold uppercase tracking-[0.12em] text-white hover:bg-deep-black"
                >
                  {t.onlinePage.ctaApply}
                </Link>
                <Link
                  href="/programs"
                  className="inline-flex h-11 items-center justify-center rounded-[2px] border border-border-gray bg-ivory px-6 text-xs font-semibold uppercase tracking-[0.12em] text-charcoal hover:border-gold"
                >
                  {t.onlinePage.ctaPrograms}
                </Link>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
