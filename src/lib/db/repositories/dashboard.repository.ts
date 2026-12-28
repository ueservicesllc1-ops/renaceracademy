import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { hasPermission } from "@/lib/auth/permissions";
import type { AuditLogDocument, UserDocument } from "@/lib/db/models";
import { listAuditLogs } from "./audit-logs.repository";

export interface AdminDashboardStats {
  totalStudents: number;
  activeStudents: number;
  pendingAdmissions: number;
  suspendedStudents: number;
  totalTeachers: number;
  activeTeachers: number;
  activePrograms: number;
  activeEnrollments: number;
  // Phase 06 Operational Metrics
  activeClassGroups: number;
  sessionsToday: number;
  upcomingSessions: number;
  recordedAttendance: number;
}

export interface AdminDashboardData {
  configured: boolean;
  stats: AdminDashboardStats;
  recentActivity: AuditLogDocument[];
  canViewAuditLogs: boolean;
  error?: string;
}

const ZERO_STATS: AdminDashboardStats = {
  totalStudents: 0,
  activeStudents: 0,
  pendingAdmissions: 0,
  suspendedStudents: 0,
  totalTeachers: 0,
  activeTeachers: 0,
  activePrograms: 0,
  activeEnrollments: 0,
  activeClassGroups: 0,
  sessionsToday: 0,
  upcomingSessions: 0,
  recordedAttendance: 0,
};

export async function getAdminDashboardOverview(
  user: UserDocument
): Promise<AdminDashboardData> {
  const canViewAuditLogs = hasPermission(user.role, "audit_logs:read");

  if (!isFirebaseAdminConfigured()) {
    return {
      configured: false,
      stats: ZERO_STATS,
      recentActivity: [],
      canViewAuditLogs,
    };
  }

  try {
    const db = getAdminDb();
    const todayIso = new Date().toISOString().slice(0, 10);

    const [
      totalStudentsSnap,
      activeStudentsSnap,
      suspendedStudentsSnap,
      pendingAdmissionsSnap,
      totalTeachersSnap,
      activeTeachersSnap,
      activeProgramsSnap,
      activeEnrollmentsSnap,
      activeClassesSnap,
      sessionsTodaySnap,
      upcomingSessionsSnap,
      recordedAttendanceSnap,
      recentActivity,
    ] = await Promise.all([
      db.collection(COLLECTIONS.students).count().get(),
      db
        .collection(COLLECTIONS.students)
        .where("accountStatus", "==", "active")
        .count()
        .get(),
      db
        .collection(COLLECTIONS.students)
        .where("accountStatus", "==", "suspended")
        .count()
        .get(),
      db
        .collection(COLLECTIONS.admissions)
        .where("status", "==", "pending_review")
        .count()
        .get(),
      db.collection(COLLECTIONS.teachers).count().get(),
      db
        .collection(COLLECTIONS.teachers)
        .where("employmentStatus", "==", "active")
        .count()
        .get(),
      db
        .collection(COLLECTIONS.programs)
        .where("status", "==", "active")
        .count()
        .get(),
      db
        .collection(COLLECTIONS.enrollments)
        .where("enrollmentStatus", "==", "active")
        .count()
        .get(),
      db
        .collection(COLLECTIONS.classGroups)
        .where("status", "==", "active")
        .count()
        .get(),
      db
        .collection(COLLECTIONS.classSessions)
        .where("scheduledDate", "==", todayIso)
        .count()
        .get(),
      db
        .collection(COLLECTIONS.classSessions)
        .where("status", "==", "scheduled")
        .count()
        .get(),
      db.collection(COLLECTIONS.attendance).count().get(),
      canViewAuditLogs ? listAuditLogs({ limit: 10 }) : Promise.resolve([]),
    ]);

    return {
      configured: true,
      stats: {
        totalStudents: totalStudentsSnap.data().count,
        activeStudents: activeStudentsSnap.data().count,
        pendingAdmissions: pendingAdmissionsSnap.data().count,
        suspendedStudents: suspendedStudentsSnap.data().count,
        totalTeachers: totalTeachersSnap.data().count,
        activeTeachers: activeTeachersSnap.data().count,
        activePrograms: activeProgramsSnap.data().count,
        activeEnrollments: activeEnrollmentsSnap.data().count,
        activeClassGroups: activeClassesSnap.data().count,
        sessionsToday: sessionsTodaySnap.data().count,
        upcomingSessions: upcomingSessionsSnap.data().count,
        recordedAttendance: recordedAttendanceSnap.data().count,
      },
      recentActivity,
      canViewAuditLogs,
    };
  } catch (error) {
    return {
      configured: true,
      stats: ZERO_STATS,
      recentActivity: [],
      canViewAuditLogs,
      error:
        error instanceof Error
          ? error.message
          : "Unable to query institutional metrics from Firestore.",
    };
  }
}
