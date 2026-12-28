/**
 * Centralized Brand Asset Manifest
 * --------------------------------
 * Replace any `assetSrc` value with an approved production SVG/PNG path in
 * `/public/brand/` to swap brand marks globally without modifying application components.
 */

export type BrandLogoVariant =
  | "primary"
  | "secondary"
  | "icon"
  | "light"
  | "dark"
  | "social";

export interface BrandAssetEntry {
  variant: BrandLogoVariant;
  label: string;
  /** Optional static asset path; when null, the typographic treatment renders. */
  assetSrc: string | null;
  status: "temporary-typographic" | "placeholder-svg" | "approved";
  recommendedDimensions: string;
}

export const BRAND_ASSETS: Record<BrandLogoVariant, BrandAssetEntry> = {
  primary: {
    variant: "primary",
    label: "Primary Wordmark",
    assetSrc: null,
    status: "temporary-typographic",
    recommendedDimensions: "320 × 64 px (SVG)",
  },
  secondary: {
    variant: "secondary",
    label: "Secondary Stacked Lockup",
    assetSrc: null,
    status: "temporary-typographic",
    recommendedDimensions: "240 × 96 px (SVG)",
  },
  icon: {
    variant: "icon",
    label: "Monogram Icon",
    assetSrc: null,
    status: "temporary-typographic",
    recommendedDimensions: "64 × 64 px (SVG)",
  },
  light: {
    variant: "light",
    label: "Light Wordmark (for Dark Surfaces)",
    assetSrc: null,
    status: "temporary-typographic",
    recommendedDimensions: "320 × 64 px (SVG)",
  },
  dark: {
    variant: "dark",
    label: "Dark Wordmark (for Light Surfaces)",
    assetSrc: null,
    status: "temporary-typographic",
    recommendedDimensions: "320 × 64 px (SVG)",
  },
  social: {
    variant: "social",
    label: "Social Media Emblem",
    assetSrc: "/brand/social-logo.svg",
    status: "placeholder-svg",
    recommendedDimensions: "1080 × 1080 px (PNG/SVG)",
  },
};

export const FAVICON_ASSET = {
  src: "/brand/favicon.svg",
  status: "placeholder-svg" as const,
};
