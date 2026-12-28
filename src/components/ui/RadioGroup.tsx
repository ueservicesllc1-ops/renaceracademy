"use client";

import * as React from "react";
import { cn } from "@/lib/cn";

export interface RadioOption {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
}

export interface RadioGroupProps {
  name: string;
  value: string;
  onChange: (value: string) => void;
  options: RadioOption[];
  orientation?: "vertical" | "horizontal";
  className?: string;
}

export function RadioGroup({
  name,
  value,
  onChange,
  options,
  orientation = "vertical",
  className,
}: RadioGroupProps) {
  return (
    <div
      role="radiogroup"
      className={cn(
        "flex",
        orientation === "vertical" ? "flex-col gap-2.5" : "flex-row flex-wrap gap-4",
        className
      )}
    >
      {options.map((option) => {
        const isChecked = value === option.value;
        return (
          <label
            key={option.value}
            className={cn(
              "flex items-start gap-3 rounded-[2px] border px-3.5 py-2.5 cursor-pointer transition-colors",
              isChecked
                ? "border-gold bg-gold-tint/40"
                : "border-border-gray bg-white hover:border-charcoal/35",
              option.disabled && "opacity-50 cursor-not-allowed"
            )}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={isChecked}
              disabled={option.disabled}
              onChange={() => onChange(option.value)}
              className="mt-0.5 h-4 w-4 accent-charcoal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
            />
            <span className="flex flex-col">
              <span className="text-sm font-medium text-charcoal leading-snug">
                {option.label}
              </span>
              {option.description && (
                <span className="text-xs text-neutral-gray leading-relaxed">
                  {option.description}
                </span>
              )}
            </span>
          </label>
        );
      })}
    </div>
  );
}
