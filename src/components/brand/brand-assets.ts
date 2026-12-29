/**
 * Centralized Brand Asset Manifest
 * --------------------------------
 * Official RENACER MUSIC ACADEMY logo assets (transparent dark & light PNGs).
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
  assetSrc: string | null;
  status: "temporary-typographic" | "placeholder-svg" | "approved";
  recommendedDimensions: string;
}

export const BRAND_ASSETS: Record<BrandLogoVariant, BrandAssetEntry> = {
  primary: {
    variant: "primary",
    label: "Primary Wordmark",
    assetSrc: "/brand/renacer-logo-dark.png",
    status: "approved",
    recommendedDimensions: "320 × 96 px (PNG)",
  },
  secondary: {
    variant: "secondary",
    label: "Secondary Stacked Lockup",
    assetSrc: "/brand/renacer-logo-dark.png",
    status: "approved",
    recommendedDimensions: "320 × 96 px (PNG)",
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
    assetSrc: "/brand/renacer-logo-light.png",
    status: "approved",
    recommendedDimensions: "320 × 96 px (PNG)",
  },
  dark: {
    variant: "dark",
    label: "Dark Wordmark (for Light Surfaces)",
    assetSrc: "/brand/renacer-logo-dark.png",
    status: "approved",
    recommendedDimensions: "320 × 96 px (PNG)",
  },
  social: {
    variant: "social",
    label: "Social Media Emblem",
    assetSrc: "/brand/renacer-logo.png",
    status: "approved",
    recommendedDimensions: "1080 × 1080 px (PNG)",
  },
};

export const FAVICON_ASSET = {
  src: "/brand/favicon.svg",
  status: "placeholder-svg" as const,
};
