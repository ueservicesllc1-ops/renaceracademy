# Brand Guidelines — RENACER MUSIC ACADEMY

## 1. Institution Identity

- **Official Name**: `RENACER MUSIC ACADEMY`
- **Official Tagline (EN)**: `"Music Education with Excellence and Purpose"`
- **Official Tagline (ES)**: `"Formación musical con excelencia y propósito."`

### Brand Personality
Professional · Elegant · Modern · Educational · Creative · Sophisticated · Welcoming · Trustworthy.

## 2. Logo & Brand Asset Architecture

Because no final approved logo artwork exists yet, Phase 01 implements a **temporary typographic brand treatment** (`RENACER` + `MUSIC ACADEMY` with a framed `R` monogram) backed by a centralized asset manifest so final artwork can be dropped in without editing any application components.

### Centralized Manifest
- Manifest file: `src/components/brand/brand-assets.ts`
- Component: `src/components/brand/BrandLogo.tsx`
- Static asset directory: `public/brand/`

### Supported Variants

| Variant | Usage | Current Status |
| --- | --- | --- |
| `primary` | Public header on light surfaces | Temporary typographic treatment |
| `secondary` | Auth pages, centered editorial lockups | Temporary stacked typographic treatment |
| `icon` | Collapsed dashboard sidebar, compact badges | Temporary framed `R` monogram |
| `light` | Dark surfaces (footer, dashboard sidebar) | Temporary light typographic treatment |
| `dark` | Light surfaces (explicit dark ink) | Temporary dark typographic treatment |
| `social` | Social media profile / OpenGraph emblem | Placeholder SVG (`/brand/social-logo.svg`) |
| Favicon | Browser tab icon | Placeholder SVG (`/brand/favicon.svg`) |

### Replacing Brand Assets Later
1. Place approved SVG/PNG files into `public/brand/`.
2. Update the `assetSrc` field for the corresponding variant in `src/components/brand/brand-assets.ts` and change `status` to `"approved"`.
3. `BrandLogo` will automatically render the approved asset everywhere across both the public website and all four private portals.

## 3. Content Integrity & Placeholder Policy

Per Phase 01 standards:
- No real faculty names, street addresses, phone numbers, testimonials, accreditation claims, or institutional history are invented.
- All provisional institutional details (contact info, faculty bios, tuition figures, sample dashboard records) are explicitly labeled as `[Placeholder]` or `Placeholder` in the UI.

## 4. Photography & Imagery Direction

Editorial photography should feature warm natural light, acoustic instruments, architectural timber, warm ivory walls, and charcoal accents—avoiding stock clichés, neon stage lighting, or cluttered backgrounds.
- Hero photograph: `public/images/hero-conservatory.jpg`
- Studio classroom photograph: `public/images/studio-classroom.jpg`
