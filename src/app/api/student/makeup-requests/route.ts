import { NextRequest, NextResponse } from "next/server";
import { AuthorizationError, requireAuth } from "@/lib/auth/server-auth";
import { createMakeupRequestSchema } from "@/lib/db/academic-operations-models";
import {
  createStudentMakeupRequest,
  listMakeupRequests,
} from "@/lib/db/repositories/academic-operations.repository";
import { getStudentByUserId } from "@/lib/db/repositories/students.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function GET() {
  try {
    const user = await requireAuth();
    if (user.role !== "student") {
      throw new AuthorizationError("Student role required", 403);
    }
    const student = await getStudentByUserId(user.uid);
    if (!student) return NextResponse.json({ items: [] });

    const items = await listMakeupRequests({ studentId: student.id });
    return NextResponse.json({ items });
  } catch (error) {
    return handleApiError(error, "Failed to load your makeup requests");
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth();
    if (user.role !== "student") {
      throw new AuthorizationError("Student role required", 403);
    }
    const student = await getStudentByUserId(user.uid);
    if (!student) {
      return NextResponse.json({ error: "Student profile not found" }, { status: 404 });
    }

    const parsed = createMakeupRequestSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid makeup request" },
        { status: 400 }
      );
    }

    const item = await createStudentMakeupRequest({
      studentId: student.id,
      originalSessionId: parsed.data.originalSessionId,
      reason: parsed.data.reason,
      preferredDatesNotes: parsed.data.preferredDatesNotes,
      requestedByUid: user.uid,
      actorRole: user.role,
    });
    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to submit makeup request");
  }
}
