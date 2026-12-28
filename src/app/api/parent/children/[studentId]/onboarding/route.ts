import { NextRequest, NextResponse } from "next/server";
import { AuthorizationError, requireAuth } from "@/lib/auth/server-auth";
import {
  getStudentOnboarding,
  isVerifiedGuardianForStudent,
  listStudentAdmissionDocuments,
} from "@/lib/db/repositories/admissions-lifecycle.repository";
import { getStudentById } from "@/lib/db/repositories/students.repository";
import { GUARDIAN_ONBOARDING_TASKS } from "@/lib/admissions/lifecycle-engine";
import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";

/**
 * GET /api/parent/children/[studentId]/onboarding
 * Requires parent role AND an explicitly verified guardian relationship in guardianRelationships.
 * A matching email address alone NEVER grants access.
 */
export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ studentId: string }> }
) {
  try {
    const user = await requireAuth();
    if (user.role !== "parent") {
      throw new AuthorizationError("Parent/guardian role required", 403);
    }

    const { studentId } = await context.params;
    const verified = await isVerifiedGuardianForStudent(user.uid, studentId);
    if (!verified) {
      throw new AuthorizationError(
        "Access denied: an administratively verified guardian relationship is required for this student",
        403
      );
    }

    const db = getAdminDb();
    const [student, onboarding, enrollmentsSnap] = await Promise.all([
      getStudentById(studentId),
      getStudentOnboarding(studentId),
      db
        .collection(COLLECTIONS.enrollments)
        .where("studentId", "==", studentId)
        .limit(10)
        .get(),
    ]);

    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    const rawDocs = await listStudentAdmissionDocuments(
      studentId,
      onboarding?.applicationId ?? null
    );
    const documents = rawDocs.map(({ storageKey: _k, ...rest }) => {
      void _k;
      return rest;
    });

    const enrollments = enrollmentsSnap.docs.map((doc) => {
      const d = doc.data();
      return {
        id: doc.id,
        programId: String(d.programId ?? ""),
        academicLevelId: String(d.academicLevelId ?? ""),
        academicPeriodId: String(d.academicPeriodId ?? ""),
        modality: String(d.modality ?? "in_person"),
        enrollmentStatus: String(d.enrollmentStatus ?? "pending"),
        paymentStatus: String(d.paymentStatus ?? "unpaid"),
      };
    });

    const guardianTaskSet = new Set<string>(GUARDIAN_ONBOARDING_TASKS);
    const guardianTasks = (onboarding?.tasks ?? []).filter((t) =>
      guardianTaskSet.has(t.key)
    );

    return NextResponse.json({
      student: {
        id: student.id,
        fullName: student.fullName,
        enrollmentStatus: student.enrollmentStatus,
        currentAcademicLevel: student.currentAcademicLevel,
        modality: student.modality,
      },
      onboarding,
      guardianTasks,
      documents,
      enrollments,
    });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode }
      );
    }
    return NextResponse.json(
      { error: "Failed to load child onboarding status" },
      { status: 500 }
    );
  }
}
