import { NextRequest, NextResponse } from "next/server";
import { AuthorizationError, requirePermission } from "@/lib/auth/server-auth";
import {
  decideCourseAccessRequestSchema,
  grantCourseAccessSchema,
} from "@/lib/db/lms-models";
import {
  decideCourseAccessRequest,
  grantOrRevokeCourseAccess,
  listCourseAccessAssignments,
  listCourseAccessRequests,
} from "@/lib/db/repositories/courses.repository";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requirePermission("course_access:manage");
    const { id } = await context.params;
    const [assignments, requests] = await Promise.all([
      listCourseAccessAssignments({ courseId: id }),
      listCourseAccessRequests({ courseId: id }),
    ]);
    return NextResponse.json({ assignments, requests });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Failed to load course access records" }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requirePermission("course_access:manage");
    const { id } = await context.params;
    const parsed = grantCourseAccessSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid access assignment" },
        { status: 400 }
      );
    }

    const item = await grantOrRevokeCourseAccess({
      courseId: id,
      studentId: parsed.data.studentId,
      status: parsed.data.status,
      notes: parsed.data.notes,
      actorUid: user.uid,
      actorRole: user.role,
    });

    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to update access" },
      { status: 400 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await requirePermission("course_access:manage");
    const parsed = decideCourseAccessRequestSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid decision payload" },
        { status: 400 }
      );
    }

    const item = await decideCourseAccessRequest({
      requestId: parsed.data.requestId,
      decision: parsed.data.decision,
      reviewNotes: parsed.data.reviewNotes,
      actorUid: user.uid,
      actorRole: user.role,
    });

    return NextResponse.json({ item });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to decide request" },
      { status: 400 }
    );
  }
}
