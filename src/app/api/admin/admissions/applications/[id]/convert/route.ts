import { NextRequest, NextResponse } from "next/server";
import { AuthorizationError, requirePermission } from "@/lib/auth/server-auth";
import { convertAdmissionToEnrollmentSchema } from "@/lib/db/admissions-lifecycle-models";
import { convertAcceptedApplicationToEnrollment } from "@/lib/db/repositories/admissions-lifecycle.repository";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requirePermission("enrollments:write");
    const { id } = await context.params;
    const parsed = convertAdmissionToEnrollmentSchema.safeParse(
      await request.json()
    );
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid enrollment conversion payload" },
        { status: 400 }
      );
    }

    const outcome = await convertAcceptedApplicationToEnrollment({
      applicationId: id,
      programId: parsed.data.programId,
      academicLevelId: parsed.data.academicLevelId,
      academicPeriodId: parsed.data.academicPeriodId,
      modality: parsed.data.modality,
      tuitionPlanId: parsed.data.tuitionPlanId ?? null,
      responsiblePayerType: parsed.data.responsiblePayerType,
      responsiblePayerUid: parsed.data.responsiblePayerUid ?? null,
      initialEnrollmentStatus: parsed.data.initialEnrollmentStatus,
      actorUid: user.uid,
      actorRole: user.role,
    });

    return NextResponse.json(outcome, { status: 201 });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to convert application to enrollment",
      },
      { status: 400 }
    );
  }
}
