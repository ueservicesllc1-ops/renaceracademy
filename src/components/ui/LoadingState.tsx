import * as React from "react";
import { cn } from "@/lib/cn";

export interface LoadingStateProps {
  label?: string;
  variant?: "spinner" | "skeleton";
  className?: string;
}

export function LoadingState({
  label = "Loading academic view...",
  variant = "spinner",
  className,
}: LoadingStateProps) {
  if (variant === "skeleton") {
    return (
      <div
        role="status"
        aria-label={label}
        className={cn("space-y-3 animate-pulse", className)}
      >
        <div className="h-4 w-1/3 rounded-[2px] bg-border-gray" />
        <div className="h-10 w-full rounded-[2px] bg-border-gray/70" />
        <div className="h-10 w-5/6 rounded-[2px] bg-border-gray/50" />
      </div>
    );
  }

  return (
    <div
      role="status"
      className={cn(
        "flex flex-col items-center justify-center gap-3 py-10 text-center",
        className
      )}
    >
      <span
        aria-hidden="true"
        className="h-6 w-6 animate-spin rounded-full border-2 border-border-gray border-t-gold"
      />
      <p className="text-xs uppercase tracking-[0.12em] text-neutral-gray">
        {label}
      </p>
    </div>
  );
}
