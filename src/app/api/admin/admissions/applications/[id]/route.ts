import { NextRequest, NextResponse } from "next/server";
import {
  AuthorizationError,
  checkUserPermission,
  requirePermission,
} from "@/lib/auth/server-auth";
import {
  scheduleInterviewSchema,
  updateApplicationStatusSchema,
} from "@/lib/db/admissions-lifecycle-models";
import {
  getApplicationById,
  listAdmissionDocuments,
  listApplicationInterviews,
  listApplicationStatusHistory,
  scheduleApplicationInterview,
  transitionApplicationStatus,
} from "@/lib/db/repositories/admissions-lifecycle.repository";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requirePermission("admissions:read");
    const { id } = await context.params;
    const application = await getApplicationById(id);
    if (!application) {
      return NextResponse.json({ error: "Application not found" }, { status: 404 });
    }

    const [documents, interviews, history] = await Promise.all([
      listAdmissionDocuments(id),
      listApplicationInterviews(id),
      listApplicationStatusHistory(id),
    ]);

    return NextResponse.json({ application, documents, interviews, history });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Failed to load application" }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requirePermission("admissions:manage");
    const { id } = await context.params;
    const parsed = updateApplicationStatusSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid status update" },
        { status: 400 }
      );
    }

    const isDecision =
      parsed.data.toStatus === "accepted" ||
      parsed.data.toStatus === "rejected" ||
      parsed.data.toStatus === "waitlisted";
    if (isDecision && !checkUserPermission(user, "admissions:decide")) {
      return NextResponse.json(
        { error: "Missing required permission: admissions:decide" },
        { status: 403 }
      );
    }

    const updated = await transitionApplicationStatus({
      applicationId: id,
      toStatus: parsed.data.toStatus,
      reason: parsed.data.reason,
      assignedReviewerUid: parsed.data.assignedReviewerUid,
      internalNotes: parsed.data.internalNotes,
      decisionSummary: parsed.data.decisionSummary,
      actorUid: user.uid,
      actorRole: user.role,
    });

    return NextResponse.json({ item: updated });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to update application" },
      { status: 400 }
    );
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requirePermission("admissions:interviews:manage");
    const { id } = await context.params;
    const parsed = scheduleInterviewSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid interview payload" },
        { status: 400 }
      );
    }

    const interview = await scheduleApplicationInterview({
      applicationId: id,
      appointmentType: parsed.data.appointmentType,
      scheduledAtUtc: parsed.data.scheduledAtUtc,
      timeZone: parsed.data.timeZone,
      modality: parsed.data.modality,
      locationOrMeetingUrl: parsed.data.locationOrMeetingUrl,
      assignedEvaluatorUid: parsed.data.assignedEvaluatorUid,
      evaluationNotes: parsed.data.evaluationNotes,
      actorUid: user.uid,
      actorRole: user.role,
    });

    return NextResponse.json({ item: interview }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to schedule appointment" },
      { status: 400 }
    );
  }
}
