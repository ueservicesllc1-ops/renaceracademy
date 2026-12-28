# Content Structure — RENACER MUSIC ACADEMY

## 1. Academic Scope Guardrails

- **Six Official Initial Programs**:
  1. Piano and Keyboard (`piano`)
  2. Acoustic and Electric Guitar (`guitar`)
  3. Electric Bass (`bass`)
  4. Drums and Percussion (`drums`)
  5. Singing and Vocal Training (`singing`)
  6. Music Production (`music-production`)
- **Integrated Music Theory**: Music theory, musical reading, rhythm & meter, harmony, ear training, and interpretation are integrated inside each applicable program—never offered as a standalone enrollment track.
- **Excluded Initial Tracks**: Music Direction and Worship Leadership are not offered in the initial phase and are not advertised as available programs.
- **Competency-Based Academic Levels**: Musical Initiation → Beginner → Intermediate → Advanced → Specialization. Advancement depends on faculty evaluations and demonstrable competencies, never solely on time elapsed.

## 2. Institutional Integrity & Placeholder Policy

- **No Fabricated Data**: No invented teachers, biographies, credentials, addresses, phone numbers, social handles, founding dates, founder stories, testimonials, or student statistics.
- **Faculty**: Reusable `FacultyCard` (`src/components/public/FacultyCard.tsx`) is ready; until official educators are registered, the directory displays a transparent empty state and a teacher recruitment CTA.
- **Testimonials**: Reusable `TestimonialsSection` (`src/components/public/TestimonialsSection.tsx`) automatically hides when no verified testimonials exist.
- **Tuition**: Proposed initial fees ($50 annual enrollment; $75 Music Kids, $110 Singing, $125 Individual Instrument, $150 Music Production) are clearly marked as preliminary and subject to confirmation.

## 3. Centralized Media Manifest (`src/config/media.ts`)

All public photography is managed from `ACADEMY_MEDIA`:
- `/images/hero-conservatory.jpg` (16:9 hero)
- `/images/studio-classroom.jpg` (4:3 in-person studio)
- `/images/program-piano.jpg` (4:3 Piano & Keyboard)
- `/images/program-guitar.jpg` (4:3 Acoustic & Electric Guitar)
- `/images/program-bass.jpg` (4:3 Electric Bass)
- `/images/program-drums.jpg` (4:3 Drums & Percussion)
- `/images/program-singing.jpg` (4:3 Singing & Vocal Training)
- `/images/program-music-production.jpg` (4:3 Music Production & Online Studio)
