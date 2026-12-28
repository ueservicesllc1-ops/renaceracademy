import type { Locale } from "./types";

export interface AcademicQualityCopy {
  common: {
    loading: string;
    retry: string;
    save: string;
    saving: string;
    cancel: string;
    create: string;
    update: string;
    filter: string;
    all: string;
    noData: string;
    insufficientData: string;
    sessionExpired: string;
    accessDenied: string;
    loadError: string;
    sampleSize: string;
    domains: {
      theoretical: string;
      practical: string;
      integrated: string;
    };
    outcomeStatus: {
      achieved: string;
      evaluated_below_target: string;
      unevaluated: string;
    };
    riskLevel: {
      low: string;
      moderate: string;
      high: string;
      insufficient_data: string;
    };
    goalOrigin: {
      student_personal: string;
      teacher_assigned: string;
      academic_leadership: string;
    };
    goalStatus: {
      active: string;
      in_progress: string;
      achieved: string;
      archived: string;
    };
    coverageStatus: {
      assessed_and_completed: string;
      taught_not_assessed: string;
      not_taught: string;
      insufficient_data: string;
    };
    interventionStatus: {
      open: string;
      in_progress: string;
      monitoring: string;
      resolved: string;
      closed: string;
    };
  };
  student: {
    eyebrow: string;
    progressTitle: string;
    progressSubtitle: string;
    goalsTitle: string;
    goalsSubtitle: string;
    manageGoalsCta: string;
    backToProgress: string;
    kpiPublishedAvg: string;
    kpiAchievedComp: string;
    kpiBelowTarget: string;
    kpiUnevaluated: string;
    unevaluatedNote: string;
    domainSectionTitle: string;
    competencyMatrixTitle: string;
    evolutionTitle: string;
    practicalProfileTitle: string;
    practicalSubtitle: string;
    practiceAdvisoryBadge: string;
    publishedFeedbackTitle: string;
    pendingActivitiesTitle: string;
    recommendationsTitle: string;
    goalsSectionTitle: string;
    newPersonalGoal: string;
    goalTitleLabel: string;
    goalDescLabel: string;
    goalDomainLabel: string;
    goalTargetDateLabel: string;
    teacherVerifiedBadge: string;
    personalGoalBadge: string;
    emptyGoalsTitle: string;
    emptyGoalsDesc: string;
    emptyDevelopmentTitle: string;
    emptyDevelopmentDesc: string;
  };
  teacher: {
    eyebrow: string;
    title: string;
    subtitle: string;
    filterClassLabel: string;
    kpiClasses: string;
    kpiStudents: string;
    kpiAttention: string;
    kpiPublishedEvals: string;
    attentionSectionTitle: string;
    attentionAdvisoryNote: string;
    noAttentionTitle: string;
    noAttentionDesc: string;
    rosterOverviewTitle: string;
    studentDetailTitle: string;
    coverageTitle: string;
    goalsTitle: string;
    assignGoalBtn: string;
    verifyGoalBtn: string;
    guidanceLabel: string;
    verificationNotesLabel: string;
    selectStudentPrompt: string;
  };
  director: {
    eyebrow: string;
    title: string;
    subtitle: string;
    tabs: {
      overview: string;
      consistency: string;
      coverage: string;
      interventions: string;
      policy: string;
    };
    filterProgram: string;
    filterLevel: string;
    kpiMastery: string;
    kpiAssessments: string;
    kpiRetention: string;
    kpiProgression: string;
    kpiInterventions: string;
    kpiCoverage: string;
    programComparisonTitle: string;
    consistencyTitle: string;
    consistencyWarning: string;
    consistencyContextNote: string;
    hotspotsTitle: string;
    interventionsTitle: string;
    openInterventionBtn: string;
    internalNotesLabel: string;
    internalNotesConfidential: string;
    actionPlanLabel: string;
    followUpDateLabel: string;
    outcomeSummaryLabel: string;
    policyTitle: string;
    policyDefaultNotice: string;
    policyLastUpdated: string;
    policyReadOnlyNotice: string;
  };
}

