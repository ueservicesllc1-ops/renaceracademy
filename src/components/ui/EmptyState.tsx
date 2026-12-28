import * as React from "react";
import { Inbox } from "lucide-react";
import { cn } from "@/lib/cn";

export interface EmptyStateProps {
  title: string;
  description: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  title,
  description,
  icon,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-[2px] border border-dashed border-border-gray bg-ivory/45 px-6 py-12 text-center",
        className
      )}
    >
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-[2px] border border-border-gray bg-white text-gold">
        {icon ?? <Inbox className="h-5 w-5" />}
      </div>
      <h3 className="font-display text-xl font-medium text-charcoal">
        {title}
      </h3>
      <p className="mt-1.5 max-w-md text-sm text-neutral-gray leading-relaxed">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
