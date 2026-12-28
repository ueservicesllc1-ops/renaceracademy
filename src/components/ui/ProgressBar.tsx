import * as React from "react";
import { cn } from "@/lib/cn";

export interface ProgressBarProps {
  value: number;
  max?: number;
  label?: string;
  showPercentage?: boolean;
  tone?: "gold" | "charcoal" | "success";
  className?: string;
}

const barToneClasses = {
  gold: "bg-gold",
  charcoal: "bg-charcoal",
  success: "bg-success",
};

export function ProgressBar({
  value,
  max = 100,
  label,
  showPercentage = true,
  tone = "gold",
  className,
}: ProgressBarProps) {
  const clamped = Math.min(100, Math.max(0, Math.round((value / max) * 100)));

  return (
    <div className={cn("w-full", className)}>
      {(label || showPercentage) && (
        <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
          {label && <span className="font-medium text-charcoal">{label}</span>}
          {showPercentage && (
            <span className="font-semibold text-neutral-gray">{clamped}%</span>
          )}
        </div>
      )}
      <div
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label ?? "Progress"}
        className="h-1.5 w-full overflow-hidden rounded-[1px] bg-border-gray"
      >
        <div
          className={cn("h-full transition-all duration-300", barToneClasses[tone])}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
