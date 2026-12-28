import { NextRequest, NextResponse } from "next/server";
import { AuthorizationError, requireRoles } from "@/lib/auth/server-auth";
import { createCourseAccessRequestSchema } from "@/lib/db/lms-models";
import { createCourseAccessRequest } from "@/lib/db/repositories/courses.repository";

export async function POST(request: NextRequest) {
  try {
    const user = await requireRoles(["student"]);
    const parsed = createCourseAccessRequestSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid access request" },
        { status: 400 }
      );
    }

    const item = await createCourseAccessRequest({
      courseId: parsed.data.courseId,
      studentId: user.uid,
      reason: parsed.data.reason,
      actorRole: user.role,
    });

    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to request course access" },
      { status: 400 }
    );
  }
}
