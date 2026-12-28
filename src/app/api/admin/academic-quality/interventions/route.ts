import { NextRequest, NextResponse } from "next/server";
import {
  AuthorizationError,
  checkUserPermission,
  requireAuth,
  requirePermission,
} from "@/lib/auth/server-auth";
import {
  createAcademicInterventionAuthorized,
  getAcademicInterventionById,
  listAcademicInterventions,
  resolveTeacherActiveScope,
  updateAcademicInterventionAuthorized,
} from "@/lib/db/academic-quality.repository";
import {
  INTERVENTION_STATUSES,
  type InterventionStatus,
} from "@/lib/db/academic-quality-models";
import {
  clampPaginationLimit,
  createInterventionApiSchema,
  projectInterventionForLeadership,
  projectInterventionForTeacher,
  teacherUpdateInterventionApiSchema,
  updateInterventionApiSchema,
} from "@/lib/quality/dto-projections";
import { handleApiError } from "@/lib/api/error-response";

/**
 * GET /api/admin/academic-quality/interventions
 * - Leadership (`quality:interventions:manage`): full list with leadership DTO.
 * - Teachers: strictly scoped to their actively assigned students; `internalNotes` stripped.
 * - Students & parents: strictly forbidden (403).
 */
export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth();
    const isLeadership = checkUserPermission(
      user,
      "quality:interventions:manage"
    );

    if (!isLeadership && user.role !== "teacher") {
      throw new AuthorizationError(
        "Students, parents, and unauthorized staff cannot access academic interventions",
        403
      );
    }

    const sp = request.nextUrl.searchParams;
    const rawStatus = sp.get("status");
    const status =
      rawStatus &&
      (INTERVENTION_STATUSES as readonly string[]).includes(rawStatus)
        ? (rawStatus as InterventionStatus)
        : undefined;
    const limit = clampPaginationLimit(sp.get("limit"), 25, 100);
    const requestedStudentId = sp.get("studentId") || undefined;

    if (isLeadership) {
      const items = await listAcademicInterventions({
        studentId: requestedStudentId,
        status,
        programId: sp.get("programId") || undefined,
        limit,
      });
      return NextResponse.json({
        items: items.map(projectInterventionForLeadership),
        limit,
      });
    }

    // Teacher path: verify active assignments server-side and strip internalNotes
    const scope = await resolveTeacherActiveScope(user.uid);
    if (requestedStudentId && !scope.activeStudentIds.has(requestedStudentId)) {
      throw new AuthorizationError(
        "Teachers may only view interventions for their currently assigned students",
        403
      );
    }

    const assignedIds = Array.from(scope.activeStudentIds);
    if (assignedIds.length === 0) {
      return NextResponse.json({ items: [], limit });
    }

    const items = await listAcademicInterventions({
      studentId: requestedStudentId,
      studentIds: requestedStudentId ? undefined : assignedIds,
      status,
      programId: sp.get("programId") || undefined,
      limit,
    });

    return NextResponse.json({
      items: items.map(projectInterventionForTeacher),
      limit,
    });
  } catch (error) {
    return handleApiError(error, "Failed to load academic interventions");
  }
}

/**
 * POST /api/admin/academic-quality/interventions
 * Strictly requires `quality:interventions:manage` (human academic leadership authorization).
 */
export async function POST(request: NextRequest) {
  try {
    const user = await requirePermission("quality:interventions:manage");
    const parsed = createInterventionApiSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid intervention payload" },
        { status: 400 }
      );
    }

    const created = await createAcademicInterventionAuthorized({
      ...parsed.data,
      actorUid: user.uid,
      actorRole: user.role,
    });

    return NextResponse.json(
      { item: projectInterventionForLeadership(created) },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error, "Failed to create academic intervention");
  }
}

/**
 * PATCH /api/admin/academic-quality/interventions
 * - Leadership (`quality:interventions:manage`): full update including resolution & internalNotes.
 * - Assigned teacher: permitted progress/follow-up updates ONLY on assigned students;
 *   cannot reassign, close/resolve, or read/modify confidential internalNotes.
 */
export async function PATCH(request: NextRequest) {
  try {
    const user = await requireAuth();
    const isLeadership = checkUserPermission(
      user,
      "quality:interventions:manage"
    );

    if (!isLeadership && user.role !== "teacher") {
      throw new AuthorizationError(
        "You do not have permission to update academic interventions",
        403
      );
    }

    const body = await request.json();

    if (isLeadership) {
      const parsed = updateInterventionApiSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message ?? "Invalid intervention update" },
          { status: 400 }
        );
      }

      const updated = await updateAcademicInterventionAuthorized({
        interventionId: parsed.data.interventionId,
        patch: {
          actionPlan: parsed.data.actionPlan,
          assignedToUid: parsed.data.assignedToUid,
          followUpDate: parsed.data.followUpDate,
          status: parsed.data.status,
          outcomeSummary: parsed.data.outcomeSummary,
          internalNotes: parsed.data.internalNotes,
        },
        actorUid: user.uid,
        actorRole: user.role,
      });

      return NextResponse.json({
        item: projectInterventionForLeadership(updated),
      });
    }

    // Teacher-scoped update path
    const parsed = teacherUpdateInterventionApiSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid teacher intervention update" },
        { status: 400 }
      );
    }

    const existing = await getAcademicInterventionById(
      parsed.data.interventionId
    );
    if (!existing) {
      return NextResponse.json(
        { error: "Academic intervention not found" },
        { status: 404 }
      );
    }

    const scope = await resolveTeacherActiveScope(user.uid);
    if (!scope.activeStudentIds.has(existing.studentId)) {
      throw new AuthorizationError(
        "Teachers may only update interventions for their currently assigned students",
        403
      );
    }

    const updated = await updateAcademicInterventionAuthorized({
      interventionId: existing.id,
      patch: {
        status: parsed.data.status,
        followUpDate: parsed.data.followUpDate,
        outcomeSummary: parsed.data.outcomeSummary,
      },
      actorUid: user.uid,
      actorRole: user.role,
    });

    return NextResponse.json({
      item: projectInterventionForTeacher(updated),
    });
  } catch (error) {
    return handleApiError(error, "Failed to update academic intervention");
  }
}
