import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import {
  addToWaitlistSchema,
  waitlistActionSchema,
} from "@/lib/db/academic-operations-models";
import {
  addStudentToClassWaitlist,
  listClassWaitlist,
  promoteOrCancelWaitlistEntry,
} from "@/lib/db/repositories/academic-operations.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requirePermission("waitlists:manage");
    const { id } = await context.params;
    const items = await listClassWaitlist(id);
    return NextResponse.json({ items });
  } catch (error) {
    return handleApiError(error, "Failed to load class waitlist");
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requirePermission("waitlists:manage");
    const { id } = await context.params;
    const parsed = addToWaitlistSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid waitlist request" },
        { status: 400 }
      );
    }

    const item = await addStudentToClassWaitlist({
      classGroupId: id,
      ...parsed.data,
      actorUid: user.uid,
      actorRole: user.role,
    });
    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to add student to waitlist");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await requirePermission("waitlists:manage");
    const parsed = waitlistActionSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid waitlist action" },
        { status: 400 }
      );
    }

    const item = await promoteOrCancelWaitlistEntry({
      ...parsed.data,
      actorUid: user.uid,
      actorRole: user.role,
    });
    return NextResponse.json({ item });
  } catch (error) {
    return handleApiError(error, "Failed to update waitlist entry");
  }
}
