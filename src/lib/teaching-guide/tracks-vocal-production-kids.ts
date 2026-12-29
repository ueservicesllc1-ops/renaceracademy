import type { ProgramTeachingGuide } from "./types";

export const VOCAL_PRODUCTION_KIDS_GUIDES: ProgramTeachingGuide[] = [
  {
    id: "singing",
    title: "Canto y Formación Vocal",
    monthlyPrice: "$100 / mes",
    audience: "Niños, adolescentes y adultos",
    overview:
      "Guía pedagógica completa de técnica vocal saludable: respiración costo-diafragmática, tracto vocal semiocluido (SOVT), afinación exacta, paso limpio entre voz de pecho, mixta y cabeza, técnica de micrófono y canto en equipo de alabanza/solista.",
    requiredEquipment: [
      "Teclado o piano para dar referencias exactas de afinación y escalas de vocalización.",
      "Espejo (para revisar postura de mandíbula, cuello y hombros) y agua a temperatura ambiente.",
      "Micrófono dinámico (SM58 o similar) con base para práctica de técnica escénica y distancia.",
    ],
    classBlueprint90Min: [
      { minutes: "00–30 min", phase: "Bloque Teórico y Oído Vocal (30 min)", instruction: "Entrenamiento auditivo, entonación de intervalos (2.ª, 3.ª, 5.ª, 8.ª), lectura melódica progresiva, ritmo aplicado al texto y anatomía/higiene vocal." },
      { minutes: "30–40 min", phase: "Relajación Corporal y Respiración (10 min)", instruction: "Soltar cuello, hombros y mandíbula. 3 ciclos de respiración costo-diafragmática silenciosa + dosificación con 'S' constante (12–20 seg)." },
      { minutes: "40–58 min", phase: "Calentamiento SOVT y Técnica Vocal (18 min)", instruction: "Trino de labios (lip trill) o pajilla en 5 notas y octavas; vocalizaciones de pecho, mixta y cabeza." },
      { minutes: "58–82 min", phase: "Repertorio e Interpretación con Micrófono (24 min)", instruction: "Trabajar 1 canción frase por frase: afinación, dicción, puntos de respiración, emoción y distancia al micrófono." },
      { minutes: "82–90 min", phase: "Enfriamiento Vocal y Tarea (8 min)", instruction: "2 minutos de humming suave descendente (cool-down) y asignación de pista de vocalización semanal." },
    ],
    levels: [
      {
        levelCode: "01",
        levelName: "Iniciación",
        durationEstimate: "3 a 4 meses",
        coreObjective: "Eliminar tensión en garganta/hombros, dominar respiración diafragmática, igualar notas (pitch matching) y cantar 2 canciones completas afinadas en rango cómodo.",
        integratedTheoryFocus: "Reconocimiento de agudo/grave, pulso, escala mayor cantada (Do-Re-Mi-Fa-Sol-La-Si-Do), fraseo básico.",
        units: [
          {
            code: "VO-1.1",
            title: "Respiración Costo-Diafragmática, Higiene Vocal y Afinación Base",
            exactExplanation: [
              "NUNCA pedir 'infla el pecho y sube los hombros'. Enseña a inhalar silenciosamente expandiendo costillas inferiores y abdomen hacia los lados (360 grados) manteniendo el esternón estable.",
              "Explica el principio SOVT (Trino de labios / Lip Trill): crea contrapresión saludable que relaja las cuerdas vocales y evita empujar desde la garganta.",
              "Para estudiantes con dificultad de afinación: tocar 1 nota en el piano, pedir que la escuchen 2 segundos en silencio ('imagínala primero') y luego la canten en 'Mmm' (humming) antes de abrir a vocal.",
            ],
            practicalExercises: [
              "Inhalar en 4 tiempos, sostener relajado 2 tiempos, exhalar en 'Ssss' pareja durante 12–16 tiempos sin colapsar el pecho.",
              "Lip Trill en escala de 5 notas (1-2-3-4-5-4-3-2-1) subiendo por semitonos dentro del rango cómodo.",
              "Ejercicio 'Mmm → Ma' en notas largas verificando vibración frontal (máscara) y mandíbula suelta.",
            ],
            commonMistakes: [
              { mistake: "Levantar la barbilla al subir a notas agudas (comprime la laringe).", correction: "Pedir que mire un punto fijo a la altura de sus ojos o haga una leve inclinación de cabeza hacia abajo en la nota más alta." },
              { mistake: "Empujar demasiado aire (voz airosa o forzada).", correction: "Colocar la palma a 5 cm de la boca mientras canta 'Ma': debe sentir calidez suave, no un viento fuerte." },
            ],
            weeklyHomework: "15 min diarios (5 días/semana): 5 min de respiración + lip trill con pista de vocalización + 10 min practicando verso y coro de la canción asignada frente al espejo.",
            passCriteria: "Canta una canción completa en su tesitura cómoda con afinación estable, hombros relajados y sin fatiga ni carraspeo.",
          },
        ],
      },
      {
        levelCode: "02",
        levelName: "Principiante",
        durationEstimate: "4 a 6 meses",
        coreObjective: "Control de registros (pecho y cabeza), suavizar el quiebre (passaggio), dicción limpia y técnica básica de micrófono.",
        integratedTheoryFocus: "Intervalos mayores y menores (3.ª, 4.ª, 5.ª, 8.ª), lectura melódica básica, subdivisión rítmica en la letra.",
        units: [
          {
            code: "VO-2.1",
            title: "Unificación de Registros (Voz Mixta Inicial) y Técnica de Micrófono",
            exactExplanation: [
              "Explica la diferencia entre voz de pecho (cálida, registro grave/medio) y voz de cabeza (ligera, agudos). El objetivo NO es gritar en pecho hasta romperse, sino aligerar progresivamente entrando al puente vocal.",
              "Usa sílabas con consonante guía y vocal estrecha ('Ney', 'Mum', 'Gug') para mantener cierre cordal equilibrado al cruzar el passaggio.",
              "Técnica de micrófono: sostener a 2–3 dedos de la boca en pasajes suaves y alejar suavemente (8–12 cm) en notas agudas potentes para no saturar la consola.",
            ],
            practicalExercises: [
              "Arpegios de octava y media (1-3-5-8-5-3-1) en 'Gug' y 'Ney' cruzando el puente sin brusquedad.",
              "Lectura de canción marcando con lápiz cada punto exacto de respiración ('v') para no cortar palabras a la mitad.",
            ],
            commonMistakes: [
              { mistake: "Apretar la vocal 'A' o 'I' demasiado abierta en notas agudas ('gritar').", correction: "Modificar sutilmente la vocal hacia un espacio más vertical/redondo ('A' ligeramente hacia 'O', 'E' hacia 'Eh') para liberar resonancia." },
            ],
            weeklyHomework: "Practicar vocalizaciones 'Ney/Mum' 10 min diarios + ensayar canción completa practicando distancia de micrófono.",
            passCriteria: "Cruza el puente vocal sin quiebres bruscos y canta con dicción inteligible y buen manejo de micrófono.",
          },
        ],
      },
      {
        levelCode: "03",
        levelName: "Intermedio",
        durationEstimate: "6 meses",
        coreObjective: "Voz mixta consistente, armonización vocal (segundas y terceras voces en coro/iglesia), agilidad (melismas limpios) y control dinámico.",
        integratedTheoryFocus: "Armonía vocal por terceras y sextas, construcción de acordes cantados, oído armónico en ensamble.",
        units: [
          {
            code: "VO-3.1",
            title: "Armonía Vocal en Ensamble y Agilidad Controlada",
            exactExplanation: [
              "Cómo entrenar voces de coro/alabanza: primero cantar la melodía principal, luego sostener la 3.ª superior o inferior escuchando la nota del piano y después cantando contra la melodía grabada sin desviarse.",
              "Agilidad vocal (runs/melismas): practicar siempre lento en staccato suave sobre escala pentatónica antes de acelerar.",
            ],
            practicalExercises: [
              "Tríadas cantadas en arpegio y luego sosteniendo la 3.ª del acorde mientras el maestro canta la fundamental.",
              "Patrón pentatónico descendente (5-3-2-1) a 70 BPM subiendo progresivamente a 100 BPM con nitidez en cada nota.",
            ],
            commonMistakes: [
              { mistake: "Al hacer segunda voz, el estudiante vuelve inconscientemente a cantar la melodía principal.", correction: "Practicar la segunda voz aislada hasta memorizarla como si fuera una canción independiente, luego introducir la melodía principal a volumen bajo." },
            ],
            weeklyHomework: "Grabar pista de segunda voz sobre el coro de una canción de adoración y enviar para evaluación de afinación.",
            passCriteria: "Sostiene una armonía vocal (2.ª o 3.ª voz) durante un coro completo con afinación firme y ejecuta adornos limpios sin desafinar.",
          },
        ],
      },
      {
        levelCode: "04",
        levelName: "Avanzado",
        durationEstimate: "6 a 9 meses",
        coreObjective: "Belting saludable, vibrato libre, interpretación escénica madura, arreglos vocales y grabación de voces en estudio.",
        integratedTheoryFocus: "Arreglos corales a 3 voces, lectura de partituras vocales, análisis estilístico (gospel, balada, pop).",
        units: [
          {
            code: "VO-4.1",
            title: "Belting Seguro, Resonancia y Grabación Vocal en Estudio",
            exactExplanation: [
              "Belting saludable = mezcla con predominancia de pecho + brillo resonancial (twang controlado) + apoyo firme, NUNCA apretar la garganta ni elevar la laringe forzadamente.",
              "Preparación para estudio: control de consonantes explosivas (P, T, B con antipop), consistencia de afinación y grabación de dobles vocales (backing vocals) exactos.",
            ],
            practicalExercises: [
              "Sostenidos con crescendo y decrescendo (messa di voce: pp → f → pp) manteniendo afinación milimétrica.",
              "Grabar voz principal + 2 pistas de armonías en DAW revisando sincronía de cierres de consonantes ('S', 'T').",
            ],
            commonMistakes: [
              { mistake: "Perder afinación (quedarse plano/flat) al bajar el volumen en finales de frase.", correction: "Mantener el soporte costal activo hasta DESPUÉS de terminar la nota." },
            ],
            weeklyHomework: "Preparar un arreglo vocal propio de 1 canción (voz principal + armonías en coro) y entregar grabación de estudio.",
            passCriteria: "Demuestra potencia controlada sin fatiga, afinación de estudio y expresividad artística madura.",
          },
        ],
      },
      {
        levelCode: "05",
        levelName: "Especialización",
        durationEstimate: "6 a 12 meses",
        coreObjective: "Resistencia vocal para sets en vivo completos, dirección de ensambles vocales, audición profesional y recital de graduación.",
        integratedTheoryFocus: "Montaje de ensayos vocales, higiene de gira/servicio dominical, interpretación integral.",
        units: [
          {
            code: "VO-5.1",
            title: "Resistencia Escénica y Recital Final de Graduación",
            exactExplanation: [
              "Planificación de rutina completa para un servicio o concierto de 45 min: calentamiento previo de 15 min, hidratación, gestión de energía vocal y enfriamiento posterior.",
              "Montaje de 3 canciones contrastantes en vivo con banda demostrando técnica, afinación, conexión comunicativa y liderazgo vocal.",
            ],
            practicalExercises: [
              "Simulación completa de recital en vivo con micrófono y monitoreo in-ear/piso.",
            ],
            commonMistakes: [
              { mistake: "Sobre-cantar en el ensayo de sonido (soundcheck) llegando fatigado a la presentación.", correction: "Marcar el soundcheck al 70% de energía vocal preservando la voz para el evento real." },
            ],
            weeklyHomework: "Ensayo integral del repertorio de graduación con rutina completa de calentamiento y enfriamiento.",
            passCriteria: "Aprobación del Recital Final ante dirección académica con técnica saludable, afinación y presencia escénica profesional.",
          },
        ],
      },
    ],
  },
  {
    id: "music-production",
    title: "Producción Musical, Mezcla en Vivo y Consolas Digitales para Iglesias",
    monthlyPrice: "$100 / mes",
    audience: "Adolescentes, adultos y equipos de audio de iglesias",
    overview:
      "Guía maestra completa de doble enfoque: (1) Producción en estudio (DAW, MIDI, grabación, edición, mezcla y masterización) y (2) Operación profesional de sonido en vivo y consolas digitales para iglesias (Behringer X32/M32, Allen & Heath SQ, Wing, estructura de ganancia, control de feedback, monitores In-Ear y transmisión en vivo/streaming).",
    requiredEquipment: [
      "Computadora con DAW (Logic Pro, Ableton Live, Studio One, Reaper o Pro Tools), interfaz de audio y audífonos de estudio cerrados.",
      "Consola digital de práctica (en sede presencial: consola digital + micrófonos dinámicos/condensador + cajas directas DI).",
      "Multipistas reales de banda/adoración para práctica de mezcla en vivo (Virtual Soundcheck) y estudio.",
    ],
    classBlueprint90Min: [
      { minutes: "00–30 min", phase: "Bloque Teórico de Audio y Señal (30 min)", instruction: "Teoría acústica/musical aplicada, entrenamiento auditivo de frecuencias (20 Hz–20 kHz), flujo de señal (Preamp → HPF → Gate → EQ → Comp → Bus/Main) y ruteo de consolas." },
      { minutes: "30–65 min", phase: "Práctica Directa en Consola Digital o DAW (35 min)", instruction: "El estudiante opera directamente: ajusta ganancia, limpia frecuencias problemáticas, arma escenas, mezclas In-Ear o graba/edita pistas." },
      { minutes: "65–80 min", phase: "Escucha Crítica A/B y Resolución de Fallas (15 min)", instruction: "Comparar antes/después (bypass) al mismo volumen, simular control de feedback o verificar mezcla broadcast en -14 LUFS." },
      { minutes: "80–90 min", phase: "Checklist Técnico y Tarea (10 min)", instruction: "Asignar mezcla de práctica, archivo de escena de consola o grabación para entregar en la siguiente sesión." },
    ],
    levels: [
      {
        levelCode: "01",
        levelName: "Iniciación — Flujo de Señal, DAW y Anatomía de Consola Digital",
        durationEstimate: "3 a 4 meses",
        coreObjective: "Dominar el flujo de señal completo (estudio y en vivo), cables/conectores, estructura de ganancia (gain staging) sin distorsión y navegación segura en DAW y consola digital.",
        integratedTheoryFocus: "Decibelios (dBFS vs dBu), frecuencias (20 Hz – 20 kHz), tipos de micrófonos (dinámico vs condensador + Phantom Power 48V), líneas balanceadas vs no balanceadas.",
        units: [
          {
            code: "MP-1.1",
            title: "Estructura de Ganancia (Gain Staging), Cables y Flujo de Señal en Iglesia y Estudio",
            exactExplanation: [
              "REGLA #1 DEL AUDIO: La ganancia (Preamp/Trim) NO es el volumen de la sala; la ganancia ajusta la señal eléctrica saludable entrando a la consola/interfaz. Objetivo: picos en -12 dBFS a -6 dBFS (zona verde-amarilla, NUNCA rojo/clip).",
              "Diferencia práctica de conectores: XLR (balanceado para micrófonos y salidas DI), TRS (balanceado o estéreo), TS (instrumentos como guitarra/teclado — requiere Caja Directa DI si el cable supera 5 metros para evitar ruido).",
              "Phantom Power (+48V): cuándo encenderlo (micrófonos de condensador y DI activas) y precaución de SIEMPRE mutear el canal antes de conectar/desconectar para proteger parlantes y oídos.",
              "En DAW: configurar tasa de muestreo (48 kHz / 24-bit estándar para video/streaming e iglesia), buffer size bajo (64–128 samples) al grabar y alto (512–1024) al mezclar.",
            ],
            practicalExercises: [
              "Conectar desde cero: 1 micrófono vocal dinámico, 1 guitarra por caja DI y 1 teclado estéreo; hacer ganancia limpia en cada canal con faders en 0 dB (unidad).",
              "Crear una sesión limpia en DAW con pistas nombradas, colores por grupo (Batería, Bajo, Teclados, Guitarras, Voces) y grabar 1 pista de voz limpia sin clipping.",
            ],
            commonMistakes: [
              { mistake: "Subir el fader al máximo (+10 dB) mientras la ganancia está casi en cero (genera ruido de piso y mala respuesta del compresor).", correction: "Poner el fader en 0 dB (unidad) primero y ajustar la ganancia hasta que el medidor marque saludable (-12 dB promedio)." },
              { mistake: "Conectar una guitarra directa a entrada de línea a 15 metros sin caja DI (sonido opaco y zumbido).", correction: "Insertar siempre una caja DI cerca del músico y correr cable XLR balanceado hacia la consola." },
            ],
            weeklyHomework: "Dibujar el diagrama de flujo de señal de su estudio o iglesia (entradas → consola/interfaz → salidas) + practicar ajuste de ganancia en 6 canales de multipista.",
            passCriteria: "Arma la conexión básica de 4 fuentes (voz, guitarra DI, teclado, playback) con ganancia saludable (-12 a -6 dBFS) y sin ruido ni clipping.",
          },
        ],
      },
      {
        levelCode: "02",
        levelName: "Principiante — Ecualización (EQ), Filtro Paso-Alto y Grabación/MIDI",
        durationEstimate: "4 a 6 meses",
        coreObjective: "Limpiar mezclas usando EQ sustractiva y filtros paso-alto (HPF), programar arreglos MIDI musicales y microfonear correctamente voces e instrumentos.",
        integratedTheoryFocus: "Mapa de frecuencias (Sub 20-60 Hz, Graves 60-200 Hz, Barro 200-500 Hz, Medios 500-2k Hz, Presencia 2-5k Hz, Aire 8-16k Hz).",
        units: [
          {
            code: "MP-2.1",
            title: "EQ Sustractiva, Filtro Paso-Alto (HPF) y Microfonía Práctica",
            exactExplanation: [
              "El secreto de una mezcla clara (en estudio e iglesia) es QUITAR antes de subir: usar Filtro Paso-Alto (HPF / Low Cut) en casi todo lo que no sea bombo o bajo (voces a 80–110 Hz, guitarras a 90–120 Hz, platos/overheads a 250–350 Hz).",
              "Técnica de barrido (Sweep & Cut): subir temporalmente +6 dB con Q estrecho, barrer entre 200–500 Hz hasta encontrar el sonido 'encajonado/barroso', y luego atenuar -3 a -5 dB.",
              "Microfonía en vivo e iglesia: colocar micrófonos de batería/amplificadores aprovechando el patrón polar cardioide (el punto ciego del micrófono apunta hacia lo que NO quieres captar, ej. el monitor de piso).",
            ],
            practicalExercises: [
              "Limpiar una mezcla multipista de 8 canales aplicando ÚNICAMENTE HPF, volumen y paneo (sin plugins exóticos) logrando claridad inmediata.",
              "Programar una base rítmica y armónica en MIDI (batería + piano + bajo) cuantizada con groove humano (85–90% cuantización, no robótica).",
            ],
            commonMistakes: [
              { mistake: "Subir +8 dB de agudos y graves en todos los canales ('sonrisa extrema') generando fatiga auditiva y feedback en vivo.", correction: "Primero cortar barro (250–400 Hz) y aplicar HPF; luego hacer ajustes suaves de máximo ±3 dB." },
            ],
            weeklyHomework: "Entregar mezcla balanceada con HPF y EQ sustractiva de la multipista de práctica + un arreglo MIDI de 16 compases.",
            passCriteria: "Aplica HPF y cortes de EQ sustractiva con criterio auditivo real mejorando la inteligibilidad de voz e instrumentos.",
          },
        ],
      },
      {
        levelCode: "03",
        levelName: "Intermedio — Dinámica (Compresión/Gate) y Operación de Consolas Digitales en Vivo",
        durationEstimate: "6 meses",
        coreObjective: "Dominar compresores y puertas de ruido (Gates), operar consolas digitales en vivo (X32/M32, SQ, Wing), configurar DCAs, subgrupos, efectos y eliminar feedback en iglesias.",
        integratedTheoryFocus: "Parámetros de compresión (Threshold, Ratio, Attack, Release, Makeup Gain), Gate en toms/bombo, ruteo de Buses/Auxiliares/Matrices/DCAs.",
        units: [
          {
            code: "MP-3.1",
            title: "Operación de Consolas Digitales (X32/M32/SQ), Buses, DCAs y Control de Feedback",
            exactExplanation: [
              "Arquitectura de consola digital paso a paso: Capas de faders (Inputs 1–16, 17–32, Aux/FX), Bus Sends (envíos a monitores y efectos), Subgrupos (procesar toda la batería junta), DCAs (controlar volumen de un grupo con 1 solo dedo sin alterar mezclas de monitores) y Matrices (enviar la mezcla principal a sala principal, lobby y transmisión).",
              "Compresión práctica para voces en vivo/iglesia: Ratio 3:1 a 4:1, Attack medio-rápido (5–15 ms), Release automático/medio (60–120 ms), reduciendo solo 3–6 dB en los picos fuertes del predicador o cantante.",
              "Eliminación profesional de Feedback (acoples) en iglesias: (1) Revisar ganancia y ubicación física del micrófono detrás de los parlantes principales, (2) Usar analizador RTA en el EQ gráfico/paramétrico del bus, (3) Cortar la frecuencia exacta que silba con Q estrecho (-3 a -6 dB), NUNCA destrozar todo el sonido bajando medios a ciegas.",
              "Monitoreo In-Ear (IEM) y Mezclas de Piso: configurar envíos Pre-Fader para que mover el volumen de la sala NO desajuste los audífonos de los músicos.",
            ],
            practicalExercises: [
              "Armar desde cero una escena de iglesia en consola digital (o editor offline X32-Edit / SQ MixPad): 16 canales nombrados y coloreados, 4 DCAs (Batería, Banda, Voces, Predicador), 2 efectos (Reverb + Tap Delay) y 4 mezclas In-Ear Pre-Fader.",
              "Simulación controlada de feedback en clase: identificar la frecuencia exacta con RTA y eliminarla con corte quirúrgico en menos de 15 segundos.",
              "Ajustar Gate en bombo y toms + compresión vocal controlada en Virtual Soundcheck.",
            ],
            commonMistakes: [
              { mistake: "Enviar monitores de músicos en modo Post-Fader (cuando bajas al guitarrista en la sala, el guitarrista deja de escucharse en sus audífonos).", correction: "Verificar que TODOS los buses de monitoreo (piso e In-Ear) estén en configuración Pre-Fader; solo los efectos (Reverb/Delay) y subgrupos van Post-Fader." },
              { mistake: "Sobre-comprimir una voz en vivo (-12 dB de reducción) provocando feedback inmediato cuando el cantante deja de cantar.", correction: "Mantener reducción de ganancia entre 3 y 6 dB en vivo y no abusar del Makeup Gain." },
            ],
            weeklyHomework: "Crear y entregar un archivo de escena completo (X32-Edit / SQ MixPad o plantilla DAW) listo para un servicio dominical de banda completa + grabar video de 2 min explicando su ruteo.",
            passCriteria: "Configura una consola digital desde cero (ganancia, HPF, EQ, compresión, DCAs, FX, In-Ears Pre-Fader) y resuelve feedback con precisión.",
          },
        ],
      },
      {
        levelCode: "04",
        levelName: "Avanzado — Mezcla Profesional, Transmisión en Vivo (Streaming) y Masterización",
        durationEstimate: "6 a 9 meses",
        coreObjective: "Mezcla paralela dedicada para transmisión en vivo (YouTube/Facebook Live) sin depender del volumen de la sala, mezcla de estudio con profundidad 3D y fundamentos de masterización (LUFS).",
        integratedTheoryFocus: "Mezcla Post-Fader vs Bus Independiente para Broadcast/Streaming, sonoridad integrada (-14 LUFS streaming), compresión paralela, reverb/delay con tiempo al BPM.",
        units: [
          {
            code: "MP-4.1",
            title: "Mezcla para Transmisión en Vivo (Church Broadcast) y Masterización",
            exactExplanation: [
              "¿Por qué el audio de la sala suena mal en Facebook/YouTube Live? Porque en la iglesia la batería y amplificadores suenan fuerte acústicamente en el salón, así que en el Main LR están bajitos; si envías el Main LR directo al streaming, en internet solo se escuchan voces sin banda.",
              "Solución profesional: crear un Bus Estéreo dedicado (Broadcast Mix) o mezcla vía USB/Dante en DAW, añadir 1–2 micrófonos de ambiente (Room Mics) para capturar el aplauso/congregación, y aplicar un limitador suave apuntando a -14 LUFS (True Peak -1.0 dBTP) para que suene fuerte y limpio en celulares.",
              "Masterización de estudio: revisión de balance tonal, EQ de precisión (±1.5 dB), compresión de bus suave (1–2 dB GR) y limitador final cumpliendo estándares de Spotify/Apple Music/YouTube.",
            ],
            practicalExercises: [
              "Configurar una mezcla Broadcast independiente desde consola/DAW con medidor LUFS alcanzando -14 LUFS limpios y claros en audífonos y altavoz de celular.",
              "Mezclar y masterizar una canción completa desde pistas crudas entregando WAV 24-bit y versión MP3 referenciada.",
            ],
            commonMistakes: [
              { mistake: "Enviar la señal del streaming demasiado baja (-30 LUFS) o saturada distorsionando en celulares.", correction: "Usar medidor LUFS + limitador final fijado en -1.0 dBTP y monitorear siempre la transmisión real en audífonos." },
            ],
            weeklyHomework: "Entregar mezcla + masterización final de 1 canción completa y una mezcla broadcast de 3 minutos verificada en -14 LUFS.",
            passCriteria: "Entrega una producción terminada con estándar comercial y demuestra dominio del flujo completo de transmisión en vivo para iglesia.",
          },
        ],
      },
      {
        levelCode: "05",
        levelName: "Especialización — Producción Integral y Dirección Técnica de Audio",
        durationEstimate: "6 a 12 meses",
        coreObjective: "Producción completa de un sencillo (EP/Single) desde preproducción hasta masterización y dirección técnica completa de un evento/servicio en vivo.",
        integratedTheoryFocus: "Diseño de sistemas PA, redes de audio digital (AES50/Dante), gestión de voluntarios de audio y entrega profesional.",
        units: [
          {
            code: "MP-5.1",
            title: "Proyecto Final: Producción de Sencillo + Operación de Servicio/Evento Real",
            exactExplanation: [
              "El estudiante dirige tanto la grabación/producción de 1 tema completo como el montaje, soundcheck, operación en vivo y grabación multipista de un ensayo o servicio real.",
              "Documentación profesional: Input List (lista de canales), Stage Plot (plano de escenario) y hoja de escenas.",
            ],
            practicalExercises: [
              "Entregar Input List, Stage Plot, escena digital documentada y mezcla final masterizada del proyecto de graduación.",
            ],
            commonMistakes: [
              { mistake: "Improvisar conexiones el día del evento sin Input List previa.", correction: "Planificar por escrito cada canal, alimentación 48V y envío de monitor 48 horas antes del evento." },
            ],
            weeklyHomework: "Completar documentación técnica y mezcla final de graduación.",
            passCriteria: "Aprobación del Proyecto Final ante dirección académica demostrando autonomía total en estudio y sonido en vivo.",
          },
        ],
      },
    ],
  },
  {
    id: "music-kids",
    title: "Music Kids (Iniciación Musical Infantil)",
    monthlyPrice: "$75 / mes",
    audience: "Niños de 5 a 9 años",
    overview:
      "Guía pedagógica lúdica y estructurada para niños pequeños: desarrollo del oído, sentido rítmico corporal, afinación vocal temprana, lectoescritura musical con colores/juegos y rotación guiada por piano, percusión y guitarra antes de elegir su instrumento definitivo.",
    requiredEquipment: [
      "Instrumentos de percusión menor (claves, panderetas, maracas, xilófono o campanas afinadas).",
      "Teclado/piano con etiquetas de colores removibles solo durante las primeras 4 semanas.",
      "Tarjetas visuales de figuras rítmicas (Ta = negra, Ti-Ti = corcheas, Shh = silencio).",
    ],
    classBlueprint90Min: [
      { minutes: "00–30 min", phase: "Teoría Musical Lúdica y Juegos Rítmicos (30 min)", instruction: "Canción de bienvenida, pulso corporal, lectura de tarjetas rítmicas ('Ta', 'Ti-Ti', 'Shh') y juegos de reconocimiento de notas/alturas con pausas dinámicas cada 10 min." },
      { minutes: "30–50 min", phase: "Oído, Canto y Afinación en Grupo (20 min)", instruction: "Imitación melódica 'eco', juegos de agudo/grave, fuerte/suave y canto afinado de repertorio infantil." },
      { minutes: "50–80 min", phase: "Práctica Instrumental Guiada (30 min)", instruction: "Práctica real en teclado/piano, percusión menor o guitarra escala infantil tocando melodías cortas con postura correcta." },
      { minutes: "80–90 min", phase: "Mini-Presentación y Reto de Casa (10 min)", instruction: "Cada niño muestra lo aprendido hoy con refuerzo positivo y lleva un reto sencillo de 5 minutos para practicar con sus padres." },
    ],
    levels: [
      {
        levelCode: "K1",
        levelName: "Etapa 1 — Despertar Rítmico y Auditivo (5–6 años)",
        durationEstimate: "3 a 4 meses",
        coreObjective: "Sentir y mantener el pulso constante, distinguir agudo/grave y fuerte/suave, y reproducir patrones rítmicos de 4 tiempos.",
        integratedTheoryFocus: "Pulso, negra (Ta), par de corcheas (Ti-Ti), silencio de negra (Shh), dinámica fuerte/suave.",
        units: [
          {
            code: "MK-1.1",
            title: "El Pulso, Sílabas Rítmicas (Ta / Ti-Ti) y Mapa de Teclas Negras",
            exactExplanation: [
              "Con niños pequeños las actividades cambian cada 8–10 minutos para mantener 100% de atención.",
              "Enseña 'Ta' = 1 aplauso (negra), 'Ti-Ti' = 2 aplausos rápidos (corcheas), 'Shh' = manos abiertas en silencio.",
              "En el piano, encontrar grupos de 2 teclas negras ('los gemelos') y 3 teclas negras ('los trillizos') para ubicar Do sin memorización aburrida.",
            ],
            practicalExercises: [
              "Juego del Eco Rítmico: el maestro toca 4 tiempos en claves y el niño responde exactamente igual.",
              "Tocar melodías simples en teclas negras (escala pentatónica natural: siempre suena bonito) desarrollando confianza inmediata.",
            ],
            commonMistakes: [
              { mistake: "Corregir con tono severo o dar explicaciones largas de más de 2 minutos.", correction: "Demostrar siempre con acción/sonido ('escucha y hazlo conmigo') y celebrar cada logro pequeño." },
            ],
            weeklyHomework: "Jugar 5 minutos al día con papá o mamá a aplaudir 4 tarjetas de Ta / Ti-Ti y ubicar los grupos de 2 y 3 teclas negras.",
            passCriteria: "Mantiene el pulso en una canción infantil completa, lee patrones de Ta/Ti-Ti/Shh y ubica Do en el teclado.",
          },
        ],
      },
      {
        levelCode: "K2",
        levelName: "Etapa 2 — Primeras Melodías y Exploración de Instrumentos (7–9 años)",
        durationEstimate: "4 a 6 meses",
        coreObjective: "Tocar melodías de 5 dedos en piano, cantar afinado en grupo, leer notas básicas en pentagrama y descubrir su afinidad instrumental (piano, guitarra, batería o canto).",
        integratedTheoryFocus: "Escala de Do mayor (Do-Re-Mi-Fa-Sol-La-Si), compás 4/4, lectura de primeras 5 notas en clave de Sol.",
        units: [
          {
            code: "MK-2.1",
            title: "Posición de 5 Dedos, Canto Afinado y Rotación Instrumental",
            exactExplanation: [
              "Introducir numeración de dedos 1–5 con canciones reconocibles y alegres usando mano derecha y luego izquierda.",
              "Dedicar 1 sesión al mes a explorar guitarra (escala 1/2 o 3/4), batería/percusión y canto para identificar el talento natural del niño y orientar a los padres al siguiente programa formal.",
            ],
            practicalExercises: [
              "Ejecutar 2 melodías completas de 8 compases en teclado con ritmo parejo a 75 BPM.",
              "Cantar escala Do–Sol–Do afinada con signos manuales (altura de mano subiendo/bajando).",
            ],
            commonMistakes: [
              { mistake: "Tocar con un solo dedo (índice) todas las notas del teclado.", correction: "Usar el juego 'cada dedo tiene su propia casa' (1=Do, 2=Re, 3=Mi, 4=Fa, 5=Sol)." },
            ],
            weeklyHomework: "Practicar la melodía semanal 10 minutos diarios (4 días/semana) usando los 5 dedos.",
            passCriteria: "Toca 2 melodías con los 5 dedos, lee patrones rítmicos básicos y recibe recomendación docente para pasar al Nivel 01 de su instrumento elegido.",
          },
        ],
      },
    ],
  },
];
