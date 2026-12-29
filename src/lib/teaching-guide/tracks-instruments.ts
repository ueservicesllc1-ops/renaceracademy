import type { ProgramTeachingGuide } from "./types";

export const INSTRUMENT_TEACHING_GUIDES: ProgramTeachingGuide[] = [
  {
    id: "piano",
    title: "Piano y Teclado",
    monthlyPrice: "$100 / mes",
    audience: "Niños, adolescentes y adultos",
    overview:
      "Guía pedagógica completa para formar pianistas y tecladistas con postura saludable, lectura en doble pentagrama, cifrado americano, armonía contemporánea (voicings abiertos, slash chords, pads) y dominio en adoración y ensamble.",
    requiredEquipment: [
      "Piano acústico o teclado de 88 teclas contrapesadas (mínimo 61 teclas sensitivas para Iniciación).",
      "Pedal sustain (polaridad verificada) y banqueta a altura donde el antebrazo quede paralelo al suelo.",
      "Metrónomo físico o app (60–140 BPM) y cuaderno pautado.",
    ],
    classBlueprint90Min: [
      { minutes: "00–30 min", phase: "Bloque Teórico Integrado (30 min)", instruction: "Teoría musical aplicada directamente al teclado: lectura en doble pentagrama, intervalos, construcción de acordes/inversiones, cifrado americano y entrenamiento auditivo armónico." },
      { minutes: "30–40 min", phase: "Postura y Calentamiento Técnico (10 min)", instruction: "Revisar altura de banco, muñeca relajada y dedos curvos. Ejecutar Hanon o escala de la semana con metrónomo lento (60–75 BPM)." },
      { minutes: "40–65 min", phase: "Práctica Principal del Nivel (25 min)", instruction: "Trabajar la unidad activa paso a paso: manos separadas 4 compases, luego manos juntas a 50% de velocidad, subiendo de 5 en 5 BPM." },
      { minutes: "65–82 min", phase: "Aplicación en Repertorio Real (17 min)", instruction: "Aplicar los acordes o lectura en una canción cristiana/contemporánea real usando pedal sustain limpio y dinámica (verso suave, coro lleno)." },
      { minutes: "82–90 min", phase: "Cierre, Evaluación y Tarea (8 min)", instruction: "Grabar 30 segundos del progreso si aplica, verificar comprensión del estudiante y entregar la tarea semanal exacta con BPM objetivo." },
    ],
    levels: [
      {
        levelCode: "01",
        levelName: "Iniciación",
        durationEstimate: "3 a 4 meses",
        coreObjective: "Orientación total del teclado, postura ergonómica sin tensión, digitación 1–5 y ejecución de melodías simples con acompañamiento básico.",
        integratedTheoryFocus: "Grupos de 2 y 3 teclas negras, nombres de notas (Do-Si / C-B), pulso, figuras negra, blanca y redonda, compás 4/4.",
        units: [
          {
            code: "PI-1.1",
            title: "Anatomía de la Mano, Peso del Brazo y Mapa del Teclado",
            exactExplanation: [
              "Sienta al estudiante en el centro del teclado (Do central / C4 frente al ombligo). Codos ligeramente por encima del nivel de las teclas blancas.",
              "Explica la numeración universal de dedos: Pulgar = 1, Índice = 2, Medio = 3, Anular = 4, Meñique = 5 en ambas manos (en espejo).",
              "Usa la imagen de 'sostener una pelota suave' para curvar los dedos y dejar caer el peso natural del brazo sin levantar los hombros.",
              "Ubica todos los Do (C) a la izquierda de cada grupo de 2 teclas negras y todos los Fa (F) a la izquierda de cada grupo de 3 teclas negras.",
            ],
            practicalExercises: [
              "Ejercicio de 5 dedos en C mayor (C-D-E-F-G): mano derecha 1-2-3-4-5-4-3-2-1 en negras a 60 BPM, luego mano izquierda 5-4-3-2-1-2-3-4-5.",
              "Juego de ubicación rápida: el maestro dice una nota (ej. 'todos los Sol') y el estudiante la toca en 3 octavas distintas con peso relajado.",
              "Coordinación en movimiento contrario: ambas manos inician con dedo 1 en C4 y abren hacia afuera en espejo.",
            ],
            commonMistakes: [
              { mistake: "Muñeca hundida por debajo de las teclas o dedos planos ('colapsados').", correction: "Coloca suavemente tu mano debajo de su muñeca como referencia y pide que toque con la yema firme imaginando que hay un pequeño túnel debajo de la palma." },
              { mistake: "Tensión en hombros y codos pegados al torso.", correction: "Pide que suelte ambos brazos a los costados, respire profundo y vuelva a apoyar las manos sobre las teclas usando solo gravedad." },
            ],
            weeklyHomework: "Practicar 15 min diarios: 5 min de ejercicio de 5 dedos en C y G a 65 BPM (manos separadas y espejo) + ubicar C, F y G en todo el teclado sin dudar.",
            passCriteria: "Ejecuta posición de 5 dedos en C con manos juntas a 70 BPM sin colapsar falanges y nombra cualquier tecla blanca en menos de 2 segundos.",
          },
          {
            code: "PI-1.2",
            title: "Primeras Tríadas Mayores/Menores y Lectura Inicial en Clave de Sol",
            exactExplanation: [
              "Enseña la fórmula visual de la tríada mayor sobre el teclado: nota raíz + 4 semitonos (3.ª mayor) + 3 semitonos (5.ª justa). Ejemplo: C = C-E-G.",
              "Para convertir cualquier tríada mayor en menor, solo se baja la nota del medio (3.ª) medio tono: Cm = C-Eb-G.",
              "Introduce las 5 líneas de la clave de Sol (Mi-Sol-Si-Re-Fa) y espacios (Fa-La-Do-Mi) leyendo por distancia (paso o salto) antes que memorizar letras aisladas.",
              "Aplica la progresión I–V–vi–IV en Do mayor (C – G – Am – F): mano izquierda toca tónica en redondas y mano derecha toca el acorde en negras suaves.",
            ],
            practicalExercises: [
              "Ciclo C – G – Am – F en blancas (2 tiempos por acorde) y luego en redondas a 65 BPM con metrónomo.",
              "Lectura a primera vista de 8 compases en clave de Sol en posición de C (solo negras y blancas, sin mirar las manos).",
              "Introducción al pedal sustain: 'tocar acorde → pisar pedal → tocar siguiente acorde → levantar y volver a pisar' (pedal sincopado).",
            ],
            commonMistakes: [
              { mistake: "Dejar el pedal sustain pisado todo el tiempo creando sonido 'borroso'.", correction: "Haz que el estudiante toque solo con mano derecha y levante el pie exactamente cuando los dedos bajan en el nuevo acorde; practica C → G diez veces lentas." },
              { mistake: "Mirar constantemente las teclas durante la lectura.", correction: "Cubre las manos brevemente con una hoja de papel y trabaja melodías que solo se muevan por grados conjuntos (dedos vecinos)." },
            ],
            weeklyHomework: "Practicar progresión C – G – Am – F con cambio limpio de pedal sustain a 70 BPM durante 5 min diarios + leer 2 melodías cortas en clave de Sol.",
            passCriteria: "Toca C – G – Am – F a tempo constante (75 BPM) con cambios limpios de pedal y lee una melodía de 8 compases en clave de Sol sin perder el pulso.",
          },
        ],
      },
      {
        levelCode: "02",
        levelName: "Principiante",
        durationEstimate: "4 a 6 meses",
        coreObjective: "Escalas mayores con paso de pulgar, inversiones de tríadas (conducción de voces), lectura en doble pentagrama y acompañamiento contemporáneo.",
        integratedTheoryFocus: "Armaduras hasta 2 sostenidos y 2 bemoles (C, G, D, F, Bb), inversiones (fundamental, 1.ª y 2.ª), corcheas y síncopa básica.",
        units: [
          {
            code: "PI-2.1",
            title: "Paso del Pulgar en Escalas Mayores e Inversiones (Voice Leading)",
            exactExplanation: [
              "Explica la digitación estándar de escalas C, G, D, A y E (1 octava): MD 1-2-3-[pasa pulgar 1]-2-3-4-5; MI 5-4-3-2-1-[cruza 3]-2-1.",
              "Enseña por qué los profesionales NO saltan la mano en cada acorde: usando inversiones mantenemos notas comunes quietas y movemos solo 1 o 2 dedos.",
              "Demuestra en C mayor: C (C-E-G) → G/B (B-D-G, solo bajan C y E) → Am (C-E-A) → F (C-F-A). El sonido se vuelve inmediatamente fluido y profesional.",
            ],
            practicalExercises: [
              "Escalas de C y G en corcheas a 72 BPM con manos separadas, luego juntas en negras a 80 BPM.",
              "Progresión I–V–vi–IV en C, G y F usando exclusivamente inversiones cercanas (sin mover la mano más de 2 teclas).",
              "Patrón de acompañamiento balada/adoración: MI toca 1–5–8 (octava + quinta) en corcheas suaves mientras MD sostiene el acorde invertido.",
            ],
            commonMistakes: [
              { mistake: "Girar el codo hacia afuera al pasar el pulgar por debajo del dedo 3.", correction: "Indica que el pulgar se prepara deslizándose suavemente hacia adentro apenas toca el dedo 2, manteniendo el codo quieto." },
              { mistake: "Tocar la mano izquierda demasiado fuerte tapando la armonía.", correction: "Practica tocando MI en piano (suave) y MD en mezzoforte; luego invierte los volúmenes para ganar control dinámico." },
            ],
            weeklyHomework: "Practicar inversiones en C, G y F (10 min/día) + aplicar patrón 1-5-8 en una canción de adoración a 72 BPM.",
            passCriteria: "Ejecuta escalas C y G a 2 manos en 1 octava a 80 BPM y acompaña una canción completa usando inversiones enlazadas sin saltos bruscos.",
          },
        ],
      },
      {
        levelCode: "03",
        levelName: "Intermedio",
        durationEstimate: "6 meses",
        coreObjective: "Acordes con 7.ª, sus2, sus4, add9, voicings abiertos (spread voicings), lectura de charts de banda y uso de pads/capas en teclado.",
        integratedTheoryFocus: "Acordes maj7, m7, dom7, sus2/sus4, acordes con bajo cambiado (slash chords como D/F#, C/E), modulación básica.",
        units: [
          {
            code: "PI-3.1",
            title: "Voicings Contemporáneos (add9, sus2, Slash Chords) y Textura de Banda",
            exactExplanation: [
              "Explica cómo dar color moderno sin saturar al bajo ni a la guitarra: sustituir tríadas simples por add9 (ej. C2 = C-D-G) o sus4 que resuelven a mayor.",
              "Enseña los Slash Chords esenciales en adoración: G/B, D/F#, C/E, Am/G — el bajo hace una línea melódica descendente o ascendente suave.",
              "Configuración de capas (Layer): Piano acústico cálido (100%) + Warm Pad con filtro paso-bajo suave (35–45%) sin ahogar la mezcla.",
            ],
            practicalExercises: [
              "Progresión en G mayor con slash chords: G – D/F# – Em7 – D – C2 – G/B – Am7 – Dsus4 → D.",
              "Acompañamiento rítmico pop/gospel con síncopa en mano derecha (acento en la 'y' del tiempo 2 y tiempo 4) a 85–95 BPM.",
              "Lectura de un chart completo (Intro, Verso, Pre-Coro, Coro, Puente, Final) respetando dinámicas (pp en verso, f en puente).",
            ],
            commonMistakes: [
              { mistake: "Tocar acordes densos en el registro grave (por debajo de C3), chocando con el bajo eléctrico.", correction: "Establece la 'regla de zona': mano izquierda toca octavas/quintas limpias y mano derecha construye voicings entre C3 y G5." },
            ],
            weeklyHomework: "Transponer la progresión G – D/F# – Em7 – C2 a las tonalidades de D y C, grabando un audio de 1 minuto con metrónomo para revisión.",
            passCriteria: "Acompaña una canción completa en 3 tonalidades usando voicings add9/7 y slash chords con control dinámico y sin ensuciar el registro grave.",
          },
        ],
      },
      {
        levelCode: "04",
        levelName: "Avanzado",
        durationEstimate: "6 a 9 meses",
        coreObjective: "Armonía extendida (9.ª, 11.ª, 13.ª), dominantes secundarios, rearmonización gospel/contemporánea, improvisación modal y arreglos solistas.",
        integratedTheoryFocus: "Dominantes secundarios (V/vi, V/ii), sustituciones tritonales, acordes disminuidos de paso (ej. G#dim7 hacia Am7), voicings sin fundamental (rootless).",
        units: [
          {
            code: "PI-4.1",
            title: "Rearmonización, Acordes de Paso y Voicings Rootless",
            exactExplanation: [
              "Enseña acordes de paso disminuidos y dominantes secundarios para conectar grados diatónicos: ej. en C mayor, Cmaj9 → E7(b9)/G# → Am9 → Gm9 → C13 → Fmaj9.",
              "Voicings rootless (sin tónica en MD cuando hay bajista): tocar 3.ª–5.ª–7.ª–9.ª en mano derecha logrando sonoridad abierta de estudio.",
              "Improvisación melódica sobre progresiones usando pentatónica mayor, notas guía (3.ª y 7.ª) y motivos rítmicos claros.",
            ],
            practicalExercises: [
              "Cadena II–V–I en 6 tonalidades (C, F, Bb, Eb, G, D) con voicings rootless A y B a 80 BPM.",
              "Rearmonizar un himno o canto clásico añadiendo al menos 2 acordes de paso y 1 modulación de medio tono o tono entero al coro final.",
            ],
            commonMistakes: [
              { mistake: "Sobrecargar cada compás con acordes alterados rompiendo el carácter de la canción.", correction: "Regla musical: usa rearmonización solo en puntos de transición (final de verso, entrada al puente) y mantén la melodía siempre reconocible." },
            ],
            weeklyHomework: "Preparar un arreglo solista de 2 minutos de una pieza contemporánea integrando 2 dominantes secundarios y un solo breve de 8 compases.",
            passCriteria: "Ejecuta II–V–I con voicings extendidos fluidos en 6 tonos y presenta un arreglo rearmonizado coherente y musicalmente equilibrado.",
          },
        ],
      },
      {
        levelCode: "05",
        levelName: "Especialización",
        durationEstimate: "6 a 12 meses",
        coreObjective: "Dirección de teclados en vivo (MainStage/Ableton MIDI), lectura a primera vista profesional, grabación en estudio y recital de graduación.",
        integratedTheoryFocus: "Síntesis y diseño sonoro en vivo, ruteo MIDI, arreglos para banda completa, análisis estilístico profundo.",
        units: [
          {
            code: "PI-5.1",
            title: "Setup Profesional de Teclados en Vivo y Proyecto Final de Graduación",
            exactExplanation: [
              "Configuración de patches en vivo: división de teclado (Split: bajo/pad izquierda + piano/lead derecha), control de expresión con pedal y transiciones sin cortes de audio.",
              "Preparación del repertorio de graduación: 3 piezas contrastantes (solista, ensamble en vivo y arreglo original/rearmonizado).",
            ],
            practicalExercises: [
              "Simulación de set en vivo de 15 minutos con 3 canciones encadenadas mediante pads de transición y click-track.",
              "Grabación multipista de piano + teclado pad en DAW con precisión rítmica y mezcla limpia.",
            ],
            commonMistakes: [
              { mistake: "Cambiar presets abruptamente cortando la cola de reverb/pad.", correction: "Configurar sustain/patch-remain y usar volumen de expresión para fundidos suaves entre canciones." },
            ],
            weeklyHomework: "Ensayar set completo de graduación con metrónomo y entregar charts limpios escritos para la banda.",
            passCriteria: "Aprobación del Recital/Evaluación Final ante jurado docente con dominio técnico, armónico, lectura y criterio musical integral.",
          },
        ],
      },
    ],
  },
  {
    id: "guitar",
    title: "Guitarra Acústica y Eléctrica",
    monthlyPrice: "$100 / mes",
    audience: "Niños, adolescentes y adultos",
    overview:
      "Guía paso a paso para guitarra acústica y eléctrica: postura, limpieza de acordes, ritmo y rasgueo, sistema CAGED, escalas en todo el mástil, construcción de tono/efectos y ejecución en banda.",
    requiredEquipment: [
      "Guitarra acústica (cuerdas de nylon o acero según edad) o guitarra eléctrica con amplificador/interfaz.",
      "Púas (0.73mm para rasgueo, 1.0mm para eléctrica), afinador de pinza y capo (cejilla).",
      "Metrónomo y atril de partituras.",
    ],
    classBlueprint90Min: [
      { minutes: "00–30 min", phase: "Bloque Teórico Integrado (30 min)", instruction: "Teoría aplicada al diapasón: notas en cuerdas 6 y 5, intervalos, formación de acordes, sistema CAGED, lectura rítmica/charts y oído melódico." },
      { minutes: "30–40 min", phase: "Afinación y Calentamiento Cromático (10 min)", instruction: "El estudiante afina su propia guitarra (oído + afinador). Calentamiento 1-2-3-4 en púa alternada lenta (60–80 BPM)." },
      { minutes: "40–65 min", phase: "Práctica Técnica Principal (25 min)", instruction: "Practicar cambios de acordes con metrónomo, cejillas, patrones de rasgueo, tríadas o fraseo eléctrico limpio." },
      { minutes: "65–82 min", phase: "Canción / Ensamble Real (17 min)", instruction: "Tocar una canción completa con pista de batería o metrónomo aplicando dinámica, tono y precisión de tiempo." },
      { minutes: "82–90 min", phase: "Evaluación y Tarea Semanal (8 min)", instruction: "Anotar BPM logrado hoy, corregir 1 hábito técnico y asignar tarea exacta para los próximos 7 días." },
    ],
    levels: [
      {
        levelCode: "01",
        levelName: "Iniciación",
        durationEstimate: "3 a 4 meses",
        coreObjective: "Postura sin tensión, afinación estándar (E-A-D-G-B-E), pulsación limpia, acordes abiertos esenciales y primer patrón de rasgueo a tempo.",
        integratedTheoryFocus: "Nombre de cuerdas al aire, lectura de diagramas de acordes, compás 4/4 y 3/4, figuras rítmicas básicas.",
        units: [
          {
            code: "GT-1.1",
            title: "Agarre de Púa, Pulsación Limpia y Primeros Acordes Abiertos (G, C, D, Em)",
            exactExplanation: [
              "Pulgar de mano izquierda apoyado detrás del mástil (a la altura del dedo 2), nunca doblando la muñeca en ángulo extremo. Pisar con la punta del dedo pegada justo detrás del traste metálico (no encima ni muy atrás) para evitar trasteos.",
              "Agarre de púa relajado entre la yema del pulgar y el costado del índice curvado; el movimiento nace de la muñeca, no del codo rígido.",
              "Enseña la familia de acordes en Sol mayor (G – Cadd9 – Em7 – D) usando dedos 3 y 4 como 'anclas' en cuerdas 1 y 2 para cambios rápidos sin frustración.",
            ],
            practicalExercises: [
              "Ejercicio de 1 minuto de cambios: G ↔ Cadd9 y Em7 ↔ D contando cambios limpios sin detener el pulso.",
              "Prueba cuerda por cuerda: tocar cada cuerda del acorde lentamente; si una suena apagada, ajustar el ángulo de la falange.",
              "Patrón de rasgueo universal en 4/4: Abajo – Abajo – Arriba – Arriba – Abajo – Arriba (D – D – U – U – D – U) a 65 BPM.",
            ],
            commonMistakes: [
              { mistake: "Detener la mano derecha mientras la izquierda busca el siguiente acorde.", correction: "Regla de oro: la mano derecha es un péndulo que NUNCA se detiene; es mejor rasguear una cuerda al aire en tiempo que frenar el ritmo." },
              { mistake: "Dedos tocando cuerdas vecinas y apagándolas.", correction: "Empujar ligeramente la muñeca hacia adelante para arquear los dedos de forma perpendicular al diapasón." },
            ],
            weeklyHomework: "15 min diarios: 5 min de ejercicio cromático 1-2-3-4 a 60 BPM + 5 min de cambios G–Cadd9–Em7–D + 5 min de rasgueo D-D-U-U-D-U con metrónomo.",
            passCriteria: "Ejecuta G–Cadd9–Em7–D a 75 BPM con rasgueo constante y cuerdas claras sin pausas entre compases.",
          },
        ],
      },
      {
        levelCode: "02",
        levelName: "Principiante",
        durationEstimate: "4 a 6 meses",
        coreObjective: "Dominio de cejilla (acordes móviles F y Bm), uso inteligente del capo, arpegios fingerstyle y pentatónica menor posición 1.",
        integratedTheoryFocus: "Notas en cuerdas 6 y 5 hasta traste 12, transposición con capo, escala pentatónica menor/mayor y subdivisiones en corcheas.",
        units: [
          {
            code: "GT-2.1",
            title: "Técnica de Cejilla Sin Dolor y Escala Pentatónica Posición 1",
            exactExplanation: [
              "Para la cejilla (ej. F mayor o Bm), NO apretar con fuerza bruta del pulgar: rotar ligeramente el índice hacia su borde óseo externo y usar el peso del brazo derecho estabilizando el cuerpo de la guitarra.",
              "Enseña la ubicación de raíces en cuerda 6 (E-F-G-A-B-C) y cuerda 5 (A-B-C-D-E-F) para mover cualquier acorde de cejilla.",
              "Introduce la caja 1 de la escala pentatónica menor (ej. Em / G mayor) con púa alternada estricta (abajo-arriba).",
            ],
            practicalExercises: [
              "Cejilla progresiva: empezar practicando el acorde de A mayor con cejilla en traste 5 (donde las cuerdas son más blandas) antes de bajar a F en traste 1.",
              "Arpegio acústico p-i-m-a-m-i en compás 6/8 (adoración lenta) sobre G – Em – C – D.",
              "Pentatónica menor en A (traste 5) en corcheas a 75 BPM subiendo y bajando limpiamente.",
            ],
            commonMistakes: [
              { mistake: "Cuerda 2 o 3 suena muerta dentro de la cejilla.", correction: "Mover el dedo índice 2 mm más cerca del traste metálico y deslizarlo ligeramente arriba/abajo para que la articulación no quede justo sobre la cuerda." },
            ],
            weeklyHomework: "Practicar progresión con cejilla (C – G – Am – F) a 75 BPM + pentatónica posición 1 con púa alternada.",
            passCriteria: "Ejecuta acordes con cejilla (forma E y forma A) con sonido limpio a tempo y toca la escala pentatónica posición 1 a 85 BPM sin tensión.",
          },
        ],
      },
      {
        levelCode: "03",
        levelName: "Intermedio",
        durationEstimate: "6 meses",
        coreObjective: "Sistema CAGED completo, tríadas en juegos de 3 cuerdas (1-2-3 y 2-3-4), guitarra eléctrica con efectos (delay dotted 8th, overdrive, reverb) y fraseo melódico.",
        integratedTheoryFocus: "Sistema CAGED, inversiones de tríadas en el mástil, modo mayor (3 notas por cuerda), lectura de charts con cortes rítmicos.",
        units: [
          {
            code: "GT-3.1",
            title: "Tríadas en el Mástil y Guitarra Eléctrica Contemporánea (Delay y Dinámica)",
            exactExplanation: [
              "En banda, la guitarra eléctrica rara vez debe tocar acordes de 6 cuerdas (choca con piano y acústica). Enseña tríadas mayores y menores en cuerdas 1-2-3 y 2-3-4 en 3 inversiones.",
              "Configuración de cadena de señal para eléctrica en iglesia/estudio: Compresor suave → Overdrive etapa 1 (cristalino) → Overdrive etapa 2 (coro/solo) → Delay (corchea con puntillo sincronizado al BPM) → Reverb ambiental.",
              "Técnicas expresivas: hammer-on, pull-off, slide y bend afinado (1/2 tono y 1 tono comprobado con la nota destino).",
            ],
            practicalExercises: [
              "Tocar I–V–vi–IV en D mayor usando solo tríadas en cuerdas 2-3-4 entre los trastes 5 y 10.",
              "Ejercicio de Delay en corchea con puntillo (dotted 8th): tocar notas cortas con palm mute suave a 120 BPM creando textura rítmica limpia.",
              "Bends afinados: tocar traste 9 en cuerda 3 (E), luego estirar desde traste 7 (D → E) igualando la afinación exacta.",
            ],
            commonMistakes: [
              { mistake: "Bends desafinados (quedarse corto) o vibrato nervioso.", correction: "Usar dedos 1 y 2 como apoyo detrás del dedo 3 al estirar, rotando la muñeca como si girara una llave." },
            ],
            weeklyHomework: "Grabar una pista de acompañamiento en D mayor usando tríadas en cuerdas agudas + una línea melódica con delay limpio.",
            passCriteria: "Conecta tríadas mayores/menores en 3 zonas del mástil sin dudar y construye un tono eléctrico equilibrado con control de dinámica.",
          },
        ],
      },
      {
        levelCode: "04",
        levelName: "Avanzado",
        durationEstimate: "6 a 9 meses",
        coreObjective: "Improvisación conectando las 5 posiciones de escala mayor y pentatónica, arpegios de cuatríadas (maj7, m7, dom7), fingerstyle avanzado y lectura de estudio.",
        integratedTheoryFocus: "Modos griegos aplicados (Jónico, Dórico, Mixolidio, Eólico), arpegios de 7.ª, armonización de melodías en chord-melody.",
        units: [
          {
            code: "GT-4.1",
            title: "Improvisación Melódica por Notas del Acorde (Chord-Tone Soloing)",
            exactExplanation: [
              "Superar el vicio de 'subir y bajar escalas': enseñar a aterrizar en la 3.ª o 7.ª de cada acorde justo en el tiempo 1 del cambio armónico.",
              "Conexión horizontal en una sola cuerda para desarrollar oído melódico antes de volver a patrones verticales.",
            ],
            practicalExercises: [
              "Improvisar sobre progresión vi–IV–I–V tocando únicamente las notas de la tríada de cada acorde en tiempo real.",
              "Arpegios maj7 y m7 en dos octavas a 90 BPM en corcheas.",
            ],
            commonMistakes: [
              { mistake: "Tocar demasiadas notas sin pausas ni respiración melódica.", correction: "Imponer la regla de 'pregunta y respuesta': 2 compases de frase, 1 compás de silencio." },
            ],
            weeklyHomework: "Diseñar y grabar un solo estructurado de 16 compases sobre pista de adoración/rock contemporáneo aplicando notas objetivo y dinámica ascendente.",
            passCriteria: "Improvisa con intención melódica siguiendo los cambios armónicos en vivo y domina las 5 posiciones del mástil.",
          },
        ],
      },
      {
        levelCode: "05",
        levelName: "Especialización",
        durationEstimate: "6 a 12 meses",
        coreObjective: "Ejecución profesional en vivo y grabación multipista, diseño de pedalera/modeladores (HX Stomp, Kemper, Quad Cortex), arreglos acústicos solistas y recital final.",
        integratedTheoryFocus: "Arreglos de guitarras dobladas en estudio (L/R), ecualización en contexto de banda, lectura a vista de charts complejos.",
        units: [
          {
            code: "GT-5.1",
            title: "Producción de Guitarras en Estudio y Recital de Graduación",
            exactExplanation: [
              "Diferencia entre tono en habitación vs. tono en mezcla: recortar graves innecesarios (<100 Hz) y medios-agudos chillones para encajar en FOH y grabación.",
              "Preparación de 3 piezas finales: arreglo acústico solista, ejecución eléctrica en banda con cambios de escena y grabación multipista editada.",
            ],
            practicalExercises: [
              "Grabar pista rítmica doblada (izquierda/derecha) a 0 errores de sincronía con click-track.",
              "Ejecutar set completo de 15 minutos alternando roles de acompañamiento, ambiente y solo.",
            ],
            commonMistakes: [
              { mistake: "Exceso de ganancia (distorsión) o exceso de reverb que borra la definición en vivo.", correction: "Reducir la ganancia 30% en banda y ajustar el mix del reverb entre 20–30% para claridad en sala." },
            ],
            weeklyHomework: "Ensayar repertorio final completo y documentar mapa de presets/tonos para cada canción.",
            passCriteria: "Aprobación del Recital Final demostrando dominio técnico, tono profesional, lectura y liderazgo musical en ensamble.",
          },
        ],
      },
    ],
  },
  {
    id: "bass",
    title: "Bajo Eléctrico",
    monthlyPrice: "$100 / mes",
    audience: "Adolescentes, adultos y niños (con bajo escala corta)",
    overview:
      "Guía completa para formar bajistas sólidos: técnica limpia de dedos y muting absoluto, acoplamiento rítmico (pocket) con el bombo de la batería, clave de Fa, armonía funcional y groove profesional.",
    requiredEquipment: [
      "Bajo eléctrico de 4 o 5 cuerdas (escala corta recomendada para niños) y amplificador de bajo o interfaz.",
      "Correa ergonómica ajustada para que el instrumento quede a la misma altura sentado y de pie.",
      "Metrónomo y pistas de batería (drum loops).",
    ],
    classBlueprint90Min: [
      { minutes: "00–30 min", phase: "Bloque Teórico Integrado (30 min)", instruction: "Lectura en clave de Fa, ubicación de notas en el mástil, intervalos (1-5-8, 3.ª, 7.ª), armonía funcional y entrenamiento auditivo en graves." },
      { minutes: "30–40 min", phase: "Técnica de Mano Derecha y Muting (10 min)", instruction: "Alternancia estricta índice-medio (i-m) en cuerdas al aire a 70 BPM verificando cero resonancia de cuerdas vecinas." },
      { minutes: "40–65 min", phase: "Groove, Pocket y Líneas de Bajo (25 min)", instruction: "Trabajo con pista de batería real acoplando cada nota al bombo y cuidando la duración exacta de cada silencio." },
      { minutes: "65–82 min", phase: "Aplicación en Canción Completa (17 min)", instruction: "Tocar canción de repertorio respetando dinámica (notas largas en verso, corcheas firmes en coro)." },
      { minutes: "82–90 min", phase: "Cierre y Tarea (8 min)", instruction: "Registrar BPM, revisar limpieza de muting y asignar tarea semanal." },
    ],
    levels: [
      {
        levelCode: "01",
        levelName: "Iniciación",
        durationEstimate: "3 a 4 meses",
        coreObjective: "Postura, alternancia limpia índice-medio, control de silencios (muting) y ejecución firme de fundamentales en 4/4 con metrónomo.",
        integratedTheoryFocus: "Cuerdas E-A-D-G, notas hasta traste 5 en todas las cuerdas, redondas, blancas, negras y silencios.",
        units: [
          {
            code: "BA-1.1",
            title: "Técnica Fingerstyle, Muting Flotante y Pulso con Bombo",
            exactExplanation: [
              "En el bajo, silenciar las cuerdas que NO se tocan es tan importante como tocar. Enseña el apoyo del pulgar derecho (floating thumb o apoyo en pastilla/cuerda superior) para apagar las cuerdas graves.",
              "Alternar SIEMPRE índice y medio (i-m-i-m) como si los dedos caminaran sobre la cuerda, descansando el dedo en la cuerda superior (rest stroke).",
              "Explicar la duración de las notas: una negra dura exactamente 1 tiempo; al levantar ligeramente el dedo izquierdo se corta el sonido limpiamente.",
            ],
            practicalExercises: [
              "Caminata i-m en negras y corcheas sobre E, A, D y G a 70 BPM buscando volumen idéntico entre dedo índice y dedo medio.",
              "Acompañamiento de progresión C – G – Am – F tocando fundamentales en redondas (verso) y corcheas constantes (coro) a 75 BPM.",
            ],
            commonMistakes: [
              { mistake: "Dejar vibrando la cuerda Mi (E) mientras se toca en la cuerda Sol (G), creando ruido grave.", correction: "Apoyar el pulgar derecho sobre la cuerda E o A mientras se tocan cuerdas agudas." },
              { mistake: "Repetir el mismo dedo (solo índice) perdiendo fluidez en corcheas.", correction: "Contar en voz alta '1-2-1-2' asociando 1=índice y 2=medio a velocidad lenta (60 BPM)." },
            ],
            weeklyHomework: "15 min diarios: 5 min de alternancia i-m con metrónomo a 75 BPM + 10 min tocando progresiones I–V–vi–IV en C y G sobre pista de batería.",
            passCriteria: "Toca corcheas parejas a 85 BPM con alternancia i-m estricta y muting limpio sin zumbidos.",
          },
        ],
      },
      {
        levelCode: "02",
        levelName: "Principiante",
        durationEstimate: "4 a 6 meses",
        coreObjective: "Patrones 1–5–8 (raíz, quinta, octava), lectura inicial en clave de Fa, notas de paso diatónicas y acoplamiento con el bombo.",
        integratedTheoryFocus: "Escalas mayores y menores naturales en 1 octava, clave de Fa, patrones de bombo con corchea y puntillo.",
        units: [
          {
            code: "BA-2.1",
            title: "Geometría de Quinta y Octava + Acoplamiento con el Bombo",
            exactExplanation: [
              "Muestra la caja visual invariable en el bajo: la 5.ª justa está 1 cuerda abajo y 2 trastes a la derecha; la octava está 2 cuerdas abajo y 2 trastes a la derecha.",
              "Enseña a escuchar únicamente el bombo de la batería y hacer coincidir exactamente el ataque del bajo con cada golpe de bombo.",
            ],
            practicalExercises: [
              "Groove 1–5–8 sobre progresión pop/adoración a 85 BPM.",
              "Conectar acordes usando notas de paso diatónicas en el tiempo 4 (ej. C → [B] → Am → [G] → F).",
            ],
            commonMistakes: [
              { mistake: "Adelantarse al tempo cuando sube la energía del coro.", correction: "Practicar con metrónomo solo en tiempos 2 y 4 (simulando la caja) para fortalecer el pulso interno." },
            ],
            weeklyHomework: "Grabar 1 canción completa conectando acordes con notas de paso en el tiempo 4 y acoplando al bombo.",
            passCriteria: "Mantiene pocket firme con pista de batería durante 3 minutos seguidos integrando quintas, octavas y notas de paso.",
          },
        ],
      },
      {
        levelCode: "03",
        levelName: "Intermedio",
        durationEstimate: "6 meses",
        coreObjective: "Notas fantasma (ghost notes), síncopa en semicorcheas, arpegios de 7.ª, slash chords y estilos (gospel, funk, pop latino, rock).",
        integratedTheoryFocus: "Arpegios maj7, m7, dom7, inversiones de bajo (slash chords), lectura de charts con semicorcheas y ligaduras.",
        units: [
          {
            code: "BA-3.1",
            title: "Groove con Notas Fantasma, Síncopa y Dinámica Gospel/Funk",
            exactExplanation: [
              "Enseña la nota fantasma: apoyar suavemente los dedos izquierdos sobre la cuerda sin pisar el traste y pulsar con derecha, creando un golpe percusivo ('chug') que da vida al groove.",
              "Análisis de arreglos de bajo contemporáneo: cuándo quedarse quieto en notas largas y cuándo meter un fill breve en el compás 8.",
            ],
            practicalExercises: [
              "Groove funk/gospel en E menor combinando tónica, 7.ª menor, octava y 2 notas fantasma a 92 BPM.",
              "Lectura de 16 compases en clave de Fa con síncopas de semicorchea.",
            ],
            commonMistakes: [
              { mistake: "Meter adornos (fills) encima de la melodía del cantante.", correction: "Regla de ensamble: los fills de bajo van solo en los espacios vacíos donde la voz respira." },
            ],
            weeklyHomework: "Estudiar y grabar 2 grooves contrastantes (balada con slash chords + funk/gospel con ghost notes).",
            passCriteria: "Ejecuta grooves sincopados con ghost notes limpias a 95 BPM y lee charts de ensayo con precisión rítmica.",
          },
        ],
      },
      {
        levelCode: "04",
        levelName: "Avanzado",
        durationEstimate: "6 a 9 meses",
        coreObjective: "Técnica de Slap limpia (thumb & pop), walking bass básico, bajo de 5 cuerdas (si aplica), improvisación modal y grabación directa.",
        integratedTheoryFocus: "Cromáticos de aproximación, walking bass sobre II–V–I, modos Dórico y Mixolidio en el bajo.",
        units: [
          {
            code: "BA-4.1",
            title: "Slap & Pop Controlado y Walking Bass Funcional",
            exactExplanation: [
              "Slap: golpear con el hueso lateral del pulgar paralelo a la cuerda justo al final del diapasón dejando rebotar la muñeca; Pop: enganchar cuerda D o G con el índice sin jalar excesivamente.",
              "Walking bass: 4 negras por compás usando notas del acorde en tiempos 1 y 3, y notas de paso/aproximación cromática en tiempo 4.",
            ],
            practicalExercises: [
              "Patrón Slap-Ghost-Pop en octavas a 85 BPM con absoluta uniformidad de volumen.",
              "Construir 12 compases de walking bass sobre progresión II–V–I en C y F.",
            ],
            commonMistakes: [
              { mistake: "Golpear demasiado fuerte en slap saturando la señal y perdiendo el tempo.", correction: "Practicar slap a volumen bajo con compresor apagado para dominar el control dinámico real." },
            ],
            weeklyHomework: "Grabar 16 compases de slap groove a 90 BPM y 12 compases de walking bass fluido.",
            passCriteria: "Domina slap limpio a tiempo y construye líneas walking bass melódicas sin perder el centro armónico.",
          },
        ],
      },
      {
        levelCode: "05",
        levelName: "Especialización",
        durationEstimate: "6 a 12 meses",
        coreObjective: "Tono profesional de estudio/directo (DI, preamps, compresión), lectura a primera vista en clave de Fa y recital de graduación con sección rítmica.",
        integratedTheoryFocus: "Ecualización del bajo en mezcla (80 Hz sub, 700 Hz definición), arreglos de sección rítmica, dirección de groove.",
        units: [
          {
            code: "BA-5.1",
            title: "Grabación Multipista de Bajo y Recital Final",
            exactExplanation: [
              "Preparar señal limpia para estudio y consola de iglesia (DI balanceada + control de dinámica con dedos).",
              "Presentación final de 3 estilos contrastantes en vivo con baterista y banda.",
            ],
            practicalExercises: [
              "Grabar pista de bajo en DAW sin edición cuantizada manteniendo consistencia de micro-tiempo con el bombo.",
            ],
            commonMistakes: [
              { mistake: "Diferencias bruscas de volumen entre notas graves y agudas al grabar.", correction: "Ajustar distancia de mano derecha al puente/mástil y técnica de ataque pareja." },
            ],
            weeklyHomework: "Preparar set final de graduación con charts y notas de dinámica.",
            passCriteria: "Evaluación final aprobada con pocket profesional, lectura, versatilidad estilística y sonido limpio.",
          },
        ],
      },
    ],
  },
  {
    id: "drums",
    title: "Batería y Percusión",
    monthlyPrice: "$100 / mes",
    audience: "Niños, adolescentes y adultos",
    overview:
      "Guía pedagógica completa de batería: agarre saludable (matched grip), control de rebote, rudimentos esenciales, independencia de 4 extremidades, lectura rítmica, uso musical del metrónomo (click) y dinámica en iglesia/ensamble.",
    requiredEquipment: [
      "Baquetas 5A (o 7A para niños), pad de práctica de goma y metrónomo.",
      "Batería acústica o electrónica para práctica semanal (en sede presencial disponemos de batería acústica).",
      "Protección auditiva (tapones con filtro o audífonos cerrados/in-ear) obligatoria en batería acústica.",
    ],
    classBlueprint90Min: [
      { minutes: "00–30 min", phase: "Bloque Teórico y Lectura Rítmica (30 min)", instruction: "Compases (4/4, 3/4, 6/8), subdivisiones binarias y ternarias, lectura de notación de batería, forma musical (4/8 compases) y oído rítmico." },
      { minutes: "30–42 min", phase: "Pad de Práctica y Rudimentos (12 min)", instruction: "Calentamiento de muñecas y rebote: golpes simples (RLRL), dobles (RRLL) y paradiddles (RLRR LRLL) con metrónomo." },
      { minutes: "42–67 min", phase: "Independencia, Groove y Fills (25 min)", instruction: "Construir el ritmo de la unidad extremidad por extremidad y enlazar 3 compases de groove + 1 compás de fill sin perder el pulso." },
      { minutes: "67–82 min", phase: "Tocar con Pista / Click-Track (15 min)", instruction: "Ejecutar una canción real con metrónomo cuidando dinámica (rimclick en verso, ride/crash controlado en coro)." },
      { minutes: "82–90 min", phase: "Cierre y Tarea (8 min)", instruction: "Evaluar estabilidad de tempo, relajar postura y asignar ejercicios con BPM exactos." },
    ],
    levels: [
      {
        levelCode: "01",
        levelName: "Iniciación",
        durationEstimate: "3 a 4 meses",
        coreObjective: "Agarre matched grip sin tensión, conteo en voz alta, golpes simples y primer groove básico en 4/4 con bombo, caja y hi-hat.",
        integratedTheoryFocus: "Pulso en 4/4, negras, corcheas, notación básica de batería (bombo espacio 1, caja espacio 3, hi-hat arriba).",
        units: [
          {
            code: "DR-1.1",
            title: "Agarre Matched Grip, Rebote y Primer Groove Rock/Pop en 4/4",
            exactExplanation: [
              "Punto de balance (fulcro): sujetar la baqueta aproximadamente a 1/3 desde la base entre el pulgar y la primera falange del índice; los otros 3 dedos envuelven suavemente sin estrangular.",
              "Palmas mirando hacia abajo (agarre alemán/americano) formando una 'V' con las baquetas sobre el centro del parche.",
              "Construcción del groove 1: Hi-hat en corcheas (1 y 2 y 3 y 4 y), Caja en tiempos 2 y 4, Bombo en tiempos 1 y 3. Siempre contar en voz alta.",
            ],
            practicalExercises: [
              "8 golpes con mano derecha + 8 con izquierda (8 on a hand) a 70 BPM observando rebote libre.",
              "Groove 4/4 a 70 BPM durante 2 minutos sin acelerar; luego añadir bombo en '3 y' (1, 3, 3-y).",
              "Fill básico de 1 compás en corcheas bajando por caja y toms (1-y 2-y 3-y 4-y) aterrizando en crash + bombo en el 1.",
            ],
            commonMistakes: [
              { mistake: "Acelerar durante el fill y llegar tarde o temprano al tiempo 1.", correction: "Hacer que el estudiante cuente '1-y-2-y-3-y-4-y-UN!' en voz alta durante todo el fill a 65 BPM." },
              { mistake: "Golpear con todo el brazo tenso dejando la baqueta 'enterrada' en el parche.", correction: "Pedir que imagine que el parche está caliente: la baqueta toca y rebota hacia arriba inmediatamente." },
            ],
            weeklyHomework: "15 min diarios: 5 min de pad (RLRL y 8 on a hand a 75 BPM) + 10 min de groove básico + fill de 1 compás con metrónomo.",
            passCriteria: "Mantiene groove 4/4 con 3 variaciones de bombo y 1 fill limpio a 80 BPM sin perder el click.",
          },
        ],
      },
      {
        levelCode: "02",
        levelName: "Principiante",
        durationEstimate: "4 a 6 meses",
        coreObjective: "Rudimentos base (dobles, paradiddle, flam), semicorcheas, compás 6/8 de adoración y control dinámico de platos.",
        integratedTheoryFocus: "Compás 6/8 (sentido ternario), semicorcheas (1-e-&-a), acentos y ghost notes básicas en caja.",
        units: [
          {
            code: "DR-2.1",
            title: "Compás 6/8 de Adoración, Dobles y Control de Dinámica en Iglesia",
            exactExplanation: [
              "En 6/8 contamos '1-2-3-4-5-6' con acento principal en 1 (bombo) y 4 (caja/rimclick). Es uno de los compases más usados en adoración contemporánea.",
              "Enseña 'mezcla interna del baterista': en salas/iglesias los platos suenan mucho más fuerte que los tambores; entrenar golpear platos suavemente (borde con ángulo suave) y caja con centro firme.",
            ],
            practicalExercises: [
              "Groove 6/8 con rimclick (aro) en tiempo 4 (verso) pasando a caja abierta en tiempo 4 (coro) a 68 BPM.",
              "Golpes dobles (RRLL) y Paradiddle (RLRR LRLL) en pad de 65 a 90 BPM.",
            ],
            commonMistakes: [
              { mistake: "Golpear los platos crash de frente rompiendo la dinámica de la banda.", correction: "Usar movimiento lateral de barrido ('glancing blow') y controlar el volumen según la sección de la canción." },
            ],
            weeklyHomework: "Practicar 6/8 con transición verso→coro y paradiddles diarios en pad a 80 BPM.",
            passCriteria: "Ejecuta grooves en 4/4 y 6/8 con control dinámico claro y domina dobles y paradiddles a 85 BPM.",
          },
        ],
      },
      {
        levelCode: "03",
        levelName: "Intermedio",
        durationEstimate: "6 meses",
        coreObjective: "Independencia con hi-hat de pie (chick en 2 y 4), notas fantasma en caja, grooves de semicorchea, apertura de hi-hat y lectura fluida.",
        integratedTheoryFocus: "Síncopa de semicorchea, desplazamientos de caja, construcción de mapa de canción (song form).",
        units: [
          {
            code: "DR-3.1",
            title: "Ghost Notes en Caja, Apertura de Hi-Hat y Groove Contemporáneo",
            exactExplanation: [
              "Diferenciar dos alturas exactas de baqueta en mano izquierda: 2 cm sobre el parche para ghost notes (suaves) y 20 cm para el backbeat en tiempos 2 y 4.",
              "Enseñar aperturas controladas de hi-hat en la 'y' del tiempo 4 cerrando limpiamente en el tiempo 1.",
            ],
            practicalExercises: [
              "Groove de 16avos a dos manos o una mano integrando ghost notes en '2-e' y '3-a' a 85 BPM.",
              "Lectura de chart de 32 compases con cortes de banda (hits) y cambios de dinámica.",
            ],
            commonMistakes: [
              { mistake: "Las ghost notes suenan casi igual de fuertes que el acento principal.", correction: "Practicar solo mano izquierda en caja exagerando extremo suave (pp) vs. acento firme (f)." },
            ],
            weeklyHomework: "Grabar una canción completa con click-track integrando ghost notes y 2 aperturas limpias de hi-hat.",
            passCriteria: "Ejecuta grooves con ghost notes diferenciadas, lee charts de ensayo y mantiene precisión con click-track.",
          },
        ],
      },
      {
        levelCode: "04",
        levelName: "Avanzado",
        durationEstimate: "6 a 9 meses",
        coreObjective: "Polirritmia básica, fills lineales (linear drumming), estilos latinos/gospel/fusion, afinación de batería y grabación profesional.",
        integratedTheoryFocus: "Seisillos, fraseo lineal (ninguna extremidad golpea al mismo tiempo), afinación por tensión pareja.",
        units: [
          {
            code: "DR-4.1",
            title: "Fraseo Lineal, Fills en Seisillos y Afinación de Batería",
            exactExplanation: [
              "Fills lineales clásicos (ej. R-L-K-K o R-L-R-L-K-K en seisillos) distribuidos entre caja, tom 1, tom de piso y bombo.",
              "Afinación práctica: apretar tensores en cruz (estrella), igualar tono en cada tornillo y controlar armónicos sin ahogar el tambor.",
            ],
            practicalExercises: [
              "Patrón lineal R-L-K-K en semicorcheas a 90–110 BPM entrando y saliendo del groove sin perder el pulso.",
              "Taller práctico de afinación de caja y toms en clase.",
            ],
            commonMistakes: [
              { mistake: "Desbalance de volumen entre manos y bombo durante fills lineales.", correction: "Aislar el patrón en tempo lento (65 BPM) asegurándose de que cada golpe tenga peso musical." },
            ],
            weeklyHomework: "Preparar 2 canciones en estilos contrastantes (gospel/fusion + rock/adoración) aplicando fills lineales musicales.",
            passCriteria: "Demuestra precisión de tiempo avanzada, afinación funcional del kit y lenguaje estilístico versátil.",
          },
        ],
      },
      {
        levelCode: "05",
        levelName: "Especialización",
        durationEstimate: "6 a 12 meses",
        coreObjective: "Batería híbrida (triggers/SPD-SX con secuencias), microfonía básica de batería, liderazgo rítmico en vivo y recital de graduación.",
        integratedTheoryFocus: "Sincronización con secuencias/multitracks en vivo, mezcla de in-ears para bateristas, dirección de dinámicas.",
        units: [
          {
            code: "DR-5.1",
            title: "Ejecución con Secuencias/Click en Vivo y Recital Final",
            exactExplanation: [
              "Cómo tocar con secuencias y guía de voz (cues) sin sonar robótico: respirar con la banda y sostener el bolsillo rítmico.",
              "Preparación de set de graduación de 3 piezas en vivo demostrando control de volumen, musicalidad y solidez.",
            ],
            practicalExercises: [
              "Ejecutar set de 15 min con click-track y transiciones enlazadas sin cortes.",
            ],
            commonMistakes: [
              { mistake: "Perseguir el click cuando ocurre un micro-desajuste.", correction: "Aprender a re-alinearse suavemente en 1 o 2 pulsos sin frenazos bruscos." },
            ],
            weeklyHomework: "Ensayo general del repertorio de graduación.",
            passCriteria: "Aprobación del Recital Final con estándar profesional de tiempo, dinámica, lectura y musicalidad.",
          },
        ],
      },
    ],
  },
];
