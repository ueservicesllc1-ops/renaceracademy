import * as React from "react";
import { cn } from "@/lib/cn";

export interface AvatarProps {
  initials: string;
  name: string;
  src?: string;
  size?: "sm" | "md" | "lg";
  tone?: "dark" | "gold" | "ivory";
  className?: string;
}

const sizeClasses = {
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-14 w-14 text-base",
};

const toneClasses = {
  dark: "bg-charcoal text-ivory border-charcoal",
  gold: "bg-gold-tint text-deep-black border-gold/50",
  ivory: "bg-ivory text-charcoal border-border-gray",
};

export function Avatar({
  initials,
  name,
  src,
  size = "md",
  tone = "dark",
  className,
}: AvatarProps) {
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={name}
        className={cn(
          "rounded-[2px] border border-border-gray object-cover shrink-0",
          sizeClasses[size],
          className
        )}
      />
    );
  }

  return (
    <span
      aria-label={name}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-[2px] border font-sans font-semibold uppercase tracking-wider select-none",
        sizeClasses[size],
        toneClasses[tone],
        className
      )}
    >
      {initials.slice(0, 2)}
    </span>
  );
}
