import { NextRequest, NextResponse } from "next/server";
import { AuthorizationError, requirePermission } from "@/lib/auth/server-auth";
import { createConversationSchema } from "@/lib/db/communications-models";
import {
  createConversationWithInitialMessage,
  listUserConversations,
} from "@/lib/db/repositories/communications.repository";
import { getUserByUid } from "@/lib/db/repositories/users.repository";
import { getStudentById } from "@/lib/db/repositories/students.repository";
import { getTeacherByUserId } from "@/lib/db/repositories/teachers.repository";
import { getParentByUserId } from "@/lib/db/repositories/parents.repository";
import { canInitiateConversation } from "@/lib/communications/comms-engine";

export async function GET() {
  try {
    const user = await requirePermission("conversations:read");
    const items = await listUserConversations(user.uid);
    return NextResponse.json({ items });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Failed to load conversations" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requirePermission("messages:send");
    const parsed = createConversationSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid conversation payload" },
        { status: 400 }
      );
    }

    const recipientDocs = await Promise.all(
      parsed.data.recipientUids.map((uid) => getUserByUid(uid))
    );
    const recipients = recipientDocs
      .filter((r): r is NonNullable<typeof r> => Boolean(r))
      .map((r) => ({ uid: r.uid, role: r.role }));

    let assignedTeacherUids: string[] = [];
    let assignedStudentUids: string[] = [];
    const linkedParentUids: string[] = [];

    if (user.role === "student") {
      const student = await getStudentById(user.uid).catch(() => null);
      assignedTeacherUids = student?.assignedTeacherIds ?? [];
    } else if (user.role === "teacher") {
      const teacher = await getTeacherByUserId(user.uid).catch(() => null);
      assignedStudentUids = teacher?.assignedStudentIds ?? [];
    } else if (user.role === "parent") {
      const parent = await getParentByUserId(user.uid).catch(() => null);
      const children = await Promise.all(
        (parent?.linkedStudentIds ?? []).map((sid) =>
          getStudentById(sid).catch(() => null)
        )
      );
      assignedTeacherUids = children.flatMap((c) => c?.assignedTeacherIds ?? []);
    }

    const policy = canInitiateConversation({
      senderRole: user.role,
      recipients,
      assignedTeacherUids,
      assignedStudentUids,
      linkedParentUids,
    });

    if (!policy.allowed) {
      return NextResponse.json({ error: policy.reason }, { status: 403 });
    }

    const conversation = await createConversationWithInitialMessage({
      senderUid: user.uid,
      senderRole: user.role,
      recipientUids: recipients.map((r) => r.uid),
      subject: parsed.data.subject,
      relatedStudentId: parsed.data.relatedStudentId ?? null,
      relatedClassGroupId: parsed.data.relatedClassGroupId ?? null,
      initialMessage: parsed.data.initialMessage,
    });

    return NextResponse.json({ item: conversation }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to start conversation" },
      { status: 400 }
    );
  }
}
