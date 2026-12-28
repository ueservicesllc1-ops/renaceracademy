import * as React from "react";
import { cn } from "@/lib/cn";

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  hasError?: boolean;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, hasError = false, rows = 4, ...props }, ref) => {
    return (
      <textarea
        ref={ref}
        rows={rows}
        aria-invalid={hasError || undefined}
        className={cn(
          "flex w-full rounded-[2px] border bg-white px-3.5 py-2.5 text-sm text-charcoal transition-colors resize-y",
          "placeholder:text-neutral-gray/80",
          "focus:outline-none focus:border-gold focus:ring-1 focus:ring-gold",
          "disabled:cursor-not-allowed disabled:bg-ivory disabled:text-neutral-gray",
          hasError
            ? "border-error focus:border-error focus:ring-error"
            : "border-border-gray hover:border-charcoal/35",
          className
        )}
        {...props}
      />
    );
  }
);

Textarea.displayName = "Textarea";