const ES_QUALITY_COPY: AcademicQualityCopy = {
  common: {
    loading: "Cargando indicadores académicos reales...",
    retry: "Reintentar",
    save: "Guardar",
    saving: "Guardando...",
    cancel: "Cancelar",
    create: "Crear",
    update: "Actualizar",
    filter: "Filtrar",
    all: "Todos",
    noData: "Sin registros disponibles todavía",
    insufficientData: "Datos insuficientes",
    sessionExpired: "Tu sesión ha expirado. Inicia sesión nuevamente.",
    accessDenied: "No tienes permisos para acceder a esta vista.",
    loadError: "No se pudieron cargar los datos académicos.",
    sampleSize: "Muestra",
    domains: {
      theoretical: "Teórico",
      practical: "Práctico",
      integrated: "Integrado",
    },
    outcomeStatus: {
      achieved: "Lograda",
      evaluated_below_target: "En desarrollo (bajo meta)",
      unevaluated: "Sin evaluar aún",
    },
    riskLevel: {
      low: "Estable",
      moderate: "Atención moderada",
      high: "Atención prioritaria",
      insufficient_data: "Datos insuficientes",
    },
    goalOrigin: {
      student_personal: "Meta personal",
      teacher_assigned: "Asignada por docente",
      academic_leadership: "Dirección académica",
    },
    goalStatus: {
      active: "Activa",
      in_progress: "En progreso",
      achieved: "Lograda",
      archived: "Archivada",
    },
    coverageStatus: {
      assessed_and_completed: "Evaluada y completada",
      taught_not_assessed: "Impartida sin evaluar",
      not_taught: "Sin impartir",
      insufficient_data: "Evidencia insuficiente",
    },
    interventionStatus: {
      open: "Abierta",
      in_progress: "En curso",
      monitoring: "En seguimiento",
      resolved: "Resuelta",
      closed: "Cerrada",
    },
  },
  student: {
    eyebrow: "Excelencia Académica Estudiantil",
    progressTitle: "Mi Progreso y Desarrollo Musical",
    progressSubtitle:
      "Seguimiento real de competencias teóricas y prácticas, rúbricas publicadas y metas de aprendizaje.",
    goalsTitle: "Mis Metas de Aprendizaje",
    goalsSubtitle:
      "Gestiona tus metas personales de estudio y consulta las metas asignadas y verificadas por tus docentes.",
    manageGoalsCta: "Gestionar Mis Metas",
    backToProgress: "Volver a Mi Progreso",
    kpiPublishedAvg: "Promedio Publicado",
    kpiAchievedComp: "Competencias Logradas",
    kpiBelowTarget: "En Desarrollo (Bajo Meta)",
    kpiUnevaluated: "Pendientes de Evaluación",
    unevaluatedNote:
      "Las competencias sin evaluar no representan reprobación ni calificación cero.",
    domainSectionTitle: "Dominio de Competencias por Área",
    competencyMatrixTitle: "Estado de Competencias del Nivel",
    evolutionTitle: "Evolución Histórica de Competencias",
    practicalProfileTitle: "Desarrollo Musical Práctico (Rúbricas Publicadas)",
    practicalSubtitle:
      "Criterios verificados por tu docente en evaluaciones prácticas publicadas.",
    practiceAdvisoryBadge: "Práctica personal declarada (solo informativa)",
    publishedFeedbackTitle: "Retroalimentación Docente Publicada",
    pendingActivitiesTitle: "Actividades Académicas Pendientes",
    recommendationsTitle: "Recomendaciones Personalizadas",
    goalsSectionTitle: "Metas de Aprendizaje",
    newPersonalGoal: "Nueva Meta Personal",
    goalTitleLabel: "Título de la meta",
    goalDescLabel: "Descripción / plan de estudio",
    goalDomainLabel: "Área musical",
    goalTargetDateLabel: "Fecha objetivo (opcional)",
    teacherVerifiedBadge: "Verificada por docente",
    personalGoalBadge: "Meta personal",
    emptyGoalsTitle: "Aún no tienes metas de aprendizaje registradas",
    emptyGoalsDesc:
      "Crea una meta personal de práctica o espera las metas asignadas por tu docente.",
    emptyDevelopmentTitle: "Aún no hay evaluaciones publicadas en tu programa",
    emptyDevelopmentDesc:
      "Tus competencias, rúbricas y recomendaciones aparecerán aquí cuando tus docentes publiquen tus evaluaciones.",
  },
  teacher: {
    eyebrow: "Calidad Académica Docente",
    title: "Espacio de Calidad Académica",
    subtitle:
      "Seguimiento de clases asignadas, señales explicables de atención estudiantil, cobertura curricular y metas.",
    filterClassLabel: "Filtrar por grupo / clase",
    kpiClasses: "Clases Asignadas",
    kpiStudents: "Estudiantes Activos",
    kpiAttention: "Requieren Atención",
    kpiPublishedEvals: "Evaluaciones Publicadas",
    attentionSectionTitle: "Estudiantes que Requieren Atención Académica",
    attentionAdvisoryNote:
      "Indicadores estrictamente informativos con evidencia real. Nunca aplican sanciones automáticas.",
    noAttentionTitle: "Sin alertas académicas activas en tus grupos",
    noAttentionDesc:
      "Todos los estudiantes con evidencia suficiente mantienen indicadores estables.",
    rosterOverviewTitle: "Resumen de Desarrollo por Estudiante",
    studentDetailTitle: "Detalle Académico del Estudiante",
    coverageTitle: "Cobertura Curricular de Mis Clases",
    goalsTitle: "Metas de Aprendizaje de Estudiantes Asignados",
    assignGoalBtn: "Asignar Meta a Estudiante",
    verifyGoalBtn: "Verificar Logro",
    guidanceLabel: "Orientación visible para el estudiante",
    verificationNotesLabel: "Notas de verificación de logro",
    selectStudentPrompt: "Selecciona un estudiante de tu lista para ver su detalle completo.",
  },
  director: {
    eyebrow: "Aseguramiento de la Calidad Académica",
    title: "Panel de Dirección Académica",
    subtitle:
      "Indicadores institucionales verificados, consistencia evaluativa, cobertura curricular, intervenciones y políticas.",
    tabs: {
      overview: "Resumen Institucional",
      consistency: "Consistencia Docente",
      coverage: "Cobertura y Dificultades",
      interventions: "Intervenciones Académicas",
      policy: "Política de Calidad",
    },
    filterProgram: "Programa",
    filterLevel: "Nivel académico",
    kpiMastery: "Competencias Evaluadas",
    kpiAssessments: "Resultados Publicados",
    kpiRetention: "Retención Comparable",
    kpiProgression: "Aprobación de Progresión",
    kpiInterventions: "Intervenciones Abiertas",
    kpiCoverage: "Unidades Evaluadas",
    programComparisonTitle: "Comparativa por Programa y Nivel (6 Programas Oficiales)",
    consistencyTitle: "Consistencia de Evaluación Docente (Contextos Equivalentes)",
    consistencyWarning: "Muestra menor al mínimo configurado — alerta de varianza suprimida.",
    consistencyContextNote:
      "Solo se comparan docentes dentro del mismo programa, nivel, asignatura y tipo de evaluación.",
    hotspotsTitle: "Áreas de Dificultad Recurrente",
    interventionsTitle: "Gestión de Intervenciones Académicas",
    openInterventionBtn: "Abrir Intervención",
    internalNotesLabel: "Notas internas confidenciales (solo dirección)",
    internalNotesConfidential: "Confidencial — nunca visible para estudiantes ni padres",
    actionPlanLabel: "Plan de acción académico",
    followUpDateLabel: "Fecha de seguimiento",
    outcomeSummaryLabel: "Resumen de resultados / seguimiento",
    policyTitle: "Política Institucional de Calidad Académica",
    policyDefaultNotice:
      "Mostrando valores predeterminados recomendados (aún no guardados en Firestore).",
    policyLastUpdated: "Última actualización",
    policyReadOnlyNotice:
      "Solo Dirección Académica, Dirección General o Super Admin pueden modificar estos umbrales.",
  },
};

