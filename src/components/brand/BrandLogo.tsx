import Link from "next/link";
import { BRAND } from "@/config/brand";
import { BRAND_ASSETS, type BrandLogoVariant } from "./brand-assets";
import { cn } from "@/lib/cn";

export interface BrandLogoProps {
  variant?: BrandLogoVariant;
  href?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function BrandLogo({
  variant = "primary",
  href,
  size = "md",
  className,
}: BrandLogoProps) {
  const asset = BRAND_ASSETS[variant];
  const isLightOnDark = variant === "light";

  const sizeMap = {
    sm: {
      title: "text-base tracking-[0.22em]",
      subtitle: "text-[9px] tracking-[0.26em]",
      iconBox: "h-8 w-8 text-sm",
      imgHeight: "h-7 sm:h-9 md:h-10",
    },
    md: {
      title: "text-lg sm:text-xl tracking-[0.24em]",
      subtitle: "text-[10px] tracking-[0.28em]",
      iconBox: "h-9 w-9 text-base",
      imgHeight: "h-11 sm:h-12",
    },
    lg: {
      title: "text-2xl sm:text-3xl tracking-[0.26em]",
      subtitle: "text-[11px] tracking-[0.32em]",
      iconBox: "h-12 w-12 text-xl",
      imgHeight: "h-14 sm:h-16",
    },
  }[size];

  const renderMark = () => {
    if (asset.assetSrc && variant !== "social") {
      return (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={asset.assetSrc}
          alt={BRAND.name}
          className={cn(sizeMap.imgHeight, "w-auto object-contain")}
        />
      );
    }

    if (variant === "icon") {
      return (
        <span
          aria-label={BRAND.name}
          className={cn(
            "inline-flex items-center justify-center border border-gold bg-deep-black font-display font-medium text-ivory select-none",
            sizeMap.iconBox
          )}
        >
          R
        </span>
      );
    }

    if (variant === "social") {
      return (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={asset.assetSrc ?? "/brand/social-logo.svg"}
          alt={`${BRAND.name} Social Mark`}
          className={cn("h-12 w-12 border border-border-gray object-cover", className)}
        />
      );
    }

    if (variant === "secondary") {
      return (
        <span className="inline-flex flex-col items-center text-center select-none">
          <span
            className={cn(
              "font-display font-semibold uppercase leading-none text-charcoal",
              sizeMap.title
            )}
          >
            {BRAND.shortName}
          </span>
          <span className="my-1.5 h-px w-10 bg-gold" aria-hidden="true" />
          <span
            className={cn(
              "font-sans font-semibold uppercase leading-none text-neutral-gray",
              sizeMap.subtitle
            )}
          >
            {BRAND.subtitle}
          </span>
        </span>
      );
    }

    return (
      <span className="inline-flex items-center gap-3 select-none">
        <span
          aria-hidden="true"
          className={cn(
            "inline-flex items-center justify-center border font-display font-medium leading-none transition-colors",
            sizeMap.iconBox,
            isLightOnDark
              ? "border-gold/80 bg-transparent text-ivory"
              : "border-gold bg-deep-black text-ivory"
          )}
        >
          R
        </span>
        <span className="flex flex-col leading-none">
          <span
            className={cn(
              "font-display font-semibold uppercase leading-none",
              sizeMap.title,
              isLightOnDark ? "text-ivory" : "text-charcoal"
            )}
          >
            {BRAND.shortName}
          </span>
          <span
            className={cn(
              "mt-1 font-sans font-semibold uppercase leading-none",
              sizeMap.subtitle,
              isLightOnDark ? "text-gold" : "text-neutral-gray"
            )}
          >
            {BRAND.subtitle}
          </span>
        </span>
      </span>
    );
  };

  if (href) {
    return (
      <Link
        href={href}
        className={cn(
          "inline-flex items-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold",
          className
        )}
      >
        {renderMark()}
      </Link>
    );
  }

  return <div className={cn("inline-flex items-center", className)}>{renderMark()}</div>;
}
