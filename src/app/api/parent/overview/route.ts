import { NextResponse } from "next/server";
import { AuthorizationError, requireAuth } from "@/lib/auth/server-auth";
import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { getStudentById } from "@/lib/db/repositories/students.repository";
import { listClassAssignments } from "@/lib/db/repositories/classes.repository";
import { listClassSessions } from "@/lib/db/repositories/sessions.repository";
import { listAttendance } from "@/lib/db/repositories/attendance.repository";
import { listAssessmentResults } from "@/lib/db/repositories/assessments.repository";
import { listCertificates } from "@/lib/db/repositories/certificates.repository";
import { getStudentOnboarding } from "@/lib/db/repositories/admissions-lifecycle.repository";
import { listCalendarEvents } from "@/lib/db/repositories/academic-operations.repository";
import { getInstitutionalSettings } from "@/lib/db/repositories/settings.repository";
import {
  sanitizeSessionForFamilyOrStudent,
  type ParentOverviewChildCard,
  type ParentOverviewResponse,
} from "@/lib/portals/portal-unification";
import { handleApiError } from "@/lib/api/error-response";

/**
 * GET /api/parent/overview
 * Authoritative multi-child family overview.
 * - Requires parent role and explicit guardianRelationships (verificationStatus === "verified").
 * - Never merges different children's grades, attendance, or financial balances.
 * - Financial summary is returned ONLY for children where this parent is an authorized responsible payer.
 */
export async function GET() {
  try {
    const user = await requireAuth();
    if (user.role !== "parent") {
      throw new AuthorizationError("Parent/guardian role required", 403);
    }

    const db = getAdminDb();
    const [settings, relSnap, calendarEvents] = await Promise.all([
      getInstitutionalSettings(),
      db
        .collection(COLLECTIONS.guardianRelationships)
        .where("guardianUserId", "==", user.uid)
        .where("verificationStatus", "==", "verified")
        .limit(10)
        .get(),
      listCalendarEvents({ activeOnly: true }),
    ]);

    const timeZone = settings.timeZone || "America/New_York";
    const todayIso = new Date().toISOString().slice(0, 10);

    const verifiedLinks = relSnap.docs.map((doc) => {
      const d = doc.data();
      return {
        studentId: String(d.studentId ?? ""),
        relationshipType: String(d.relationshipType ?? "Guardian"),
        isResponsiblePayer: Boolean(d.isResponsiblePayer),
      };
    });

    const children: ParentOverviewChildCard[] = [];
    const familyScheduleFeed: ParentOverviewResponse["familyScheduleFeed"] = [];

    for (const link of verifiedLinks) {
      if (!link.studentId) continue;
      const student = await getStudentById(link.studentId);
      if (!student) continue;

      const [
        assignments,
        attendance,
        publishedResults,
        certificates,
        onboarding,
        billingSnap,
        overdueInvSnap,
      ] = await Promise.all([
        listClassAssignments({ studentId: student.id, activeOnly: true }),
        listAttendance({ studentId: student.id }),
        listAssessmentResults({ studentId: student.id, status: "published" }),
        listCertificates({ studentId: student.id, status: "valid" }),
        getStudentOnboarding(student.id),
        db.collection(COLLECTIONS.billingAccounts).doc(student.id).get(),
        db
          .collection(COLLECTIONS.invoices)
          .where("studentId", "==", student.id)
          .where("status", "==", "overdue")
          .limit(20)
          .get(),
      ]);

      // Fetch upcoming sessions for this child's active classes
      const classIds = assignments.map((a) => a.classGroupId);
      const sessionLists = await Promise.all(
        classIds.map((cid) =>
          listClassSessions({ classGroupId: cid, dateFrom: todayIso, limit: 10 })
        )
      );
      const childUpcomingSessions = sessionLists
        .flatMap((r) => r.items)
        .map((s) => sanitizeSessionForFamilyOrStudent(s, timeZone));

      for (const sess of childUpcomingSessions) {
        familyScheduleFeed.push({
          ...sess,
          studentId: student.id,
          studentName: student.fullName,
        });
      }

      let presentCount = 0;
      let lateCount = 0;
      let excusedCount = 0;
      let absentCount = 0;
      for (const a of attendance) {
        if (a.status === "present") presentCount += 1;
        else if (a.status === "late") lateCount += 1;
        else if (a.status === "excused") excusedCount += 1;
        else if (a.status === "absent") absentCount += 1;
      }
      const totalRecorded = attendance.length;
      const attendanceRatePercentage =
        totalRecorded > 0
          ? Math.round(((presentCount + lateCount) / totalRecorded) * 100)
          : null;

      // Financial authorization check: ONLY expose balance if responsible payer or explicitly authorized on billingAccount
      const billingData = billingSnap.exists ? billingSnap.data() ?? {} : null;
      const authorizedParentUids = Array.isArray(billingData?.authorizedParentUids)
        ? billingData.authorizedParentUids.map(String)
        : [];
      const canViewFinances =
        link.isResponsiblePayer ||
        billingData?.responsiblePayerUid === user.uid ||
        authorizedParentUids.includes(user.uid);

      const financialSummary =
        canViewFinances && billingData
          ? {
              outstandingBalanceCents: Number(
                billingData.outstandingBalanceCents ?? 0
              ),
              overdueInvoicesCount: overdueInvSnap.size,
              currency: String(billingData.currency ?? "USD"),
            }
          : null;

      children.push({
        studentId: student.id,
        studentCode: student.studentCode,
        fullName: student.fullName,
        programIds: student.academicProgramIds,
        currentAcademicLevel: student.currentAcademicLevel,
        modality: student.modality,
        enrollmentStatus: student.enrollmentStatus,
        relationshipType: link.relationshipType,
        isResponsiblePayer: canViewFinances,
        attendanceSummary: {
          totalRecorded,
          presentCount,
          lateCount,
          excusedCount,
          absentCount,
          attendanceRatePercentage,
        },
        onboarding: onboarding
          ? {
              completionPercentage: onboarding.completionPercentage,
              isComplete: onboarding.isComplete,
            }
          : null,
        publishedGradesCount: publishedResults.length,
        validCertificatesCount: certificates.length,
        upcomingSessionsCount: childUpcomingSessions.length,
        financialSummary,
      });
    }

    familyScheduleFeed.sort(
      (a, b) =>
        a.scheduledDate.localeCompare(b.scheduledDate) ||
        a.startTime.localeCompare(b.startTime)
    );

    const upcomingBlackouts = calendarEvents
      .filter((e) => e.blocksRegularClasses && e.endDate >= todayIso)
      .slice(0, 10)
      .map((e) => ({
        id: e.id,
        title: e.title,
        eventType: e.eventType,
        startDate: e.startDate,
        endDate: e.endDate,
      }));

    const payload: ParentOverviewResponse = {
      timeZone,
      children,
      familyScheduleFeed: familyScheduleFeed.slice(0, 40),
      upcomingBlackouts,
    };

    return NextResponse.json(payload);
  } catch (error) {
    return handleApiError(error, "Failed to load family overview");
  }
}
