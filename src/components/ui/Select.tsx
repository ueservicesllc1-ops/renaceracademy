import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps
  extends React.SelectHTMLAttributes<HTMLSelectElement> {
  options: SelectOption[];
  placeholder?: string;
  hasError?: boolean;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, options, placeholder, hasError = false, ...props }, ref) => {
    return (
      <div className="relative w-full">
        <select
          ref={ref}
          aria-invalid={hasError || undefined}
          className={cn(
            "flex h-10 w-full appearance-none rounded-[2px] border bg-white pl-3.5 pr-9 py-2 text-sm text-charcoal transition-colors",
            "focus:outline-none focus:border-gold focus:ring-1 focus:ring-gold",
            "disabled:cursor-not-allowed disabled:bg-ivory disabled:text-neutral-gray",
            hasError
              ? "border-error focus:border-error focus:ring-error"
              : "border-border-gray hover:border-charcoal/35",
            className
          )}
          {...props}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map((opt) => (
            <option key={opt.value} value={opt.value} disabled={opt.disabled}>
              {opt.label}
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-gray"
        />
      </div>
    );
  }
);

Select.displayName = "Select";
