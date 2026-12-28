export interface AcademicProgram {
  slug: "piano" | "guitar" | "bass" | "drums" | "singing" | "music-production";
  name: string;
  department: string;
  shortDescription: string;
  overview: string;
  modalities: Array<"In-Person" | "Online">;
  levels: string[];
  weeklyFormat: string;
  corePillars: string[];
  outcomes: string[];
}

export const ACADEMIC_PROGRAMS: AcademicProgram[] = [
  {
    slug: "piano",
    name: "Piano",
    department: "Keyboard Studies",
    shortDescription:
      "Classical technique, contemporary harmony, sight-reading, and expressive repertoire development.",
    overview:
      "A structured keyboard curriculum guiding students from foundational posture and touch through advanced harmonic accompaniment, solo performance, and ensemble musicianship.",
    modalities: ["In-Person", "Online"],
    levels: ["Foundations", "Intermediate", "Advanced", "Performance Track"],
    weeklyFormat: "Individual instrument studio + weekly musicianship lab [Placeholder]",
    corePillars: [
      "Technical control, articulation, and ergonomic hand mechanics",
      "Classical and contemporary repertoire mastery",
      "Sight-reading, ear training, and functional harmony",
      "Solo and ensemble performance readiness",
    ],
    outcomes: [
      "Confident command of graded repertoire across styles",
      "Fluency in chord voicings, accompaniment, and score reading",
      "Prepared recitals and formal faculty evaluations",
    ],
  },
  {
    slug: "guitar",
    name: "Guitar",
    department: "Strings & Contemporary",
    shortDescription:
      "Acoustic and electric technique, fretboard fluency, improvisation, and ensemble performance.",
    overview:
      "Comprehensive instruction spanning acoustic fingerstyle, electric tone craftsmanship, rhythm section precision, and melodic improvisation within a disciplined academic framework.",
    modalities: ["In-Person", "Online"],
    levels: ["Foundations", "Intermediate", "Advanced", "Performance Track"],
    weeklyFormat: "Individual instrument studio + ensemble workshop [Placeholder]",
    corePillars: [
      "Fretboard geometry, picking mechanics, and tone control",
      "Rhythm guitar, comping, and contemporary chord vocabulary",
      "Improvisation, phrasing, and stylistic versatility",
      "Live signal chain and studio recording preparation",
    ],
    outcomes: [
      "Precision across acoustic and electric performance contexts",
      "Reading standard notation, lead sheets, and charts",
      "Structured portfolio of recorded and live performances",
    ],
  },
  {
    slug: "bass",
    name: "Bass",
    department: "Rhythm Section",
    shortDescription:
      "Groove architecture, rhythmic precision, harmonic foundation, and modern ensemble leadership.",
    overview:
      "Focused training for electric bassists covering pocket discipline, harmonic voice-leading, stylistic versatility, and tight rhythmic communication with percussion and melodic instruments.",
    modalities: ["In-Person", "Online"],
    levels: ["Foundations", "Intermediate", "Advanced", "Performance Track"],
    weeklyFormat: "Individual instrument studio + rhythm section lab [Placeholder]",
    corePillars: [
      "Right- and left-hand technique, muting, and dynamic consistency",
      "Time feel, subdivision accuracy, and pocket awareness",
      "Harmonic literacy and walking/contemporary bass line construction",
      "Ensemble locking with drums and studio tracking",
    ],
    outcomes: [
      "Dependable time feel and dynamic control in live and studio settings",
      "Command of foundational and contemporary grooves",
      "Fluent chart reading and harmonic arrangement skills",
    ],
  },
  {
    slug: "drums",
    name: "Drums",
    department: "Percussion & Rhythm",
    shortDescription:
      "Rudimental mastery, limb independence, dynamic control, and stylistic groove fluency.",
    overview:
      "A disciplined percussion track uniting rudimental technique, acoustic drum set musicality, metronomic discipline, and real-world ensemble accompaniment.",
    modalities: ["In-Person", "Online"],
    levels: ["Foundations", "Intermediate", "Advanced", "Performance Track"],
    weeklyFormat: "Individual studio instruction + rhythm clinic [Placeholder]",
    corePillars: [
      "Stick control, rudiments, and ergonomic motion",
      "Four-way coordination and dynamic orchestration",
      "Stylistic vocabulary across contemporary and classic genres",
      "Chart reading, click-track discipline, and ensemble listening",
    ],
    outcomes: [
      "Consistent tempo control and expressive dynamic range",
      "Musical arrangement of grooves and transitions",
      "Confidence in live performance and studio sessions",
    ],
  },
  {
    slug: "singing",
    name: "Singing",
    department: "Vocal Studies",
    shortDescription:
      "Healthy vocal technique, breath management, pitch accuracy, and artistic interpretation.",
    overview:
      "Evidence-based vocal training designed to cultivate vocal longevity, tonal clarity, ear development, and confident stage presence across solo and ensemble singing.",
    modalities: ["In-Person", "Online"],
    levels: ["Foundations", "Intermediate", "Advanced", "Performance Track"],
    weeklyFormat: "Individual vocal coaching + ear training lab [Placeholder]",
    corePillars: [
      "Breath support, resonance, and vocal health fundamentals",
      "Intonation, pitch precision, and range integration",
      "Diction, phrasing, and stylistic interpretation",
      "Microphone technique and stage communication",
    ],
    outcomes: [
      "Sustainable vocal technique without strain",
      "Accurate sight-singing and harmonic ear skills",
      "Polished solo and vocal ensemble performance ability",
    ],
  },
  {
    slug: "music-production",
    name: "Music Production",
    department: "Audio & Contemporary Media",
    shortDescription:
      "DAW workflow, arrangement, recording engineering, mixing fundamentals, and creative production.",
    overview:
      "Modern production education combining musical arrangement with studio engineering, guiding students from composition and MIDI programming to multitrack recording and balanced mixes.",
    modalities: ["In-Person", "Online"],
    levels: ["Foundations", "Intermediate", "Advanced", "Studio Track"],
    weeklyFormat: "Project-based studio mentoring + listening critique [Placeholder]",
    corePillars: [
      "Digital Audio Workstation fluency and session architecture",
      "Contemporary arrangement, sound design, and MIDI orchestration",
      "Microphone placement, signal flow, and vocal/instrument tracking",
      "Critical listening, mixing balance, and delivery standards",
    ],
    outcomes: [
      "End-to-end production of original and arranged tracks",
      "Technical command of recording and mixing fundamentals",
      "Curated studio portfolio reviewed by academy faculty",
    ],
  },
];

export function getProgramBySlug(slug: string): AcademicProgram | undefined {
  return ACADEMIC_PROGRAMS.find((program) => program.slug === slug);
}
