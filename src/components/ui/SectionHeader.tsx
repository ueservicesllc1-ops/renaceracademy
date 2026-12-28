import * as React from "react";
import { cn } from "@/lib/cn";

export interface SectionHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
  align?: "left" | "center";
  action?: React.ReactNode;
  className?: string;
}

export function SectionHeader({
  eyebrow,
  title,
  description,
  align = "left",
  action,
  className,
}: SectionHeaderProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-4",
        align === "center"
          ? "items-center text-center"
          : "md:flex-row md:items-end md:justify-between",
        className
      )}
    >
      <div className={cn(align === "center" ? "max-w-2xl" : "max-w-2xl")}>
        {eyebrow && <p className="text-eyebrow text-gold mb-2">{eyebrow}</p>}
        <h2 className="text-section-heading text-charcoal">{title}</h2>
        {description && (
          <p className="mt-3 text-sm sm:text-base text-neutral-gray leading-relaxed">
            {description}
          </p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
