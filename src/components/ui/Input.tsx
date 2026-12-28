import * as React from "react";
import { cn } from "@/lib/cn";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, hasError = false, type = "text", ...props }, ref) => {
    return (
      <input
        ref={ref}
        type={type}
        aria-invalid={hasError || undefined}
        className={cn(
          "flex h-10 w-full rounded-[2px] border bg-white px-3.5 py-2 text-sm text-charcoal transition-colors",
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

Input.displayName = "Input";
