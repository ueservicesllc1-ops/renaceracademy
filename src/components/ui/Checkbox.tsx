import * as React from "react";
import { cn } from "@/lib/cn";

export interface CheckboxProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  label?: string;
  description?: string;
}

export const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(
  ({ className, id, label, description, ...props }, ref) => {
    const generatedId = React.useId();
    const inputId = id ?? generatedId;

    return (
      <label
        htmlFor={inputId}
        className={cn(
          "inline-flex items-start gap-2.5 cursor-pointer select-none",
          props.disabled && "opacity-60 cursor-not-allowed",
          className
        )}
      >
        <input
          ref={ref}
          id={inputId}
          type="checkbox"
          className={cn(
            "mt-0.5 h-4 w-4 shrink-0 rounded-[2px] border border-charcoal/40 accent-charcoal",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
          )}
          {...props}
        />
        {(label || description) && (
          <span className="flex flex-col">
            {label && (
              <span className="text-sm font-medium text-charcoal leading-snug">
                {label}
              </span>
            )}
            {description && (
              <span className="text-xs text-neutral-gray leading-relaxed">
                {description}
              </span>
            )}
          </span>
        )}
      </label>
    );
  }
);

Checkbox.displayName = "Checkbox";
