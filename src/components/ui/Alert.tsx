import * as React from "react";
import { AlertCircle, CheckCircle2, Info, AlertTriangle, X } from "lucide-react";
import { cn } from "@/lib/cn";

export type AlertVariant = "info" | "success" | "warning" | "error" | "gold";

export interface AlertProps {
  variant?: AlertVariant;
  title?: string;
  children: React.ReactNode;
  onDismiss?: () => void;
  className?: string;
}

const variantStyles: Record<AlertVariant, { wrapper: string; icon: React.ReactNode }> = {
  info: {
    wrapper: "border-info/30 bg-info-bg text-charcoal",
    icon: <Info className="h-4 w-4 shrink-0 text-info" />,
  },
  success: {
    wrapper: "border-success/30 bg-success-bg text-charcoal",
    icon: <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />,
  },
  warning: {
    wrapper: "border-warning/35 bg-warning-bg text-charcoal",
    icon: <AlertTriangle className="h-4 w-4 shrink-0 text-warning" />,
  },
  error: {
    wrapper: "border-error/35 bg-error-bg text-charcoal",
    icon: <AlertCircle className="h-4 w-4 shrink-0 text-error" />,
  },
  gold: {
    wrapper: "border-gold/50 bg-gold-tint/60 text-charcoal",
    icon: <Info className="h-4 w-4 shrink-0 text-warning" />,
  },
};

export function Alert({
  variant = "info",
  title,
  children,
  onDismiss,
  className,
}: AlertProps) {
  const style = variantStyles[variant];

  return (
    <div
      role="status"
      className={cn(
        "flex items-start gap-3 rounded-[2px] border px-4 py-3 text-sm",
        style.wrapper,
        className
      )}
    >
      <div className="mt-0.5">{style.icon}</div>
      <div className="flex-1 min-w-0">
        {title && <p className="font-semibold text-charcoal mb-0.5">{title}</p>}
        <div className="text-charcoal/85 leading-relaxed">{children}</div>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss alert"
          className="text-neutral-gray hover:text-charcoal transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
