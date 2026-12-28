/**
 * Centralized Firestore Collection Names
 * --------------------------------------
 * Foundational Phase 03 collections + reserved names for future modules.
 */

export const COLLECTIONS = {
  // Phase 03 Foundational Collections
  users: "users",
  students: "students",
  teachers: "teachers",
  parents: "parents",
  departments: "departments",
  programs: "programs",
  academicLevels: "academicLevels",
  admissions: "admissions",
  enrollments: "enrollments",
  auditLogs: "auditLogs",
  institutionConfig: "institutionConfig",

  // Phase 05 Academic & Curriculum Collections
  academicPeriods: "academicPeriods",
  subjects: "subjects",
  curriculum: "curriculum",
  curriculumVersions: "curriculumVersions",
  units: "units",
  topics: "topics",
  lessons: "lessons",
  competencies: "competencies",
  academicResources: "academicResources",

  // Phase 06 Class Management, Scheduling & Attendance Collections
  classGroups: "classGroups",
  classAssignments: "classAssignments",
  classrooms: "classrooms",
  schedules: "schedules",
  classSessions: "classSessions",
  attendance: "attendance",
  notifications: "notifications",

  // Phase 07 Assessments, Grading, Competencies & Student Progress Collections
  assessments: "assessments",
  assessmentRubrics: "assessmentRubrics",
  assessmentSubmissions: "assessmentSubmissions",
  assessmentResults: "assessmentResults",
  gradebookRecords: "gradebookRecords",
  studentCompetencyProgress: "studentCompetencyProgress",
  academicProgressSnapshots: "academicProgressSnapshots",
  academicProgressionRequests: "academicProgressionRequests",

  // Phase 08 Virtual Learning Platform (LMS) Collections
  courses: "courses",
  courseModules: "courseModules",
  courseLessons: "courseLessons",
  courseAccessAssignments: "courseAccessAssignments",
  courseAccessRequests: "courseAccessRequests",
  studentCourseProgress: "studentCourseProgress",
  studentLessonProgress: "studentLessonProgress",
  courseActivityEvents: "courseActivityEvents",

  // Phase 09 Financial Management, Billing & Payment Processing Collections
  tuitionPlans: "tuitionPlans",
  billingAccounts: "billingAccounts",
  invoices: "invoices",
  invoiceItems: "invoiceItems",
  payments: "payments",
  paymentSubmissions: "paymentSubmissions",
  paymentEvents: "paymentEvents",
  refunds: "refunds",
  financialAdjustments: "financialAdjustments",
  discounts: "discounts",
  scholarships: "scholarships",
  studentDiscountAssignments: "studentDiscountAssignments",
  billingSchedules: "billingSchedules",
  billingRuns: "billingRuns",
  financialSettings: "financialSettings",

  // Phase 10 Notifications, Announcements & Institutional Messaging Collections
  announcements: "announcements",
  conversations: "conversations",
  conversationParticipants: "conversationParticipants",
  messages: "messages",
  notificationPreferences: "notificationPreferences",
  notificationTemplates: "notificationTemplates",
  notificationDeliveryEvents: "notificationDeliveryEvents",
  notificationJobs: "notificationJobs",

  // Phase 11 Admissions, Enrollment & Student Lifecycle Collections
  admissionDocuments: "admissionDocuments",
  admissionReviews: "admissionReviews",
  admissionInterviews: "admissionInterviews",
  admissionAuditions: "admissionAuditions",
  admissionStatusHistory: "admissionStatusHistory",
  enrollmentHistory: "enrollmentHistory",
  studentLifecycleEvents: "studentLifecycleEvents",
  guardianRelationships: "guardianRelationships",
  studentOnboarding: "studentOnboarding",
  admissionsSettings: "admissionsSettings",

  // Phase 12 Academic Operations & Class Management Collections
  academicPolicies: "academicPolicies",
  academicCalendarEvents: "academicCalendarEvents",
  teacherAvailability: "teacherAvailability",
  substituteAssignments: "substituteAssignments",
  classWaitlists: "classWaitlists",
  makeupRequests: "makeupRequests",
  practiceLogs: "practiceLogs",

  // Phase 13 Renacer Music Campus (LMS) Extensions (mediaAssets activated below)
  courseUnits: "courseUnits",
  courseQuizzes: "courseQuizzes",
  quizAttempts: "quizAttempts",

  // Phase 16 Academic Quality Assurance & Student Learning Excellence
  studentLearningGoals: "studentLearningGoals",
  academicInterventions: "academicInterventions",

  // Reserved Future Module Collections (Schema documented in docs/FIRESTORE_SCHEMA.md)
  assignments: "assignments",
  submissions: "submissions",
  grades: "grades",
  mediaAssets: "mediaAssets",
  subscriptions: "subscriptions",
  certificates: "certificates",
} as const;

export type CollectionName = (typeof COLLECTIONS)[keyof typeof COLLECTIONS];
