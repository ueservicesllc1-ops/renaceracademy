import { NextResponse } from "next/server";
import { requireRoles } from "@/lib/auth/server-auth";
import { getTeacherByUserId } from "@/lib/db/repositories/teachers.repository";
import { listCurricula } from "@/lib/db/repositories/curriculum.repository";
import { listSubjects } from "@/lib/db/repositories/subjects.repository";
import { listLessons } from "@/lib/db/repositories/lessons.repository";
import { listAcademicResources } from "@/lib/db/repositories/resources.repository";
import { canUserAccessResource } from "@/lib/storage/b2-storage";
import { handleApiError } from "@/lib/api/error-response";

/**
 * Read-only academic content view for authenticated teachers.
 * Scoped strictly to published curricula, published lessons, and resources
 * authorized for the teacher's assigned programs.
 */
export async function GET() {
  try {
    const user = await requireRoles(["teacher", "super_admin"]);
    const teacher = await getTeacherByUserId(user.uid);
    const assignedProgramIds = teacher?.assignedProgramIds ?? [];

    const [allPublishedCurricula, allSubjects, allPublishedLessons, allResources] =
      await Promise.all([
        listCurricula({ status: "published" }),
        listSubjects({ status: "active" }),
        listLessons({ status: "published", limit: 50 }),
        listAcademicResources(),
      ]);

    const filterByProgram = <T extends { programId: string }>(arr: T[]) =>
      user.role === "super_admin"
        ? arr
        : arr.filter((item) => assignedProgramIds.includes(item.programId));

    const curricula = filterByProgram(allPublishedCurricula);
    const subjects = filterByProgram(allSubjects);
    const lessons = filterByProgram(allPublishedLessons.items);
    const resources = allResources.filter((r) =>
      canUserAccessResource({ user, resource: r, assignedProgramIds })
    );

    return NextResponse.json({
      assignedProgramIds,
      curricula,
      subjects,
      lessons,
      resources,
    });
  } catch (error) {
    return handleApiError(error, "Failed to load teacher academic content");
  }
}
