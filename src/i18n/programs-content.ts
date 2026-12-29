import type { ProgramMediaSlug } from "@/config/media";
import type { Locale } from "./types";

export interface LocalizedProgramDetail {
  slug: ProgramMediaSlug;
  name: string;
  department: string;
  shortDescription: string;
  audience: string;
  keyAreas: string[];
  introduction: string;
  objectives: string[];
  skills: string[];
  curriculumModules: Array<{ title: string; detail: string }>;
  integratedTheory: string[];
  methodology: string;
  inPersonDetails: string;
  onlineDetails: string;
  idealStudent: string[];
  faqs: Array<{ q: string; a: string }>;
  seoTitle: string;
  seoDescription: string;
}

const PROGRAMS_ES: Record<ProgramMediaSlug, LocalizedProgramDetail> = {
  piano: {
    slug: "piano",
    name: "Piano y Teclado",
    department: "Estudios de Teclado",
    shortDescription:
      "Técnica instrumental, dominio del teclado, lectura musical, armonía, acompañamiento e interpretación.",
    audience: "Niños, adolescentes y adultos",
    keyAreas: ["Técnica de teclado", "Lectura musical", "Armonía y acompañamiento", "Interpretación"],
    introduction:
      "El programa de Piano y Teclado desarrolla una base técnica saludable y expresiva que une el dominio del piano acústico con la versatilidad del teclado contemporáneo, preparando al estudiante para interpretar repertorio solista y acompañar con solidez armónica.",
    objectives: [
      "Desarrollar postura ergonómica, independencia de manos y control dinámico sobre el teclado.",
      "Dominar lectura en clave de sol y clave de fa junto con cifrado armónico contemporáneo.",
      "Aplicar progresiones armónicas, voicings y acompañamientos en contextos solistas y de ensamble.",
      "Interpretar repertorio graduado con claridad expresiva y sentido musical.",
    ],
    skills: [
      "Articulación, digitación y coordinación bimanual",
      "Lectura a primera vista y lectura de cifrado",
      "Acompañamiento rítmico-armónico en piano y teclado",
      "Control del pedal de sustain y balance sonoro",
      "Uso musical de timbres y capas en teclado contemporáneo",
    ],
    curriculumModules: [
      { title: "Fundamentos Técnicos", detail: "Postura, peso del brazo, escalas, arpegios y ejercicios de agilidad." },
      { title: "Lectura y Lenguaje", detail: "Lectura progresiva de partituras, compases y estructuras de acordes." },
      { title: "Armonía Aplicada", detail: "Inversiones, enlaces de acordes, voicings abiertos y conducción de voces." },
      { title: "Repertorio e Interpretación", detail: "Estudio de piezas clásicas y contemporáneas con foco en fraseo y dinámica." },
    ],
    integratedTheory: [
      "Teoría musical y construcción de escalas mayores, menores y modos",
      "Lectura musical en doble pentagrama y cifrado americano",
      "Armonía funcional, cadencias e inversiones en el teclado",
      "Entrenamiento auditivo armónico y reconocimiento de progresiones",
    ],
    methodology:
      "Cada clase combina calentamiento técnico dirigido, lectura aplicada, desarrollo armónico y trabajo de repertorio, complementado con ejercicios semanales y evaluaciones por competencias.",
    inPersonDetails:
      "Clases presenciales en New Jersey con corrección postural directa, trabajo sobre teclado/piano y talleres prácticos de acompañamiento.",
    onlineDetails:
      "Sesiones en vivo con cámara orientada al teclado, partituras digitales y lecciones grabadas de refuerzo mediante RENACER MUSIC CAMPUS.",
    idealStudent: [
      "Principiantes que desean aprender piano desde cero con método formal.",
      "Tecladistas autodidactas que buscan fortalecer lectura, técnica y armonía.",
      "Niños, jóvenes y adultos interesados en acompañar o interpretar con excelencia.",
    ],
    faqs: [
      {
        q: "¿Necesito un piano acústico para empezar?",
        a: "No es obligatorio. Un piano digital o teclado de 88 teclas contrapesadas con pedal sustain es ideal para practicar en casa.",
      },
      {
        q: "¿Se enseña solo música clásica o también teclado contemporáneo?",
        a: "Combinamos fundamentos técnicos sólidos con lectura tradicional, cifrado armónico y acompañamiento contemporáneo.",
      },
    ],
    seoTitle: "Programa de Piano y Teclado en New Jersey y Online",
    seoDescription:
      "Aprende piano y teclado en RENACER MUSIC ACADEMY con técnica, lectura musical, armonía integrada e interpretación en modalidad presencial en New Jersey u online.",
  },
  guitar: {
    slug: "guitar",
    name: "Guitarra Acústica y Eléctrica",
    department: "Cuerdas y Contemporáneo",
    shortDescription:
      "Guitarra acústica y eléctrica, técnica, acordes, escalas, lectura musical y ejecución práctica.",
    audience: "Niños, adolescentes y adultos",
    keyAreas: ["Acústica y eléctrica", "Acordes y escalas", "Lectura musical", "Ejecución práctica"],
    introduction:
      "Nuestro programa de Guitarra Acústica y Eléctrica integra técnica limpia de mano izquierda y derecha, dominio del diapasón, vocabulario armónico y ejecución en vivo tanto en contextos acústicos como eléctricos.",
    objectives: [
      "Construir precisión técnica en rasgueo, arpegios, púa alternada y digitación limpia.",
      "Comprender la geometría del diapasón a través de escalas, tríadas y acordes extendidos.",
      "Leer gráficos rítmicos, notación estándar y cifrados de acompañamiento.",
      "Desarrollar criterio tonal, dinámica y seguridad al tocar en ensamble.",
    ],
    skills: [
      "Técnica acústica (fingerstyle, rasgueo y acompañamiento rítmico)",
      "Técnica eléctrica (control de dinámica, articulación y fraseo melódico)",
      "Dominio de escalas pentatónicas, diatónicas y tríadas en todo el mástil",
      "Lectura rítmica y lectura de charts de ensayo",
      "Construcción consciente de tono y cadena de señal",
    ],
    curriculumModules: [
      { title: "Mecánica y Técnica", detail: "Postura, púa, arpegios, coordinación y limpieza en los cambios de acordes." },
      { title: "Mapeo del Diapasón", detail: "Sistema de acordes móviles, tríadas, escalas y conexión de posiciones." },
      { title: "Rítmica y Acompañamiento", detail: "Patrones rítmicos contemporáneos, síncopas y acompañamiento musical." },
      { title: "Interpretación y Ensamble", detail: "Arreglos acústicos, líneas melódicas eléctricas y ejecución con banda." },
    ],
    integratedTheory: [
      "Intervalos y construcción de acordes directamente sobre el diapasón",
      "Ritmo, subdivisiones y lectura de patrones de rasgueo",
      "Armonía diatónica y transposición práctica con y sin cejilla",
      "Entrenamiento auditivo melódico y reconocimiento de acordes",
    ],
    methodology:
      "Aprendizaje progresivo que equilibra ejercicios técnicos breves, comprensión armónica visual en el mástil y aplicación inmediata en canciones y estudios prácticos.",
    inPersonDetails:
      "Sesiones prácticas en New Jersey con corrección directa de postura, pulsación y talleres de ensamble acústico y eléctrico.",
    onlineDetails:
      "Clases en vivo con enfoque claro en ambas manos, guías PDF de diagramas y pistas de práctica guiada.",
    idealStudent: [
      "Estudiantes sin experiencia previa con guitarra acústica o eléctrica.",
      "Guitarristas que dominan acordes básicos pero desean avanzar hacia escalas, lectura y mejor sonido.",
      "Jóvenes y adultos que desean tocar con solidez en grupo o como solistas.",
    ],
    faqs: [
      {
        q: "¿Debo empezar con guitarra acústica antes de tocar eléctrica?",
        a: "No necesariamente. Puedes iniciar con guitarra acústica o eléctrica según tu objetivo, manteniendo una técnica base sólida.",
      },
      {
        q: "¿Qué tamaño de guitarra se recomienda para niños?",
        a: "Durante la orientación de admisión recomendamos el tamaño adecuado (1/2, 3/4 o estándar) según la edad y estatura.",
      },
    ],
    seoTitle: "Programa de Guitarra Acústica y Eléctrica en New Jersey y Online",
    seoDescription:
      "Estudia guitarra acústica y eléctrica en RENACER MUSIC ACADEMY: técnica, acordes, escalas, lectura musical y ejecución práctica presencial u online.",
  },
  bass: {
    slug: "bass",
    name: "Bajo Eléctrico",
    department: "Sección Rítmica",
    shortDescription:
      "Técnica de bajo, ritmo, groove, armonía, acompañamiento musical y ejecución en ensamble.",
    audience: "Adolescentes, adultos y niños (con instrumento adecuado)",
    keyAreas: ["Técnica y muting", "Ritmo y groove", "Armonía funcional", "Ensamble"],
    introduction:
      "El programa de Bajo Eléctrico forma bajistas capaces de sostener la base rítmica y armónica de cualquier ensamble, desarrollando pulso firme, sonido limpio, criterio armónico y comunicación musical con la batería.",
    objectives: [
      "Desarrollar pulsación consistente, control de silencios (muting) y ergonomía en ambas manos.",
      "Dominar el sentido del pulso, el groove y el acoplamiento con la batería.",
      "Construir líneas de bajo musicales basadas en armonía, arpegios y notas de paso.",
      "Leer gráficos rítmicos, cifrados y notación en clave de fa.",
    ],
    skills: [
      "Pulsación de dedos (fingerstyle) y control dinámico uniforme",
      "Acoplamiento rítmico (pocket) con metrónomo y batería",
      "Arpegios, escalas y conducción melódica de bajos",
      "Lectura de clave de fa y charts contemporáneos",
      "Acompañamiento estilístico en diversos géneros musicales",
    ],
    curriculumModules: [
      { title: "Sonido y Técnica Base", detail: "Postura, ataque limpio, apagado de cuerdas y resistencia técnica." },
      { title: "Ritmo y Pocket", detail: "Subdivisiones, síncopas, notas fantasma y bloqueo con el bombo." },
      { title: "Armonía para Bajistas", detail: "Fundamentales, quintas, inversiones, arpegios y líneas caminantes." },
      { title: "Aplicación en Ensamble", detail: "Dinámica de banda, transiciones y grabación de líneas sólidas." },
    ],
    integratedTheory: [
      "Lectura en clave de fa y notación rítmica de precisión",
      "Armonía aplicada: relación entre bajo y acordes extendidos",
      "Ritmo, métrica y desplazamiento de acentos",
      "Entrenamiento auditivo enfocado en graves y progresiones",
    ],
    methodology:
      "Enfoque eminentemente práctico con uso sistemático de metrónomo, pistas de batería reales y análisis armónico aplicado directamente al mástil del bajo.",
    inPersonDetails:
      "Clases presenciales en New Jersey con amplificación adecuada, trabajo de precisión rítmica y práctica con sección rítmica.",
    onlineDetails:
      "Clases en vivo con audio directo claro, pistas de batería descargables y seguimiento semanal de progreso.",
    idealStudent: [
      "Estudiantes interesados en convertirse en el pilar rítmico-armónico de una banda.",
      "Músicos que desean mejorar su tiempo, limpieza y creatividad al crear líneas de bajo.",
      "Adolescentes y adultos que buscan formación estructurada en bajo eléctrico.",
    ],
    faqs: [
      {
        q: "¿Es mejor comenzar con un bajo de 4 o 5 cuerdas?",
        a: "Ambos son bienvenidos; el bajo de 4 cuerdas es excelente para iniciar, y también orientamos a estudiantes que ya tocan 5 cuerdas.",
      },
      {
        q: "¿Se trabaja la lectura en clave de fa?",
        a: "Sí, la lectura en clave de fa y el cifrado rítmico se introducen de forma progresiva y práctica.",
      },
    ],
    seoTitle: "Programa de Bajo Eléctrico en New Jersey y Online",
    seoDescription:
      "Formación profesional en bajo eléctrico en RENACER MUSIC ACADEMY: técnica, groove, armonía, acompañamiento y ensamble presencial en New Jersey u online.",
  },
  drums: {
    slug: "drums",
    name: "Batería y Percusión",
    department: "Percusión y Ritmo",
    shortDescription:
      "Coordinación, ritmo, rudimentos, precisión de tiempo, estilos musicales y ejecución en ensamble.",
    audience: "Niños, adolescentes y adultos",
    keyAreas: ["Coordinación", "Rudimentos", "Precisión de tiempo", "Estilos y ensamble"],
    introduction:
      "El programa de Batería y Percusión cultiva bateristas musicales, precisos y versátiles. Desde la técnica de baquetas y rudimentos hasta la independencia de extremidades y el control dinámico en grupo, cada nivel fortalece el sentido musical del ritmo.",
    objectives: [
      "Desarrollar agarre saludable, control de rebote y dominio progresivo de rudimentos.",
      "Construir independencia y coordinación fluida entre manos y pies.",
      "Consolidar estabilidad de tempo, subdivisiones y manejo del metrónomo.",
      "Aplicar vocabulario rítmico y dinámica musical en contextos de ensamble.",
    ],
    skills: [
      "Técnica de caja, rudimentos esenciales y control dinámico",
      "Independencia de cuatro extremidades en batería acústica o electrónica",
      "Lectura rítmica y escritura básica de patrones de batería",
      "Transiciones musicales (fills) y manejo de forma de canciones",
      "Escucha activa y acoplamiento con el bajo y la banda",
    ],
    curriculumModules: [
      { title: "Técnica y Rudimentos", detail: "Control de baquetas, golpes simples, dobles, paradiddles y acentos." },
      { title: "Independencia y Groove", detail: "Construcción de ritmos base, ostinatos y control de hi-hat y bombo." },
      { title: "Lectura Rítmica", detail: "Notación de batería, compases simples/compuestos y lectura de charts." },
      { title: "Musicalidad y Estilos", detail: "Dinámica, arreglos de sección, click-track y ejecución en ensamble." },
    ],
    integratedTheory: [
      "Ritmo, métrica, subdivisiones binarias y ternarias",
      "Lectura rítmica y notación estándar de percusión",
      "Forma musical, fraseo de 4 y 8 compases y dinámica",
      "Entrenamiento auditivo rítmico y reconocimiento de estructuras",
    ],
    methodology:
      "Trabajo estructurado en pad de práctica y batería completa, priorizando la precisión rítmica, la relajación física y la musicalidad al servicio de la canción.",
    inPersonDetails:
      "Aulas acondicionadas en New Jersey con batería acústica, trabajo directo de postura y talleres rítmicos.",
    onlineDetails:
      "Clases en vivo compatibles con batería acústica, electrónica o pad de práctica inicial, acompañadas de partituras y pistas con metrónomo.",
    idealStudent: [
      "Niños y jóvenes con energía rítmica que necesitan método y disciplina.",
      "Bateristas empíricos que desean perfeccionar tempo, lectura y técnica.",
      "Adultos que desean aprender batería de forma estructurada y saludable.",
    ],
    faqs: [
      {
        q: "¿Puedo comenzar con un pad de práctica o batería electrónica?",
        a: "Sí. Un pad de práctica con baquetas es suficiente para los fundamentos iniciales, y una batería electrónica o acústica facilita el avance en niveles posteriores.",
      },
      {
        q: "¿Se enseña a tocar con metrónomo?",
        a: "Sí, el desarrollo del tiempo interno y el uso musical del metrónomo son pilares desde el nivel Principiante.",
      },
    ],
    seoTitle: "Programa de Batería y Percusión en New Jersey y Online",
    seoDescription:
      "Clases estructuradas de batería y percusión en RENACER MUSIC ACADEMY: coordinación, rudimentos, tiempo, estilos y ensamble presencial u online.",
  },
  singing: {
    slug: "singing",
    name: "Canto y Formación Vocal",
    department: "Estudios Vocales",
    shortDescription:
      "Respiración, técnica vocal, afinación, interpretación, desarrollo vocal y expresión musical.",
    audience: "Niños, adolescentes y adultos",
    keyAreas: ["Respiración y apoyo", "Técnica vocal", "Afinación", "Interpretación"],
    introduction:
      "El programa de Canto y Formación Vocal está diseñado para desarrollar una voz saludable, afinada y expresiva. Mediante pedagogía vocal moderna y cuidado anatómico, cada estudiante fortalece su respiración, resonancia, rango e interpretación artística.",
    objectives: [
      "Establecer respiración diafragmática eficiente y apoyo vocal sin tensión.",
      "Mejorar afinación, estabilidad tonal y transición equilibrada entre registros.",
      "Desarrollar dicción clara, fraseo musical y expresión interpretativa auténtica.",
      "Integrar entrenamiento auditivo y lectura melódica básica aplicada al canto.",
    ],
    skills: [
      "Control respiratorio, postura y calentamiento vocal preventivo",
      "Afinación precisa y ampliación progresiva del registro cómodo",
      "Resonancia, proyección natural y cuidado de la salud vocal",
      "Interpretación escénica y técnica de micrófono",
      "Canto solista y armonización en ensamble vocal",
    ],
    curriculumModules: [
      { title: "Fisiología y Respiración", detail: "Postura, dosificación del aire, relajación laríngea e higiene vocal." },
      { title: "Técnica y Registros", detail: "Vocalizaciones progresivas, voz de pecho, voz mixta y voz de cabeza." },
      { title: "Oído y Afinación", detail: "Entonación de intervalos, escalas, armonías vocales y precisión rítmica." },
      { title: "Repertorio e Interpretación", detail: "Estudio de canciones, dinámica, emoción auténtica y presencia escénica." },
    ],
    integratedTheory: [
      "Entrenamiento auditivo, entonación de intervalos y memoria melódica",
      "Lectura melódica progresiva y reconocimiento de tonalidades",
      "Ritmo, fraseo y subdivisión aplicada al texto cantado",
      "Fundamentos de armonía vocal para coros y segundas voces",
    ],
    methodology:
      "Cada sesión se adapta a la tesitura y edad del estudiante, combinando ejercicios de técnica vocal saludable, entrenamiento del oído y trabajo interpretativo sobre repertorio seleccionado.",
    inPersonDetails:
      "Sesiones vocales en New Jersey con acompañamiento en piano, práctica de micrófono y retroalimentación acústica directa.",
    onlineDetails:
      "Clases en vivo con pistas de vocalización enviadas para práctica semanal y seguimiento constante de la evolución vocal.",
    idealStudent: [
      "Personas que desean aprender a cantar con afinación y técnica desde nivel inicial.",
      "Cantantes que experimentan fatiga vocal y buscan una técnica saludable y sostenible.",
      "Niños, jóvenes y adultos interesados en canto solista o ensamble vocal.",
    ],
    faqs: [
      {
        q: "¿A qué edad pueden empezar los niños en canto?",
        a: "Adaptamos el repertorio y la técnica según el desarrollo vocal de cada edad, cuidando siempre la salud de la voz infantil y juvenil.",
      },
      {
        q: "¿Necesito saber leer partituras para estudiar canto?",
        a: "No es requisito inicial. La lectura melódica y el entrenamiento auditivo se integran progresivamente durante el programa.",
      },
    ],
    seoTitle: "Programa de Canto y Formación Vocal en New Jersey y Online",
    seoDescription:
      "Desarrolla tu voz en RENACER MUSIC ACADEMY: respiración, técnica vocal saludable, afinación, entrenamiento auditivo e interpretación presencial u online.",
  },
  "music-production": {
    slug: "music-production",
    name: "Producción Musical",
    department: "Audio, Estudio y Sonido en Vivo",
    shortDescription:
      "Grabación, DAW, MIDI, mezcla, masterización, manejo de mezcla en vivo, consolas digitales y sonido para iglesias.",
    audience: "Adolescentes, adultos y equipos de audio de iglesias",
    keyAreas: ["DAW y MIDI", "Mezcla en vivo", "Consolas digitales", "Sonido para iglesias"],
    introduction:
      "El programa de Producción Musical une el criterio musical con la ingeniería de audio en estudio y en vivo. Los estudiantes aprenden grabación, DAW, mezcla y masterización, además de manejo de mezcla en vivo, consolas digitales y operación profesional de sonido para iglesias y ministerios.",
    objectives: [
      "Dominar el flujo de trabajo en una Estación de Trabajo de Audio Digital (DAW).",
      "Grabar y editar pistas de audio y MIDI con criterio técnico y musical.",
      "Aplicar principios de ecualización, compresión, espacio y balance en mezcla y masterización.",
      "Operar consolas digitales y mezclar sonido en vivo para iglesias, bandas y transmisiones streaming.",
    ],
    skills: [
      "Arquitectura de sesiones en DAW, programación MIDI y grabación en estudio",
      "Mezcla balanceada, EQ, compresión, reverb y fundamentos de masterización",
      "Manejo de consolas digitales (Behringer X32/M32, Allen & Heath SQ, Wing, Yamaha)",
      "Estructura de ganancia en vivo, control de feedback, ruteo de buses, DCAs y monitoreo In-Ear",
      "Configuración de mezcla paralela para transmisión en vivo (YouTube/Facebook Live) en iglesias",
    ],
    curriculumModules: [
      { title: "Fundamentos de Audio y DAW", detail: "Flujo de señal, interfaz de audio, ganancia y manejo del entorno digital." },
      { title: "Arreglo y MIDI", detail: "Programación rítmica y armónica, instrumentación virtual y estructura de canciones." },
      { title: "Grabación y Edición", detail: "Captura de voces e instrumentos, microfonía, edición limpia y afinación." },
      { title: "Mezcla y Masterización", detail: "Balance, EQ, dinámica, profundidad espacial y exportación para plataformas." },
      { title: "Mezcla en Vivo y Consolas Digitales para Iglesias", detail: "Operación de consolas digitales, ganancia en vivo, control de acoples (feedback), mezcla de monitores In-Ear, escenas y bus de transmisión en vivo." },
    ],
    integratedTheory: [
      "Armonía aplicada a arreglos y programación MIDI",
      "Ritmo, cuantización musical y sensación de groove en producción",
      "Forma y estructura de canciones contemporáneas",
      "Entrenamiento auditivo técnico (frecuencias, dinámica y balance)",
    ],
    methodology:
      "Formación basada en proyectos reales: cada nivel culmina con producciones concretas revisadas paso a paso por el docente mediante sesiones de escucha crítica.",
    inPersonDetails:
      "Sesiones prácticas en entorno de estudio en New Jersey con foco en grabación, microfonía y mezcla guiada.",
    onlineDetails:
      "Mentorías en vivo con pantalla compartida y audio de alta resolución, revisión de proyectos DAW y recursos descargables.",
    idealStudent: [
      "Equipos de sonido y voluntarios de audio de iglesias que desean dominar consolas digitales y mezcla en vivo.",
      "Músicos y compositores que desean producir, grabar y mezclar sus propias canciones con calidad profesional.",
      "Jóvenes y adultos interesados en ingeniería de audio de estudio y transmisiones en vivo.",
    ],
    faqs: [
      {
        q: "¿Qué equipo necesito para iniciar en Producción Musical?",
        a: "Una computadora confiable, audífonos de estudio y un software DAW. Para la práctica presencial de consolas digitales y sonido en vivo trabajamos directamente con equipamiento en nuestra sede de Paterson, NJ.",
      },
      {
        q: "¿Sirve este programa para operadores de sonido de iglesia?",
        a: "Sí. Incluye un módulo dedicado a mezcla en vivo, consolas digitales (X32/M32, SQ y similares), monitoreo In-Ear, control de feedback y audio limpio para transmisiones en vivo.",
      },
    ],
    seoTitle: "Programa de Producción Musical en New Jersey y Online",
    seoDescription:
      "Estudia producción musical en RENACER MUSIC ACADEMY: grabación, DAW, MIDI, mezcla y masterización en modalidad presencial en New Jersey u online.",
  },
};

