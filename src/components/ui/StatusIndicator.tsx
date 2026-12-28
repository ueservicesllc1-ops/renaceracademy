import * as React from "react";
import { cn } from "@/lib/cn";

export type StatusTone = "active" | "pending" | "warning" | "inactive" | "error";

export interface StatusIndicatorProps {
  status: StatusTone;
  label: string;
  className?: string;
}

const dotClasses: Record<StatusTone, string> = {
  active: "bg-success",
  pending: "bg-gold",
  warning: "bg-warning",
  inactive: "bg-neutral-gray/60",
  error: "bg-error",
};

export function StatusIndicator({
  status,
  label,
  className,
}: StatusIndicatorProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 text-xs font-medium text-charcoal",
        className
      )}
    >
      <span
        aria-hidden="true"
        className={cn("h-2 w-2 rounded-full shrink-0", dotClasses[status])}
      />
      <span>{label}</span>
    </span>
  );
}
