# Public Institutional Website — RENACER MUSIC ACADEMY

Phase 02 transforms the public-facing site (`src/app/(public)/`) into a complete, bilingual, SEO-ready institutional website for **RENACER MUSIC ACADEMY** (New Jersey, United States), specializing in Christian music education for children, teenagers, and adults across in-person and online modalities.

## Completed Public Routes (16 Routes)

| Route | Server Page | Bilingual Client View | Notes |
| --- | --- | --- | --- |
| `/` | `src/app/(public)/page.tsx` | `HomePageView.tsx` | Complete sections A–L |
| `/about` | `src/app/(public)/about/page.tsx` | `AboutPageView.tsx` | Mission, vision, 7 institutional values, hybrid model |
| `/programs` | `src/app/(public)/programs/page.tsx` | `ProgramsCatalogView.tsx` | Six official programs with integrated theory note |
| `/programs/piano` | `src/app/(public)/programs/[slug]/page.tsx` | `ProgramDetailView.tsx` | 12-section Piano & Keyboard detail + Course JSON-LD |
| `/programs/guitar` | `src/app/(public)/programs/[slug]/page.tsx` | `ProgramDetailView.tsx` | 12-section Acoustic & Electric Guitar detail |
| `/programs/bass` | `src/app/(public)/programs/[slug]/page.tsx` | `ProgramDetailView.tsx` | 12-section Electric Bass detail |
| `/programs/drums` | `src/app/(public)/programs/[slug]/page.tsx` | `ProgramDetailView.tsx` | 12-section Drums & Percussion detail |
| `/programs/singing` | `src/app/(public)/programs/[slug]/page.tsx` | `ProgramDetailView.tsx` | 12-section Singing & Vocal Training detail |
| `/programs/music-production` | `src/app/(public)/programs/[slug]/page.tsx` | `ProgramDetailView.tsx` | 12-section Music Production detail |
| `/faculty` | `src/app/(public)/faculty/page.tsx` | `FacultyPageView.tsx` | Instrument/specialty/area filters, empty verified roster, educator recruitment CTA |
| `/online-learning` | `src/app/(public)/online-learning/page.tsx` | `OnlineLearningPageView.tsx` | Virtual modalities and future `RENACER MUSIC CAMPUS` |
| `/tuition` | `src/app/(public)/tuition/page.tsx` | `TuitionPageView.tsx` | Proposed rates ($50 annual; $75 / $110 / $125 / $150 monthly) clearly marked preliminary |
| `/admissions` | `src/app/(public)/admissions/page.tsx` | `AdmissionsPageView.tsx` | Requirements, 6 steps, age groups, FAQs, validated demo form |
| `/contact` | `src/app/(public)/contact/page.tsx` | `ContactPageView.tsx` | Validated inquiry form (with optional phone & inquiry type) + contact placeholders |
| `/login` | `src/app/(public)/login/page.tsx` | `AuthPageView.tsx` | Bilingual sign-in preview + portal shell links |
| `/register` | `src/app/(public)/register/page.tsx` | `AuthPageView.tsx` | Bilingual registration preview |

## Remaining Backend Integration Requirements (Deferred to Future Phases)

- Firebase Authentication for `/login`, `/register`, and role-protected `/admin`, `/teacher`, `/student`, `/parent` routes.
- Firestore persistence for admissions applications, contact inquiries, faculty directory records, and verified testimonials.
- Payment processing and automated billing for enrollment fees and monthly tuition.
- `RENACER MUSIC CAMPUS` live course/lesson delivery and progress sync.