const PROGRAMS_EN: Record<ProgramMediaSlug, LocalizedProgramDetail> = {
  piano: {
    slug: "piano",
    name: "Piano and Keyboard",
    department: "Keyboard Studies",
    shortDescription:
      "Instrument technique, keyboard skills, musical reading, harmony, accompaniment, and interpretation.",
    audience: "Children, teenagers, and adults",
    keyAreas: ["Keyboard technique", "Musical reading", "Harmony & accompaniment", "Interpretation"],
    introduction:
      "Our Piano and Keyboard program builds healthy, expressive technique uniting acoustic piano mastery with contemporary keyboard versatility—equipping students for solo repertoire and confident harmonic accompaniment.",
    objectives: [
      "Develop ergonomic posture, hand independence, and dynamic control across the keyboard.",
      "Master treble and bass clef reading alongside contemporary chord charts.",
      "Apply chord voicings, progressions, and accompaniment patterns in solo and ensemble settings.",
      "Perform graded repertoire with musical phrasing and artistic clarity.",
    ],
    skills: [
      "Articulation, fingering mechanics, and two-hand coordination",
      "Sight-reading and lead-sheet fluency",
      "Rhythmic and harmonic accompaniment on piano and keyboard",
      "Sustain pedal control and tonal balance",
      "Musical use of contemporary keyboard sounds and layers",
    ],
    curriculumModules: [
      { title: "Technical Foundations", detail: "Posture, arm weight, scales, arpeggios, and dexterity studies." },
      { title: "Reading & Literacy", detail: "Progressive score reading, rhythm notation, and chord symbols." },
      { title: "Applied Harmony", detail: "Inversions, smooth voice-leading, open voicings, and accompaniment styles." },
      { title: "Repertoire & Interpretation", detail: "Classical and contemporary pieces focused on phrasing and dynamics." },
    ],
    integratedTheory: [
      "Music theory, major/minor scales, and modal foundations",
      "Grand-staff musical reading and chord symbol fluency",
      "Functional harmony, cadences, and keyboard inversions",
      "Harmonic ear training and chord progression recognition",
    ],
    methodology:
      "Each lesson combines focused technical warm-ups, applied reading, harmonic development, and repertoire coaching—supported by weekly practice plans and competency evaluations.",
    inPersonDetails:
      "In-person New Jersey studio lessons with direct posture guidance, acoustic/digital keyboard work, and practical accompaniment workshops.",
    onlineDetails:
      "Live online sessions with overhead keyboard visibility, digital sheet music, and companion recorded lessons via RENACER MUSIC CAMPUS.",
    idealStudent: [
      "Beginners eager to learn piano from the ground up with structured method.",
      "Self-taught players seeking stronger reading, technique, and harmonic fluency.",
      "Children, teens, and adults aiming to perform or accompany with excellence.",
    ],
    faqs: [
      {
        q: "Do I need an acoustic piano to begin?",
        a: "No. An 88-key weighted digital piano or keyboard with a sustain pedal is an excellent instrument for home practice.",
      },
      {
        q: "Does the program cover both classical and contemporary styles?",
        a: "Yes. We pair disciplined technical foundations and traditional reading with contemporary chord voicings and accompaniment.",
      },
    ],
    seoTitle: "Piano and Keyboard Program in New Jersey & Online",
    seoDescription:
      "Study Piano and Keyboard at RENACER MUSIC ACADEMY: technique, reading, integrated harmony, and performance in New Jersey and online.",
  },
  guitar: {
    slug: "guitar",
    name: "Acoustic and Electric Guitar",
    department: "Strings & Contemporary",
    shortDescription:
      "Acoustic and electric guitar, technique, chords, scales, musical reading, and practical performance.",
    audience: "Children, teenagers, and adults",
    keyAreas: ["Acoustic & electric", "Chords & scales", "Musical reading", "Practical performance"],
    introduction:
      "Our Acoustic and Electric Guitar program develops clean left- and right-hand mechanics, fretboard fluency, harmonic vocabulary, and confident execution across acoustic and electric performance environments.",
    objectives: [
      "Build clean strumming, arpeggio, alternate picking, and fretting precision.",
      "Master fretboard geometry through scales, triads, and extended chords.",
      "Read rhythm charts, standard notation, and contemporary lead sheets.",
      "Cultivate tone awareness, dynamic control, and ensemble readiness.",
    ],
    skills: [
      "Acoustic guitar technique (fingerstyle, strumming, and rhythmic accompaniment)",
      "Electric guitar control (dynamics, articulation, and melodic phrasing)",
      "Pentatonic, diatonic scales, and triad mapping across the neck",
      "Rhythmic sight-reading and rehearsal chart navigation",
      "Thoughtful tone shaping and signal chain basics",
    ],
    curriculumModules: [
      { title: "Core Mechanics", detail: "Posture, pick control, arpeggios, and clean chord transitions." },
      { title: "Fretboard Mapping", detail: "Movable chord shapes, triads, scales, and connecting neck positions." },
      { title: "Rhythm & Accompaniment", detail: "Contemporary grooves, syncopation, and musical comping." },
      { title: "Performance & Ensemble", detail: "Acoustic arrangements, electric melodic lines, and band playing." },
    ],
    integratedTheory: [
      "Intervals and chord construction mapped directly on the fretboard",
      "Rhythm, subdivisions, and strumming pattern notation",
      "Diatonic harmony and practical transposition with and without capo",
      "Melodic and harmonic ear training for guitarists",
    ],
    methodology:
      "Progressive instruction balancing focused technical drills, visual fretboard harmony, and immediate application in repertoire and practical studies.",
    inPersonDetails:
      "Hands-on New Jersey classes featuring direct posture refinement, tone coaching, and acoustic/electric ensemble workshops.",
    onlineDetails:
      "Live online instruction with clear dual-hand framing, downloadable PDF fretboard guides, and play-along tracks.",
    idealStudent: [
      "First-time learners starting on either acoustic or electric guitar.",
      "Players who know basic chords and want structured growth in scales, reading, and tone.",
      "Teens and adults preparing for ensemble or solo performance.",
    ],
    faqs: [
      {
        q: "Do I need to start on acoustic guitar before electric?",
        a: "Not necessarily. You may begin on either acoustic or electric guitar depending on your goals while building sound core technique.",
      },
      {
        q: "What guitar size is best for children?",
        a: "During admissions orientation we recommend the right scale size (1/2, 3/4, or full) based on age and comfort.",
      },
    ],
    seoTitle: "Acoustic and Electric Guitar Program in New Jersey & Online",
    seoDescription:
      "Learn Acoustic and Electric Guitar at RENACER MUSIC ACADEMY: technique, chords, scales, musical reading, and live performance in New Jersey and online.",
  },
  bass: {
    slug: "bass",
    name: "Electric Bass",
    department: "Rhythm Section",
    shortDescription:
      "Bass technique, rhythm, groove, harmony, musical accompaniment, and ensemble performance.",
    audience: "Teenagers, adults, and children (with suitable scale instrument)",
    keyAreas: ["Technique & muting", "Rhythm & groove", "Functional harmony", "Ensemble playing"],
    introduction:
      "The Electric Bass program trains bassists to anchor the rhythmic and harmonic foundation of any ensemble—cultivating rock-solid time feel, clean muting, harmonic fluency, and tight musical communication with drums.",
    objectives: [
      "Develop consistent plucking tone, clean string muting, and ergonomic hand technique.",
      "Master time feel, groove architecture, and locking with the drum kit.",
      "Construct musical bass lines using arpeggios, inversions, and passing tones.",
      "Read rhythm charts, chord symbols, and bass clef notation.",
    ],
    skills: [
      "Clean fingerstyle articulation and even dynamic control",
      "Metronome discipline and rhythm-section pocket awareness",
      "Arpeggios, scales, and voice-led bass line construction",
      "Bass clef reading and contemporary chart interpretation",
      "Stylistic versatility across contemporary and classic genres",
    ],
    curriculumModules: [
      { title: "Tone & Core Technique", detail: "Posture, consistent attack, muting control, and left-hand endurance." },
      { title: "Rhythm & Pocket", detail: "Subdivisions, syncopation, ghost notes, and kick-drum locking." },
      { title: "Harmony for Bassists", detail: "Roots, fifths, inversions, arpeggios, and melodic transitions." },
      { title: "Ensemble Execution", detail: "Band dynamics, song form awareness, and studio-ready consistency." },
    ],
    integratedTheory: [
      "Bass clef reading and rhythmic precision notation",
      "Applied harmony: bass note relationships to extended chords",
      "Rhythm, meter, and groove accent placement",
      "Low-end ear training and harmonic progression recognition",
    ],
    methodology:
      "Practice-driven training centered on metronome work, real drum grooves, and harmonic concepts applied immediately to the bass fretboard.",
    inPersonDetails:
      "In-person New Jersey instruction with studio amplification, timing drills, and rhythm-section workshops.",
    onlineDetails:
      "Live online sessions with clear direct audio, downloadable drum play-alongs, and weekly competency feedback.",
    idealStudent: [
      "Students excited to anchor the groove and harmony of a band.",
      "Bassists looking to tighten timing, clean up tone, and expand harmonic vocabulary.",
      "Teenagers and adults seeking disciplined electric bass training.",
    ],
    faqs: [
      {
        q: "Should I start on a 4-string or 5-string bass?",
        a: "Both are welcome. A 4-string bass is ideal for beginners, and we also guide students already playing 5-string instruments.",
      },
      {
        q: "Will I learn to read bass clef?",
        a: "Yes. Bass clef reading and rhythm charts are introduced progressively alongside practical groove study.",
      },
    ],
    seoTitle: "Electric Bass Program in New Jersey & Online",
    seoDescription:
      "Study Electric Bass at RENACER MUSIC ACADEMY: technique, groove, harmony, accompaniment, and ensemble performance in New Jersey and online.",
  },
  drums: {
    slug: "drums",
    name: "Drums and Percussion",
    department: "Percussion & Rhythm",
    shortDescription:
      "Coordination, rhythm, rudiments, timing, musical styles, and ensemble playing.",
    audience: "Children, teenagers, and adults",
    keyAreas: ["Coordination", "Rudiments", "Timing precision", "Styles & ensemble"],
    introduction:
      "Our Drums and Percussion program develops musical, accurate, and versatile drummers. From stick mechanics and rudiments to four-way independence and dynamic ensemble playing, every level builds confident rhythmic artistry.",
    objectives: [
      "Build healthy grip mechanics, rebound control, and essential rudimental fluency.",
      "Develop four-limb coordination and balanced kit orchestration.",
      "Strengthen internal clock, subdivisions, and metronome confidence.",
      "Apply stylistic grooves and musical dynamics in ensemble settings.",
    ],
    skills: [
      "Snare technique, core rudiments, and dynamic touch",
      "Four-way limb independence on acoustic or electronic kits",
      "Drum notation reading and rhythmic chart literacy",
      "Musical fills, transitions, and song-form awareness",
      "Active listening and locking with bass and ensemble",
    ],
    curriculumModules: [
      { title: "Technique & Rudiments", detail: "Stick control, single/double strokes, paradiddles, and accent studies." },
      { title: "Independence & Groove", detail: "Foundational beats, ostinatos, hi-hat control, and bass drum precision." },
      { title: "Rhythmic Reading", detail: "Drum set notation, simple/compound meters, and rehearsal charts." },
      { title: "Musicality & Styles", detail: "Dynamic shaping, click-track discipline, and ensemble performance." },
    ],
    integratedTheory: [
      "Rhythm, meter, binary and ternary subdivisions",
      "Standard drum and percussion notation reading",
      "Song form, 4- and 8-bar phrasing, and dynamic architecture",
      "Rhythmic ear training and structural listening",
    ],
    methodology:
      "Structured progression combining practice-pad fundamentals and full-kit application—emphasizing relaxed motion, steady time, and musical service to the song.",
    inPersonDetails:
      "Acoustically prepared New Jersey percussion studios with acoustic kits, direct motion coaching, and rhythm workshops.",
    onlineDetails:
      "Live online lessons compatible with acoustic kits, electronic kits, or starter practice pads, paired with rhythmic sheets and click tracks.",
    idealStudent: [
      "Children and teens with rhythmic energy who thrive with clear structure.",
      "Self-taught drummers wanting stronger timing, technique, and reading skills.",
      "Adults seeking disciplined, healthy drum instruction.",
    ],
    faqs: [
      {
        q: "Can I begin with a practice pad or electronic drum kit?",
        a: "Yes. A practice pad and sticks are great for foundational mechanics, while an electronic or acoustic kit supports intermediate and advanced coordination.",
      },
      {
        q: "Is playing with a metronome part of the curriculum?",
        a: "Yes. Developing steady internal pulse and musical metronome comfort begins at the Beginner level.",
      },
    ],
    seoTitle: "Drums and Percussion Program in New Jersey & Online",
    seoDescription:
      "Learn Drums and Percussion at RENACER MUSIC ACADEMY: coordination, rudiments, timing, musical styles, and ensemble playing in New Jersey and online.",
  },
  singing: {
    slug: "singing",
    name: "Singing and Vocal Training",
    department: "Vocal Studies",
    shortDescription:
      "Breathing, vocal technique, pitch, interpretation, vocal development, and musical expression.",
    audience: "Children, teenagers, and adults",
    keyAreas: ["Breath support", "Vocal technique", "Pitch accuracy", "Interpretation"],
    introduction:
      "The Singing and Vocal Training program cultivates a healthy, accurate, and expressive voice. Grounded in sound vocal pedagogy, students strengthen breath management, resonance, pitch control, and authentic artistic interpretation.",
    objectives: [
      "Establish efficient diaphragmatic breathing and tension-free vocal support.",
      "Improve pitch accuracy, tonal stability, and smooth register transitions.",
      "Develop clear diction, musical phrasing, and confident stage expression.",
      "Integrate ear training and foundational melodic reading into vocal study.",
    ],
    skills: [
      "Breath control, alignment, and preventive vocal warm-ups",
      "Accurate intonation and healthy expansion of comfortable vocal range",
      "Natural resonance, projection, and vocal longevity habits",
      "Microphone technique and stage communication",
      "Solo singing and vocal harmony blending",
    ],
    curriculumModules: [
      { title: "Vocal Anatomy & Breath", detail: "Posture, airflow management, laryngeal ease, and vocal care." },
      { title: "Technique & Registers", detail: "Progressive vocalises bridging chest, mixed, and head voice." },
      { title: "Ear & Intonation", detail: "Interval singing, pitch matching, vocal harmonies, and rhythmic accuracy." },
      { title: "Repertoire & Expression", detail: "Song interpretation, dynamic nuance, and authentic performance." },
    ],
    integratedTheory: [
      "Ear training, interval intonation, and melodic memory",
      "Progressive sight-singing and key awareness",
      "Rhythm, phrasing, and lyrical subdivision",
      "Vocal harmony fundamentals for ensembles and backing vocals",
    ],
    methodology:
      "Each lesson adapts to the student's age and vocal range, uniting healthy vocalises, ear development, and expressive coaching on curated repertoire.",
    inPersonDetails:
      "In-person New Jersey vocal coaching with piano accompaniment, microphone practice, and live acoustic feedback.",
    onlineDetails:
      "Live online sessions paired with customized vocal exercise tracks for weekly home practice and progress tracking.",
    idealStudent: [
      "Beginners wanting to build pitch accuracy and vocal confidence.",
      "Singers experiencing vocal strain who need healthy, sustainable technique.",
      "Children, teens, and adults preparing for solo or ensemble singing.",
    ],
    faqs: [
      {
        q: "At what age can children start vocal lessons?",
        a: "Repertoire and exercises are tailored to each child's vocal development stage, prioritizing healthy habits above all.",
      },
      {
        q: "Do I need to read sheet music before enrolling in Singing?",
        a: "No. Melodic reading and ear training are integrated gradually throughout your vocal program.",
      },
    ],
    seoTitle: "Singing and Vocal Training Program in New Jersey & Online",
    seoDescription:
      "Study Singing and Vocal Training at RENACER MUSIC ACADEMY: breath control, healthy vocal technique, pitch, and interpretation in New Jersey and online.",
  },
  "music-production": {
    slug: "music-production",
    name: "Music Production",
    department: "Studio Audio & Live Sound",
    shortDescription:
      "Recording, DAW, MIDI, mixing, mastering, live sound mixing, digital consoles, and church audio systems.",
    audience: "Teenagers, adults, and church audio teams",
    keyAreas: ["DAW & MIDI", "Live Mixing", "Digital Consoles", "Church Sound"],
    introduction:
      "Our Music Production program bridges musicianship with modern studio and live audio engineering. Students learn DAW workflow, recording, mixing, and mastering, plus live mixing, digital console operation, and professional church sound engineering.",
    objectives: [
      "Master professional workflow inside a Digital Audio Workstation (DAW).",
      "Record and edit audio and MIDI tracks with technical and musical precision.",
      "Apply EQ, compression, spatial depth, and mastering fundamentals.",
      "Operate digital mixing consoles and mix live sound for churches, worship bands, and livestreams.",
    ],
    skills: [
      "DAW session architecture, MIDI arrangement, and studio recording",
      "Critical listening, balanced mixing, and mastering basics",
      "Digital console operation (Behringer X32/M32, Allen & Heath SQ, Wing, Yamaha)",
      "Live gain staging, feedback control, bus/DCA routing, and In-Ear monitoring",
      "Dedicated broadcast/livestream mix routing for church services",
    ],
    curriculumModules: [
      { title: "Audio & DAW Foundations", detail: "Signal flow, audio interfaces, gain staging, and DAW navigation." },
      { title: "Arrangement & MIDI", detail: "Drum and harmonic programming, virtual instrumentation, and song structure." },
      { title: "Recording & Editing", detail: "Tracking vocals and instruments, comping, and clean session editing." },
      { title: "Mixing & Mastering", detail: "Balance, EQ, compression, spatial effects, and final export standards." },
      { title: "Live Mixing & Church Digital Consoles", detail: "Digital console workflow, live gain staging, feedback elimination, In-Ear monitor mixes, scenes, and livestream broadcast mixes." },
    ],
    integratedTheory: [
      "Applied harmony for arrangements and MIDI chord programming",
      "Rhythm, musical quantization, and groove feel in production",
      "Contemporary song form and arrangement dynamics",
      "Technical ear training for frequency balance and dynamics",
    ],
    methodology:
      "Project-based studio mentoring where every academic level culminates in completed productions reviewed step by step through faculty listening critiques.",
    inPersonDetails:
      "Hands-on New Jersey studio sessions emphasizing recording technique, microphone placement, and guided mixing.",
    onlineDetails:
      "Live screen-shared mentoring with high-resolution audio streaming, DAW project reviews, and downloadable multitrack exercises.",
    idealStudent: [
      "Musicians and songwriters wanting to produce release-ready music.",
      "Teens and adults passionate about recording, audio engineering, and studio craft.",
      "Creators seeking structured guidance to turn musical ideas into finished tracks.",
    ],
    faqs: [
      {
        q: "What equipment do I need to start Music Production?",
        a: "A reliable computer, studio headphones, and a DAW. During onboarding we help students select practical tools matching their budget.",
      },
      {
        q: "Do I need to play an instrument before studying Music Production?",
        a: "It is not required; we integrate essential music theory and MIDI keyboard skills directly into the curriculum.",
      },
    ],
    seoTitle: "Music Production Program in New Jersey & Online",
    seoDescription:
      "Learn Music Production at RENACER MUSIC ACADEMY: recording, DAW, MIDI, mixing, and mastering in New Jersey and online.",
  },
};

export const PROGRAM_SLUGS: ProgramMediaSlug[] = [
  "piano",
  "guitar",
  "bass",
  "drums",
  "singing",
  "music-production",
];

export function getLocalizedProgram(
  slug: string,
  locale: Locale
): LocalizedProgramDetail | undefined {
  const map = locale === "es" ? PROGRAMS_ES : PROGRAMS_EN;
  return map[slug as ProgramMediaSlug];
}

export function getAllLocalizedPrograms(locale: Locale): LocalizedProgramDetail[] {
  const map = locale === "es" ? PROGRAMS_ES : PROGRAMS_EN;
  return PROGRAM_SLUGS.map((slug) => map[slug]);
}
