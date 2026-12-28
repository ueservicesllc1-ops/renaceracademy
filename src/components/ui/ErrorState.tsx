import * as React from "react";
import { AlertTriangle } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "./Button";

export interface ErrorStateProps {
  title?: string;
  description?: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

export function ErrorState({
  title = "Unable to load this section",
  description = "An unexpected issue occurred while preparing this view. Please try again.",
  onRetry,
  retryLabel = "Try Again",
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center rounded-[2px] border border-error/25 bg-error-bg/60 px-6 py-10 text-center",
        className
      )}
    >
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-[2px] border border-error/25 bg-white text-error">
        <AlertTriangle className="h-5 w-5" />
      </div>
      <h3 className="font-display text-xl font-medium text-charcoal">
        {title}
      </h3>
      <p className="mt-1.5 max-w-md text-sm text-neutral-gray leading-relaxed">
        {description}
      </p>
      {onRetry && (
        <div className="mt-5">
          <Button variant="outline" size="sm" onClick={onRetry}>
            {retryLabel}
          </Button>
        </div>
      )}
    </div>
  );
}
