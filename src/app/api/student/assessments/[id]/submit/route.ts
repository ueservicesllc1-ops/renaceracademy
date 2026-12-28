import { NextRequest, NextResponse } from "next/server";
import { AuthorizationError, requireRoles } from "@/lib/auth/server-auth";
import { createSubmissionSchema } from "@/lib/db/assessment-models";
import {
  getAssessmentById,
  submitAssessmentWork,
} from "@/lib/db/repositories/assessments.repository";
import { getMediaAssetById } from "@/lib/db/repositories/campus.repository";
import { listClassAssignments } from "@/lib/db/repositories/classes.repository";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRoles(["student"]);
    const { id } = await context.params;
    const parsed = createSubmissionSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid submission payload" },
        { status: 400 }
      );
    }

    const assessment = await getAssessmentById(id);
    if (!assessment) {
      return NextResponse.json({ error: "Assessment not found" }, { status: 404 });
    }

    if (assessment.classGroupId) {
      const active = await listClassAssignments({
        classGroupId: assessment.classGroupId,
        studentId: user.uid,
        activeOnly: true,
      });
      if (active.length === 0) {
        return NextResponse.json(
          { error: "You are not enrolled in the class for this assessment" },
          { status: 403 }
        );
      }
    }

    let verifiedMediaAssetId: string | null = null;
    let resolvedFileName = parsed.data.fileName ?? null;
    if (parsed.data.mediaAssetId) {
      const asset = await getMediaAssetById(parsed.data.mediaAssetId);
      if (
        !asset ||
        asset.uploadedByUid !== user.uid ||
        asset.scope !== "assignment_submission" ||
        asset.uploadStatus !== "uploaded"
      ) {
        return NextResponse.json(
          {
            error:
              "Attached recording or file must be a verified private upload belonging to you",
          },
          { status: 400 }
        );
      }
      verifiedMediaAssetId = asset.id;
      resolvedFileName = resolvedFileName ?? asset.fileName;
    }

    const submission = await submitAssessmentWork({
      assessmentId: id,
      studentId: user.uid,
      actorUid: user.uid,
      actorRole: user.role,
      submissionType: parsed.data.submissionType,
      writtenResponse: parsed.data.writtenResponse,
      externalUrl: parsed.data.externalUrl ?? null,
      storageKey: null,
      mediaAssetId: verifiedMediaAssetId,
      uploadVerified: Boolean(verifiedMediaAssetId),
      fileName: resolvedFileName,
    });

    return NextResponse.json({ submission }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to submit assessment" },
      { status: 400 }
    );
  }
}
