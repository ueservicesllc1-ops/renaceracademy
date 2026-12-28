import { NextRequest, NextResponse } from "next/server";
import { AuthorizationError, requirePermission } from "@/lib/auth/server-auth";
import {
  listClassAssignments,
  listClassGroups,
} from "@/lib/db/repositories/classes.repository";
import {
  listAssessmentResults,
  listAssessments,
  listGradebookRecords,
} from "@/lib/db/repositories/assessments.repository";

export async function GET(request: NextRequest) {
  try {
    const user = await requirePermission("grades:read");
    const classGroupId = request.nextUrl.searchParams.get("classGroupId") || undefined;

    const teacherFilter = user.role === "teacher" ? user.uid : undefined;
    const classes = await listClassGroups({ teacherId: teacherFilter });
    const allowedClassIds = new Set(classes.map((c) => c.id));

    if (classGroupId && user.role === "teacher" && !allowedClassIds.has(classGroupId)) {
      return NextResponse.json(
        { error: "You do not have access to this class gradebook" },
        { status: 403 }
      );
    }

    const activeClassId = classGroupId ?? classes[0]?.id;
    if (!activeClassId) {
      return NextResponse.json({
        classes: [],
        activeClassId: null,
        roster: [],
        assessments: [],
        results: [],
        gradebookRecords: [],
      });
    }

    const [roster, assessments, results, gradebookRecords] = await Promise.all([
      listClassAssignments({ classGroupId: activeClassId, activeOnly: true }),
      listAssessments({ classGroupId: activeClassId }),
      listAssessmentResults({ classGroupId: activeClassId }),
      listGradebookRecords({ classGroupId: activeClassId }),
    ]);

    return NextResponse.json({
      classes,
      activeClassId,
      roster,
      assessments,
      results,
      gradebookRecords,
    });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Failed to load gradebook" }, { status: 500 });
  }
}
