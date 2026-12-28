import * as React from "react";
import { cn } from "@/lib/cn";
import { Breadcrumbs, type BreadcrumbItem } from "./Breadcrumbs";

export interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
  breadcrumbs?: BreadcrumbItem[];
  actions?: React.ReactNode;
  variant?: "light" | "dark";
  className?: string;
}

export function PageHeader({
  eyebrow,
  title,
  description,
  breadcrumbs,
  actions,
  variant = "light",
  className,
}: PageHeaderProps) {
  const isDark = variant === "dark";

  return (
    <div
      className={cn(
        "border-b",
        isDark
          ? "border-charcoal bg-deep-black text-ivory"
          : "border-border-gray bg-white text-charcoal",
        className
      )}
    >
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        {breadcrumbs && breadcrumbs.length > 0 && (
          <div className="mb-4">
            <Breadcrumbs items={breadcrumbs} />
          </div>
        )}
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="max-w-3xl">
            {eyebrow && (
              <p className="text-eyebrow text-gold mb-2.5">{eyebrow}</p>
            )}
            <h1
              className={cn(
                "text-page-heading",
                isDark ? "text-ivory" : "text-charcoal"
              )}
            >
              {title}
            </h1>
            {description && (
              <p
                className={cn(
                  "mt-3 text-base leading-relaxed",
                  isDark ? "text-ivory/75" : "text-neutral-gray"
                )}
              >
                {description}
              </p>
            )}
          </div>
          {actions && (
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {actions}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
