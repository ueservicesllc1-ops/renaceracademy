# Bilingual Architecture (i18n) — RENACER MUSIC ACADEMY

## 1. Design Goals

- Full support for **Spanish (`es`)** and **English (`en`)** across the entire public website without duplicating page files.
- **Default Language**: Spanish (`es`) on initial visit (`DEFAULT_LOCALE = "es"` in `src/i18n/types.ts`).
- **Persistence**: Selected language is saved in `localStorage` (`renacer_academy_locale`) and synced to `document.documentElement.lang` so the chosen language persists across navigation and reloads.
- **Untranslated Brand Names**: `RENACER MUSIC ACADEMY` and `RENACER MUSIC CAMPUS` remain unchanged in both languages.

## 2. File Structure

| File | Responsibility |
| --- | --- |
| `src/i18n/types.ts` | `Locale` union (`"es" \| "en"`), `DEFAULT_LOCALE`, storage key |
| `src/i18n/LanguageContext.tsx` | `LanguageProvider` and `useLanguage()` hook (`{ locale, setLocale, t }`) |
| `src/i18n/dictionaries/es.ts` | Complete Spanish dictionary + `PublicDictionary` TypeScript contract |
| `src/i18n/dictionaries/en.ts` | Complete English dictionary strictly typed to `PublicDictionary` |
| `src/i18n/programs-content.ts` | Complete bilingual content for all 6 official academic program detail pages |
| `src/config/media.ts` | Bilingual `alt: { es, en }` metadata for all institutional photographs |

## 3. Language Switcher UX

- Accessible `ES | EN` toggle in `PublicHeader` (visible on desktop, tablet, and mobile viewports).
- Updates all public navigation, headings, body copy, program cards, form labels, validation errors, modals, and footer links immediately with zero page reload.

## 4. Future Expansion

Because all dictionaries are strictly typed to `PublicDictionary`, adding URL-prefixed locale routing (`/es/...`, `/en/...`) or server-side cookie locale negotiation in a future phase can reuse the exact same dictionaries and program content modules without rewriting UI components.
