"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ACADEMY_MEDIA } from "@/config/media";
import { useLanguage } from "@/i18n/LanguageContext";
import type { LocalizedProgramDetail } from "@/i18n/programs-content";
import { Badge } from "@/components/ui/Badge";

export interface ProgramCardProps {
  program: LocalizedProgramDetail;
  index?: number;
}

export function ProgramCard({ program, index }: ProgramCardProps) {
  const { locale, t } = useLanguage();
  const media = ACADEMY_MEDIA.programs[program.slug];

  return (
    <article className="group flex flex-col overflow-hidden rounded-[2px] border border-border-gray bg-white transition-colors duration-200 hover:border-gold">
      <Link href={`/programs/${program.slug}`} className="block overflow-hidden bg-ivory">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={media.src}
          alt={media.alt[locale]}
          loading="lazy"
          className="aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />
      </Link>

      <div className="flex flex-1 flex-col justify-between p-6">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-gold">
              {program.department}
            </span>
            {index !== undefined && (
              <span className="font-display text-base text-neutral-gray/60">
                0{index + 1}
              </span>
            )}
          </div>

          <h3 className="mt-2 font-display text-2xl font-medium text-charcoal">
            <Link
              href={`/programs/${program.slug}`}
              className="transition-colors group-hover:text-deep-black"
            >
              {program.name}
            </Link>
          </h3>

          <p className="mt-2.5 text-sm leading-relaxed text-neutral-gray">
            {program.shortDescription}
          </p>

          <div className="mt-4 space-y-2 border-t border-border-gray pt-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-charcoal">
              {t.home.programs.areasLabel}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {program.keyAreas.map((area) => (
                <Badge key={area} variant="default">
                  {area}
                </Badge>
              ))}
            </div>
            <p className="pt-1 text-xs text-neutral-gray">
              <span className="font-semibold text-charcoal">
                {t.home.programs.audienceLabel}:
              </span>{" "}
              {program.audience}
            </p>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between border-t border-border-gray pt-4">
          <span className="text-[11px] uppercase tracking-[0.1em] text-neutral-gray">
            {t.common.inPerson} · {t.common.online}
          </span>
          <Link
            href={`/programs/${program.slug}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-charcoal transition-colors hover:text-gold"
          >
            <span>{t.common.learnMore}</span>
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}