const EN_QUALITY_COPY: AcademicQualityCopy = {
  common: {
    loading: "Loading authoritative academic indicators...",
    retry: "Retry",
    save: "Save",
    saving: "Saving...",
    cancel: "Cancel",
    create: "Create",
    update: "Update",
    filter: "Filter",
    all: "All",
    noData: "No records available yet",
    insufficientData: "Insufficient data",
    sessionExpired: "Your session has expired. Please sign in again.",
    accessDenied: "You do not have permission to access this view.",
    loadError: "Could not load academic quality data.",
    sampleSize: "Sample",
    domains: {
      theoretical: "Theoretical",
      practical: "Practical",
      integrated: "Integrated",
    },
    outcomeStatus: {
      achieved: "Achieved",
      evaluated_below_target: "Below Target",
      unevaluated: "Not Yet Evaluated",
    },
    riskLevel: {
      low: "On Track",
      moderate: "Moderate Attention",
      high: "Priority Attention",
      insufficient_data: "Insufficient Data",
    },
    goalOrigin: {
      student_personal: "Personal Goal",
      teacher_assigned: "Teacher-Assigned",
      academic_leadership: "Academic Leadership",
    },
    goalStatus: {
      active: "Active",
      in_progress: "In Progress",
      achieved: "Achieved",
      archived: "Archived",
    },
    coverageStatus: {
      assessed_and_completed: "Assessed & Completed",
      taught_not_assessed: "Taught, Not Assessed",
      not_taught: "Not Taught",
      insufficient_data: "Insufficient Evidence",
    },
    interventionStatus: {
      open: "Open",
      in_progress: "In Progress",
      monitoring: "Monitoring",
      resolved: "Resolved",
      closed: "Closed",
    },
  },
  student: {
    eyebrow: "Student Academic Excellence",
    progressTitle: "My Progress & Musical Development",
    progressSubtitle:
      "Real tracking of theoretical and practical competencies, published rubrics, and learning goals.",
    goalsTitle: "My Learning Goals",
    goalsSubtitle:
      "Manage your personal study goals and review goals assigned and verified by your faculty.",
    manageGoalsCta: "Manage My Goals",
    backToProgress: "Back to My Progress",
    kpiPublishedAvg: "Published Average",
    kpiAchievedComp: "Competencies Achieved",
    kpiBelowTarget: "Below Target",
    kpiUnevaluated: "Not Yet Evaluated",
    unevaluatedNote:
      "Unevaluated competencies are never counted as failed or zero.",
    domainSectionTitle: "Competency Mastery by Domain",
    competencyMatrixTitle: "Level Competency Status",
    evolutionTitle: "Historical Competency Evolution",
    practicalProfileTitle: "Practical Musical Development (Published Rubrics)",
    practicalSubtitle:
      "Teacher-verified rubric criteria from your published practical evaluations.",
    practiceAdvisoryBadge: "Student-declared practice log (advisory only)",
    publishedFeedbackTitle: "Published Faculty Feedback",
    pendingActivitiesTitle: "Pending Academic Activities",
    recommendationsTitle: "Personalized Improvement Recommendations",
    goalsSectionTitle: "Learning Goals",
    newPersonalGoal: "New Personal Goal",
    goalTitleLabel: "Goal title",
    goalDescLabel: "Description / study plan",
    goalDomainLabel: "Musical domain",
    goalTargetDateLabel: "Target date (optional)",
    teacherVerifiedBadge: "Teacher Verified",
    personalGoalBadge: "Personal Goal",
    emptyGoalsTitle: "No learning goals recorded yet",
    emptyGoalsDesc:
      "Create a personal practice goal or view goals assigned by your instructor.",
    emptyDevelopmentTitle: "No published evaluations in your program yet",
    emptyDevelopmentDesc:
      "Your competencies, practical rubrics, and recommendations will appear once faculty publish evaluations.",
  },
  teacher: {
    eyebrow: "Faculty Academic Quality",
    title: "Academic Quality Workspace",
    subtitle:
      "Monitor assigned classes, transparent student attention signals, curriculum coverage, and learning goals.",
    filterClassLabel: "Filter by class group",
    kpiClasses: "Assigned Classes",
    kpiStudents: "Active Students",
    kpiAttention: "Requiring Attention",
    kpiPublishedEvals: "Published Evaluations",
    attentionSectionTitle: "Students Requiring Academic Attention",
    attentionAdvisoryNote:
      "Strictly advisory indicators with real evidence. Never triggers automatic disciplinary action.",
    noAttentionTitle: "No active academic attention alerts",
    noAttentionDesc:
      "All assigned students with sufficient records are currently on track.",
    rosterOverviewTitle: "Student Development Overview",
    studentDetailTitle: "Authorized Student Academic Detail",
    coverageTitle: "Curriculum Coverage for Assigned Classes",
    goalsTitle: "Assigned Students' Learning Goals",
    assignGoalBtn: "Assign Goal to Student",
    verifyGoalBtn: "Verify Achievement",
    guidanceLabel: "Student-visible guidance",
    verificationNotesLabel: "Achievement verification notes",
    selectStudentPrompt: "Select a student from your roster to inspect full details.",
  },
  director: {
    eyebrow: "Institutional Academic Quality Assurance",
    title: "Academic Director Quality Dashboard",
    subtitle:
      "Verified institutional indicators, teacher evaluation consistency, curriculum coverage, interventions, and policy.",
    tabs: {
      overview: "Institutional Overview",
      consistency: "Teacher Consistency",
      coverage: "Coverage & Hotspots",
      interventions: "Interventions",
      policy: "Quality Policy",
    },
    filterProgram: "Program",
    filterLevel: "Academic Level",
    kpiMastery: "Assessed Competencies",
    kpiAssessments: "Published Results",
    kpiRetention: "Comparable Retention",
    kpiProgression: "Progression Approval",
    kpiInterventions: "Open Interventions",
    kpiCoverage: "Assessed Units",
    programComparisonTitle: "Program & Level Comparison (6 Official Programs)",
    consistencyTitle: "Teacher Evaluation Consistency (Equivalent Contexts Only)",
    consistencyWarning: "Sample below configured minimum — variance alert suppressed.",
    consistencyContextNote:
      "Teachers are compared strictly within the same program, level, subject, and assessment type.",
    hotspotsTitle: "Recurring Difficulty Hotspots",
    interventionsTitle: "Academic Intervention Management",
    openInterventionBtn: "Open Intervention",
    internalNotesLabel: "Confidential internal notes (leadership only)",
    internalNotesConfidential: "Confidential — never visible to students or parents",
    actionPlanLabel: "Academic action plan",
    followUpDateLabel: "Follow-up date",
    outcomeSummaryLabel: "Outcome / follow-up summary",
    policyTitle: "Institutional Academic Quality Policy",
    policyDefaultNotice:
      "Displaying recommended defaults (not yet persisted to Firestore).",
    policyLastUpdated: "Last updated",
    policyReadOnlyNotice:
      "Only Academic Director, General Director, or Super Admin may modify these thresholds.",
  },
};

export function getAcademicQualityCopy(locale: Locale): AcademicQualityCopy {
  return locale === "en" ? EN_QUALITY_COPY : ES_QUALITY_COPY;
}
