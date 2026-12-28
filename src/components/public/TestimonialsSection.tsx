"use client";

import { Card, SectionHeader } from "@/components/ui";
import { useLanguage } from "@/i18n/LanguageContext";

export interface TestimonialItem {
  id: string;
  quote: string;
  authorName: string;
  role: string;
}

export interface TestimonialsSectionProps {
  /** Real verified testimonials only. When empty, section stays hidden in production. */
  testimonials?: TestimonialItem[];
  showDevPlaceholder?: boolean;
}

export function TestimonialsSection({
  testimonials = [],
  showDevPlaceholder = false,
}: TestimonialsSectionProps) {
  const { t } = useLanguage();

  if (testimonials.length === 0) {
    if (!showDevPlaceholder) return null;

    return (
      <section className="border-b border-border-gray bg-ivory py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-[2px] border border-dashed border-border-gray bg-white/70 p-6 text-center">
            <p className="text-eyebrow text-gold mb-1">
              {t.home.testimonials.eyebrow}
            </p>
            <p className="text-xs text-neutral-gray">
              {t.home.testimonials.devPlaceholderNotice}
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="border-b border-border-gray bg-ivory py-20 lg:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader
          eyebrow={t.home.testimonials.eyebrow}
          title={t.home.testimonials.title}
        />
        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
          {testimonials.map((item) => (
            <Card key={item.id} padding="lg">
              <p className="font-display text-lg italic leading-relaxed text-charcoal">
                &ldquo;{item.quote}&rdquo;
              </p>
              <div className="mt-5 border-t border-border-gray pt-4">
                <p className="text-sm font-semibold text-charcoal">
                  {item.authorName}
                </p>
                <p className="text-xs text-neutral-gray">{item.role}</p>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
