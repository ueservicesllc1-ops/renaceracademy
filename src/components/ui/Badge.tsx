import * as React from "react";
import { cn } from "@/lib/cn";

export type BadgeVariant =
  | "default"
  | "gold"
  | "dark"
  | "success"
  | "warning"
  | "error"
  | "info";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

const badgeClasses: Record<BadgeVariant, string> = {
  default: "bg-ivory text-charcoal border-border-gray",
  gold: "bg-gold-tint text-deep-black border-gold/40",
  dark: "bg-charcoal text-ivory border-charcoal",
  success: "bg-success-bg text-success border-success/20",
  warning: "bg-warning-bg text-warning border-warning/25",
  error: "bg-error-bg text-error border-error/25",
  info: "bg-info-bg text-info border-info/25",
};

export function Badge({
  className,
  variant = "default",
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-[2px] border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.08em]",
        badgeClasses[variant],
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}
