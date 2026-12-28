import { NextRequest, NextResponse } from "next/server";
import { AuthorizationError, requirePermission } from "@/lib/auth/server-auth";
import { verifyGuardianSchema } from "@/lib/db/admissions-lifecycle-models";
import {
  listGuardianRelationships,
  verifyGuardianRelationship,
} from "@/lib/db/repositories/admissions-lifecycle.repository";

export async function GET(request: NextRequest) {
  try {
    await requirePermission("guardians:manage");
    const studentId = request.nextUrl.searchParams.get("studentId") || undefined;
    const items = await listGuardianRelationships(studentId);
    return NextResponse.json({ items });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Failed to load guardians" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requirePermission("guardians:manage");
    const parsed = verifyGuardianSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid guardian payload" },
        { status: 400 }
      );
    }

    const item = await verifyGuardianRelationship({
      ...parsed.data,
      guardianUserId: parsed.data.guardianUserId ?? null,
      actorUid: user.uid,
      actorRole: user.role,
    });
    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to verify guardian" },
      { status: 400 }
    );
  }
}
