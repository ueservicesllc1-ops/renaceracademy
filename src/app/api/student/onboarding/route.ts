import { NextRequest, NextResponse } from "next/server";
import { AuthorizationError, requireAuth } from "@/lib/auth/server-auth";
import { studentOnboardingSelfActionSchema } from "@/lib/db/admissions-lifecycle-models";
import {
  getStudentOnboarding,
  listStudentAdmissionDocuments,
  updateOnboardingTask,
} from "@/lib/db/repositories/admissions-lifecycle.repository";
import { getStudentByUserId } from "@/lib/db/repositories/students.repository";
import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";

/**
 * GET /api/student/onboarding
 * Returns ONLY the authenticated student's own onboarding progress, class/LMS/enrollment status,
 * student-safe financial requirement indicator (without exposing unauthorized payer details),
 * and safe document metadata (without raw B2 storage keys).
 */
export async function GET() {
  try {
    const user = await requireAuth();
    if (user.role !== "student") {
      throw new AuthorizationError("Student role required", 403);
    }

    const student = await getStudentByUserId(user.uid);
    if (!student) {
      return NextResponse.json({
        student: null,
        onboarding: null,
        documents: [],
        enrollmentStatus: null,
        classAssigned: false,
        lmsReady: false,
        financialRequirement: null,
      });
    }

    const db = getAdminDb();
    const [onboarding, enrollmentsSnap, classAssignmentsSnap, billingSnap] =
      await Promise.all([
        getStudentOnboarding(student.id),
        db
          .collection(COLLECTIONS.enrollments)
          .where("studentId", "==", student.id)
          .limit(10)
          .get(),
        db
          .collection(COLLECTIONS.classAssignments)
          .where("studentId", "==", student.id)
          .where("status", "==", "active")
          .limit(10)
          .get(),
        db.collection(COLLECTIONS.billingAccounts).doc(student.id).get(),
      ]);

    const rawDocs = await listStudentAdmissionDocuments(
      student.id,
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

    const billing = billingSnap.exists ? billingSnap.data() ?? {} : null;
    const isSelfPayer =
      billing && String(billing.responsiblePayerUid ?? "") === user.uid;
    const outstandingBalanceCents = billing
      ? Number(billing.outstandingBalanceCents ?? 0)
      : 0;

    // Never expose third-party payer identity/details to a student when payer !== student
    const financialRequirement = billing
      ? {
          hasOutstandingBalance: outstandingBalanceCents > 0,
          outstandingBalanceCents: isSelfPayer ? outstandingBalanceCents : null,
          currency: String(billing.currency ?? "USD"),
          payerManagedByGuardian: !isSelfPayer,
          status: String(billing.status ?? "active"),
        }
      : null;

    const classAssigned = !classAssignmentsSnap.empty;
    const lmsReady =
      enrollments.some((e) => e.enrollmentStatus === "active") || classAssigned;

    return NextResponse.json({
      student: {
        id: student.id,
        fullName: student.fullName,
        email: student.email,
        enrollmentStatus: student.enrollmentStatus,
        currentAcademicLevel: student.currentAcademicLevel,
        modality: student.modality,
      },
      onboarding,
      documents,
      enrollments,
      classAssigned,
      classCount: classAssignmentsSnap.size,
      lmsReady,
      financialRequirement,
    });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode }
      );
    }
    return NextResponse.json(
      { error: "Failed to load student onboarding" },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/student/onboarding
 * Allows a student to self-complete ONLY student-allowed onboarding tasks
 * (student_profile_completed, initial_orientation_completed / policy acknowledgment).
 */
export async function PATCH(request: NextRequest) {
  try {
    const user = await requireAuth();
    if (user.role !== "student") {
      throw new AuthorizationError("Student role required", 403);
    }

    const parsed = studentOnboardingSelfActionSchema.safeParse(
      await request.json()
    );
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            "This onboarding task cannot be self-completed by a student",
        },
        { status: 400 }
      );
    }

    if (
      parsed.data.taskKey === "initial_orientation_completed" &&
      !parsed.data.acknowledgedPolicy
    ) {
      return NextResponse.json(
        {
          error:
            "You must acknowledge the institutional academic and conduct policies before completing orientation",
        },
        { status: 400 }
      );
    }

    const student = await getStudentByUserId(user.uid);
    if (!student) {
      return NextResponse.json(
        { error: "Student profile not found" },
        { status: 404 }
      );
    }

    const noteText =
      parsed.data.taskKey === "initial_orientation_completed"
        ? `Student acknowledged institutional policies. ${parsed.data.notes}`.trim()
        : parsed.data.notes || "Completed by student in onboarding portal";

    const onboarding = await updateOnboardingTask({
      studentId: student.id,
      taskKey: parsed.data.taskKey,
      completed: true,
      notes: noteText,
      actorUid: user.uid,
      actorRole: user.role,
    });

    return NextResponse.json({ onboarding });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode }
      );
    }
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to update onboarding task",
      },
      { status: 400 }
    );
  }
}
