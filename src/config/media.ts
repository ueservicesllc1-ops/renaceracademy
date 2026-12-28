/**
 * Centralized Photography & Media Manifest
 * ----------------------------------------
 * Update any `src` path here to replace academy photography across all public
 * pages without editing individual components.
 */

export interface MediaAsset {
  src: string;
  alt: {
    es: string;
    en: string;
  };
  aspectRatio: string;
}

export const ACADEMY_MEDIA = {
  hero: {
    src: "/images/hero-conservatory.jpg",
    alt: {
      es: "Sala de ensayo contemporánea con piano de cola acústico e iluminación natural en RENACER MUSIC ACADEMY",
      en: "Sunlit contemporary conservatory rehearsal hall with an acoustic grand piano at RENACER MUSIC ACADEMY",
    },
    aspectRatio: "16/9",
  },
  inPersonStudio: {
    src: "/images/studio-classroom.jpg",
    alt: {
      es: "Aula y estudio presencial de música con guitarra acústica, micrófono de condensador y partituras",
      en: "In-person music academy studio classroom featuring an acoustic guitar, condenser microphone, and sheet music",
    },
    aspectRatio: "4/3",
  },
  onlineStudio: {
    src: "/images/program-music-production.jpg",
    alt: {
      es: "Entorno digital de aprendizaje musical con teclado MIDI, monitores de estudio y estación de trabajo de audio",
      en: "Digital music learning studio equipped with a MIDI keyboard, studio monitors, and audio workstation",
    },
    aspectRatio: "4/3",
  },
  programs: {
    piano: {
      src: "/images/program-piano.jpg",
      alt: {
        es: "Estudiante practicando piano acústico de cola con partituras en estudio luminoso",
        en: "Music student practicing on an acoustic grand piano with sheet music in a sunlit studio",
      },
      aspectRatio: "4/3",
    },
    guitar: {
      src: "/images/program-guitar.jpg",
      alt: {
        es: "Clase de guitarra acústica y eléctrica en aula contemporánea de música",
        en: "Acoustic and electric guitar lesson inside a contemporary music academy studio",
      },
      aspectRatio: "4/3",
    },
    bass: {
      src: "/images/program-bass.jpg",
      alt: {
        es: "Músico ejecutando bajo eléctrico de cuatro cuerdas en sala de ensayo",
        en: "Musician playing a four-string electric bass in a sunlit rehearsal studio",
      },
      aspectRatio: "4/3",
    },
    drums: {
      src: "/images/program-drums.jpg",
      alt: {
        es: "Batería acústica profesional en aula acondicionada para percusión",
        en: "Acoustic drum kit inside an acoustically treated music conservatory percussion room",
      },
      aspectRatio: "4/3",
    },
    singing: {
      src: "/images/program-singing.jpg",
      alt: {
        es: "Vocalista practicando técnica vocal frente a micrófono de estudio",
        en: "Vocalist practicing vocal technique at a studio condenser microphone",
      },
      aspectRatio: "4/3",
    },
    "music-production": {
      src: "/images/program-music-production.jpg",
      alt: {
        es: "Estudio de producción musical con controlador MIDI, interfaz de audio y monitores",
        en: "Music production studio desk with MIDI controller, audio interface, and studio monitors",
      },
      aspectRatio: "4/3",
    },
  },
} as const;

export type ProgramMediaSlug = keyof typeof ACADEMY_MEDIA.programs;
