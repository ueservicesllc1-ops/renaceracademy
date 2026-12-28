import { NextRequest, NextResponse } from "next/server";
import { AuthorizationError, requirePermission } from "@/lib/auth/server-auth";
import { getStudentByUserId } from "@/lib/db/repositories/students.repository";
import { listGuardianRelationships } from "@/lib/db/repositories/admissions-lifecycle.repository";
import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS } from "@/lib/firebase/collections";
import { nowTimestamp } from "@/lib/firebase/timestamps";
import { writeAuditLog } from "@/lib/db/repositories/audit-logs.repository";
import { studentSelfProfileUpdateSchema } from "@/lib/portals/portal-unification";
import { handleApiError } from "@/lib/api/error-response";

export async function GET() {
  try {
    const user = await requirePermission("students:read_self");
    if (user.role !== "student") {
      throw new AuthorizationError("Student role required", 403);
    }

    const student = await getStudentByUserId(user.uid);
    if (!student) {
      return NextResponse.json({ profile: null, guardians: [] });
    }

    const guardians = (await listGuardianRelationships(student.id))
      .filter((g) => g.verificationStatus === "verified")
      .map((g) => ({
        fullName: g.fullName,
        relationshipType: g.relationshipType,
        isPrimaryGuardian: g.isPrimaryGuardian,
      }));

    return NextResponse.json({
      profile: {
        id: student.id,
        studentCode: student.studentCode,
        fullName: student.fullName,
        email: student.email,
        phone: student.phone ?? "",
        address: student.address ?? "",
        preferredLanguage: student.preferredLanguage,
        modality: student.modality,
        currentAcademicLevel: student.currentAcademicLevel,
        enrollmentStatus: student.enrollmentStatus,
        academicProgramIds: student.academicProgramIds,
      },
      guardians,
    });
  } catch (error) {
    return handleApiError(error, "Failed to load student profile");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await requirePermission("students:read_self");
    if (user.role !== "student") {
      throw new AuthorizationError("Student role required", 403);
    }

    const parsed = studentSelfProfileUpdateSchema.safeParse(
      await request.json()
    );
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            "Only phone, address, and preferredLanguage may be updated",
        },
        { status: 400 }
      );
    }

    const student = await getStudentByUserId(user.uid);
    if (!student) {
      return NextResponse.json(
        { error: "Student profile not found" },
        { status: 404 }
      );
    }

    const patch: Record<string, unknown> = { updatedAt: nowTimestamp() };
    if (parsed.data.phone !== undefined) patch.phone = parsed.data.phone;
    if (parsed.data.address !== undefined) patch.address = parsed.data.address;
    if (parsed.data.preferredLanguage !== undefined) {
      patch.preferredLanguage = parsed.data.preferredLanguage;
    }

    const db = getAdminDb();
    await Promise.all([
      db.collection(COLLECTIONS.students).doc(student.id).update(patch),
      parsed.data.preferredLanguage !== undefined || parsed.data.phone !== undefined
        ? db
            .collection(COLLECTIONS.users)
            .doc(user.uid)
            .set(
              {
                ...(parsed.data.preferredLanguage !== undefined
                  ? { preferredLanguage: parsed.data.preferredLanguage }
                  : {}),
                ...(parsed.data.phone !== undefined
                  ? { phone: parsed.data.phone }
                  : {}),
                updatedAt: nowTimestamp(),
              },
              { merge: true }
            )
        : Promise.resolve(),
    ]);

    await writeAuditLog({
      action: "student.profile_self_updated",
      actorUid: user.uid,
      actorRole: user.role,
      targetCollection: COLLECTIONS.students,
      targetId: student.id,
      summary: "Student updated allowed self-service profile fields",
      metadata: { updatedFields: Object.keys(parsed.data) },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to update student profile");
  }
}
