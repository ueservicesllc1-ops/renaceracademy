import { NextRequest, NextResponse } from "next/server";
import { AuthorizationError, requirePermission } from "@/lib/auth/server-auth";
import { updateOnboardingTaskSchema } from "@/lib/db/admissions-lifecycle-models";
import {
  getStudentOnboarding,
  listStudentAdmissionDocuments,
  updateOnboardingTask,
} from "@/lib/db/repositories/admissions-lifecycle.repository";
import { getStudentById } from "@/lib/db/repositories/students.repository";
import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { toIsoString } from "@/lib/firebase/timestamps";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ studentId: string }> }
) {
  try {
    await requirePermission("onboarding:manage");
    const { studentId } = await context.params;

    const [student, onboarding] = await Promise.all([
      getStudentById(studentId),
      getStudentOnboarding(studentId),
    ]);

    if (!student && !onboarding) {
      return NextResponse.json(
        { error: "Student onboarding record not found" },
        { status: 404 }
      );
    }

    const rawDocs = await listStudentAdmissionDocuments(
      studentId,
      onboarding?.applicationId ?? null
    );
    const documents = rawDocs.map(({ storageKey: _k, ...rest }) => {
      void _k;
      return rest;
    });

    const db = getAdminDb();
    const auditSnap = await db
      .collection(COLLECTIONS.auditLogs)
      .where("targetId", "==", studentId)
      .limit(30)
      .get();

    const auditHistory = auditSnap.docs
      .map((doc) => {
        const d = doc.data();
        return {
          id: doc.id,
          action: String(d.action ?? ""),
          actorUid: String(d.actorUid ?? ""),
          actorRole: String(d.actorRole ?? ""),
          summary: String(d.summary ?? ""),
          createdAt: toIsoString(d.createdAt) ?? "",
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    return NextResponse.json({
      student,
      onboarding,
      documents,
      auditHistory,
    });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode }
      );
    }
    return NextResponse.json(
      { error: "Failed to load student onboarding detail" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ studentId: string }> }
) {
  try {
    const user = await requirePermission("onboarding:manage");
    const { studentId } = await context.params;
    const parsed = updateOnboardingTaskSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            "Explicit administrative reason is required to modify onboarding tasks",
        },
        { status: 400 }
      );
    }

    const onboarding = await updateOnboardingTask({
      studentId,
      taskKey: parsed.data.taskKey,
      completed: parsed.data.completed,
      notes: parsed.data.notes,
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
