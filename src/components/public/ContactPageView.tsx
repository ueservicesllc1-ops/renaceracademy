"use client";

import { Clock, Globe, Mail, MapPin, Phone } from "lucide-react";
import { BRAND } from "@/config/brand";
import { useLanguage } from "@/i18n/LanguageContext";
import { ContactFormDemo } from "@/components/public/ContactFormDemo";
import { Card, PageHeader } from "@/components/ui";

export function ContactPageView() {
  const { t } = useLanguage();

  return (
    <div>
      <PageHeader
        eyebrow={t.contactPage.eyebrow}
        title={t.contactPage.title}
        description={t.contactPage.subtitle}
        breadcrumbs={[
          { label: t.common.home, href: "/" },
          { label: t.common.contact },
        ]}
      />

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <Card padding="lg">
              <h2 className="font-display text-2xl font-medium text-charcoal mb-5">
                {t.contactPage.formTitle}
              </h2>
              <ContactFormDemo />
            </Card>
          </div>

          <aside className="lg:col-span-5 space-y-5">
            <Card variant="ivory" padding="lg">
              <p className="text-eyebrow text-gold mb-3">
                {t.contactPage.placeholdersTitle}
              </p>
              <p className="mb-5 text-xs leading-relaxed text-neutral-gray">
                {t.contactPage.placeholdersNote}
              </p>
              <ul className="space-y-4 text-sm text-charcoal/90">
                <li className="flex items-start gap-3">
                  <Globe className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                  <span>{t.common.location}</span>
                </li>
                <li className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                  <span>{BRAND.placeholders.address}</span>
                </li>
                <li className="flex items-start gap-3">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                  <span>{BRAND.placeholders.phone}</span>
                </li>
                <li className="flex items-start gap-3">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                  <span>{BRAND.placeholders.email}</span>
                </li>
                <li className="flex items-start gap-3">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                  <span>{BRAND.placeholders.hours}</span>
                </li>
              </ul>
            </Card>
          </aside>
        </div>
      </section>
    </div>
  );
}
