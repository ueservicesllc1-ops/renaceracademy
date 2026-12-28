# Design System — RENACER MUSIC ACADEMY

This document defines the visual language, design tokens, typography scale, spacing discipline, and responsive breakpoints established in Phase 01.

## 1. Design Philosophy

Renacer Music Academy is positioned as a premium contemporary music academy. Every interface decision prioritizes:

- **Architectural restraint**: Crisp `1px` borders (`#E7E5E0`), minimal corner radii (`2px`), and generous whitespace.
- **Editorial hierarchy**: High-contrast serif display headings paired with a clean geometric/humanist sans-serif UI typeface.
- **Purposeful Champagne Gold**: Gold (`#C5A46D`) is reserved for key CTAs, active navigation indicators, eyebrows, focus rings, and subtle highlights—never used as loud backgrounds or gradients.
- **Explicit anti-patterns avoided**: No excessive gradients, no neon colors, no glassmorphism, no heavy drop shadows, no overly rounded SaaS cards, and no visual clutter.

## 2. Color Palette

All tokens are defined in `src/app/globals.css` (`:root` and `@theme inline`) and mirrored in `src/config/brand.ts`.

### Primary Institutional Colors

| Token | CSS Variable | Hex | Intended Usage |
| --- | --- | --- | --- |
| Charcoal Black | `--color-charcoal` | `#171717` | Primary text, primary buttons, dark surfaces |
| Deep Black | `--color-deep-black` | `#101010` | Hero surfaces, footer, persistent dashboard sidebar |
| Champagne Gold | `--color-gold` | `#C5A46D` | Accents, eyebrows, active borders, gold CTAs, focus rings |
| Champagne Gold Hover | `--color-gold-hover` | `#B3925B` | Hover state for gold actions |
| Champagne Gold Tint | `--color-gold-tint` | `#F5EFE3` | Subtle badge fills, selected radio states, text selection |
| Warm Ivory | `--color-ivory` | `#F7F5F0` | Primary page canvas, secondary surfaces |
| White | `--color-white` | `#FFFFFF` | Cards, inputs, tables, sticky headers |
| Neutral Gray | `--color-neutral-gray` | `#777777` | Secondary text, captions, muted metadata |
| Border Gray | `--color-border-gray` | `#E7E5E0` | Hairline dividers, card borders, input strokes |

### Muted Semantic Colors

Calibrated to harmonize with Warm Ivory and Charcoal Black without introducing neon hues:

| Role | Foreground | Background |
| --- | --- | --- |
| Success | `#2F6B4F` | `#EEF5F1` |
| Warning | `#9A6B2F` | `#FBF5EC` |
| Error | `#9E3B3B` | `#FBF0F0` |
| Info | `#3B5B78` | `#EFF4F8` |

## 3. Typography

Loaded via Google Fonts in `src/app/layout.tsx` and mapped to CSS custom properties in `src/app/globals.css`:

- **Display Font**: `Cormorant Garamond` (`--font-display`, weights `400`, `500`, `600`, `700`) — used for display headlines, page titles, section titles, and card titles.
- **UI & Body Font**: `Plus Jakarta Sans` (`--font-sans`, weights `400`, `500`, `600`, `700`) — used for navigation, dashboards, forms, tables, labels, badges, and body copy.

### Hierarchy Scale

| Level | Class / Styling | Usage |
| --- | --- | --- |
| Display Heading | `.text-display-xl` (`clamp(2.5rem, 5vw, 4.25rem)`) | Homepage hero headline |
| Page Heading | `.text-page-heading` (`clamp(2rem, 3.5vw, 3rem)`) | Institutional page headers |
| Section Heading | `.text-section-heading` (`clamp(1.625rem, 2.6vw, 2.25rem)`) | Section titles |
| Card Title | `font-display text-xl font-medium` | Cards, program tiles, modals |
| Eyebrow / Label | `.text-eyebrow` (`0.72rem`, uppercase, `0.16em` tracking) | Category kickers, section labels |
| Body Text | `text-sm` / `text-base leading-relaxed` | Institutional copy and descriptions |
| Captions & Table Headers | `text-[11px]`–`text-xs` | Table column headings, timestamps, helper text |
| Buttons & Navigation | `text-xs`–`text-sm font-medium` | Header links, sidebar items, actions |

## 4. Spacing & Layout Grid

- **Container Max Width**: `max-w-7xl` (`80rem` / `1280px`) with responsive horizontal gutters (`px-4 sm:px-6 lg:px-8`).
- **Section Vertical Rhythm**: `py-14` to `py-24` on public pages; `p-4 sm:p-6 lg:p-8` inside dashboard shells.
- **Card Padding**: `sm` (`16px`), `md` (`24px`), `lg` (`32px`).
- **Corner Radius**: Strictly `rounded-[2px]` across buttons, cards, inputs, tables, and dialogs (circular only for status dots and spinners).

## 5. Responsive Breakpoints

Standard Tailwind CSS breakpoints are applied purposefully (re-architecting navigation and grids rather than shrinking desktop layouts):

- **Mobile (`< 640px`)**: Single-column grids, compact sticky top bars, slide-out mobile drawers, horizontally scrollable tables, touch-friendly `h-10` controls.
- **Tablet (`640px – 1023px`, `sm` / `md`)**: Two-column grids, drawer sidebar in private dashboards, expanded header actions.
- **Desktop (`1024px+`, `lg` / `xl`)**: Persistent collapsible sidebar (`w-68` expanded, `w-20` collapsed), full horizontal header with Programs dropdown, 3–4 column grids.
