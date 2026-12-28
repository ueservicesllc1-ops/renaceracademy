import { NextRequest, NextResponse } from "next/server";
import { AuthorizationError, requireAuth } from "@/lib/auth/server-auth";
import { saveCourseUnitSchema } from "@/lib/db/campus-models";
import {
  listCourseUnits,
  saveCourseUnit,
} from "@/lib/db/repositories/campus.repository";
import { getCourseById } from "@/lib/db/repositories/courses.repository";
import { isAdminRole } from "@/lib/auth/roles";
import { handleApiError } from "@/lib/api/error-response";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id } = await context.params;
    const publishedOnly = user.role === "student" || user.role === "parent";
    const items = await listCourseUnits(id, publishedOnly);
    return NextResponse.json({ items });
  } catch (error) {
    return handleApiError(error, "Failed to load course units");
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id } = await context.params;
    const course = await getCourseById(id);
    if (!course) {
      return NextResponse.json({ error: "Course not found" }, { status: 404 });
    }

    const isAssignedInstructor =
      user.role === "teacher" && course.instructorId === user.uid;
    if (!isAdminRole(user.role) && !isAssignedInstructor) {
      throw new AuthorizationError(
        "Only academic leadership or the assigned course instructor may edit course units",
        403
      );
    }

    const parsed = saveCourseUnitSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid course unit" },
        { status: 400 }
      );
    }

    // Teachers create/edit drafts; publishing remains governed by leadership
    const status =
      user.role === "teacher" && parsed.data.status === "published"
        ? "draft"
        : parsed.data.status;

    const item = await saveCourseUnit({
      ...parsed.data,
      courseId: id,
      status,
      actorUid: user.uid,
      actorRole: user.role,
    });
    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to save course unit");
  }
}
