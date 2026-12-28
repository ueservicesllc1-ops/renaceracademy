import { NextRequest, NextResponse } from "next/server";
import { AuthorizationError, requirePermission } from "@/lib/auth/server-auth";
import { createCourseSchema, type CourseStatus } from "@/lib/db/lms-models";
import {
  createCourse,
  listCourses,
} from "@/lib/db/repositories/courses.repository";

export async function GET(request: NextRequest) {
  try {
    const user = await requirePermission("courses:read");
    const sp = request.nextUrl.searchParams;
    const statusParam = sp.get("status") as CourseStatus | null;

    const items = await listCourses({
      programId: sp.get("programId") || undefined,
      academicLevelId: sp.get("academicLevelId") || undefined,
      instructorId:
        user.role === "teacher" ? user.uid : sp.get("instructorId") || undefined,
      status: statusParam || undefined,
      language: sp.get("language") || undefined,
    });

    return NextResponse.json({ items });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Failed to load courses" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requirePermission("courses:write");
    const parsed = createCourseSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid course payload" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const created = await createCourse({
      actorUid: user.uid,
      actorRole: user.role,
      input: {
        code: d.code,
        titleEs: d.titleEs,
        titleEn: d.titleEn,
        descriptionEs: d.descriptionEs,
        descriptionEn: d.descriptionEn,
        imageUrl: d.imageUrl ?? null,
        programId: d.programId,
        academicLevelId: d.academicLevelId,
        curriculumVersionId: d.curriculumVersionId ?? null,
        subjectIds: d.subjectIds,
        instructorId: d.instructorId ?? null,
        language: d.language,
        modality: d.modality,
        estimatedDurationHours: d.estimatedDurationHours,
        accessPolicy: d.accessPolicy,
        allowedClassGroupIds: d.allowedClassGroupIds,
        enrollmentRequirements: d.enrollmentRequirements,
      },
    });

    return NextResponse.json({ item: created }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to create course" },
      { status: 400 }
    );
  }
}
