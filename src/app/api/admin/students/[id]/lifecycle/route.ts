import { NextRequest, NextResponse } from "next/server";
import { AuthorizationError, requirePermission } from "@/lib/auth/server-auth";
import {
  studentLifecycleTransitionSchema,
  updateOnboardingTaskSchema,
} from "@/lib/db/admissions-lifecycle-models";
import {
  getStudentOnboarding,
  transitionStudentLifecycle,
  updateOnboardingTask,
} from "@/lib/db/repositories/admissions-lifecycle.repository";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requirePermission("students:read_all");
    const { id } = await context.params;
    const onboarding = await getStudentOnboarding(id);
    return NextResponse.json({ onboarding });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Failed to load onboarding" }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requirePermission("students:lifecycle:manage");
    const { id } = await context.params;
    const parsed = studentLifecycleTransitionSchema.safeParse(
      await request.json()
    );
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid lifecycle transition" },
        { status: 400 }
      );
    }

    const event = await transitionStudentLifecycle({
      studentId: id,
      toStatus: parsed.data.toStatus,
      effectiveDate: parsed.data.effectiveDate,
      reason: parsed.data.reason,
      actorUid: user.uid,
      actorRole: user.role,
    });
    return NextResponse.json({ event }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to update lifecycle" },
      { status: 400 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requirePermission("onboarding:manage");
    const { id } = await context.params;
    const parsed = updateOnboardingTaskSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid onboarding task update" },
        { status: 400 }
      );
    }

    const onboarding = await updateOnboardingTask({
      studentId: id,
      taskKey: parsed.data.taskKey,
      completed: parsed.data.completed,
      notes: parsed.data.notes,
      actorUid: user.uid,
      actorRole: user.role,
    });
    return NextResponse.json({ onboarding });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to update onboarding" },
      { status: 400 }
    );
  }
}
