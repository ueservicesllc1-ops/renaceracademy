import * as React from "react";
import { cn } from "@/lib/cn";

export interface StatCardProps {
  label: string;
  value: string | number;
  helper?: string;
  icon?: React.ReactNode;
  accent?: boolean;
  className?: string;
}

export function StatCard({
  label,
  value,
  helper,
  icon,
  accent = false,
  className,
}: StatCardProps) {
  return (
    <div
      className={cn(
        "rounded-[2px] border bg-white p-5 transition-colors",
        accent ? "border-gold" : "border-border-gray",
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-neutral-gray">
          {label}
        </span>
        {icon && (
          <span className="text-gold shrink-0" aria-hidden="true">
            {icon}
          </span>
        )}
      </div>
      <p className="mt-3 font-display text-3xl font-medium text-charcoal leading-none">
        {value}
      </p>
      {helper && <p className="mt-2 text-xs text-neutral-gray">{helper}</p>}
    </div>
  );
}
