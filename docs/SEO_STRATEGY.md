# SEO Strategy — RENACER MUSIC ACADEMY

## 1. Metadata Architecture

Centralized in `src/config/seo.ts` (`buildPageMetadata`) and `src/app/layout.tsx`:

- **Unique Titles & Descriptions**: Every public route defines a dedicated page title (formatted via `%s | RENACER MUSIC ACADEMY`) and natural description referencing New Jersey, United States, hybrid in-person/online delivery, and relevant academic programs.
- **Canonical URLs**: Every page sets `alternates.canonical` derived from `NEXT_PUBLIC_SITE_URL` (defaults to `https://renacermusicacademy.example` until production domain is configured).
- **Open Graph & Twitter Cards**: Configured site-wide and overridden per program page with each program's dedicated photograph.

## 2. Crawlability & Indexing

- **Sitemap**: Dynamically generated at `/sitemap.xml` via `src/app/sitemap.ts`, covering all 16 public routes (including all 6 `/programs/[slug]` static paths).
- **Robots**: Generated at `/robots.txt` via `src/app/robots.ts`, allowing indexing of all public routes while disallowing private portal shells (`/admin`, `/teacher`, `/student`, `/parent`).

## 3. Structured Data (JSON-LD)

Rendered via `src/components/seo/StructuredData.tsx`:
- **Root Layout (`MusicSchool`)**: Declares institution name, description, `areaServed` (New Jersey, United States), `availableLanguage` (`Spanish`, `English`), and `knowsAbout` (the 6 official programs). No fabricated street address or institutional rating is included.
- **Program Detail Pages (`Course`)**: Each `/programs/[slug]` page emits a `Course` schema linked to the `MusicSchool` provider, bilingual languages, and the 5 academic levels.

## 4. Accessibility & Semantic HTML

- Single `<h1>` per page, semantic `<header>`, `<nav>`, `<main>`, `<section>`, `<article>`, and `<footer>` landmarks.
- Descriptive localized `alt` text for every photograph stored centrally in `src/config/media.ts`.
