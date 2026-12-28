import { NextRequest, NextResponse } from "next/server";
import { AuthorizationError, requirePermission } from "@/lib/auth/server-auth";
import { sendMessageSchema } from "@/lib/db/communications-models";
import {
  appendMessageToConversation,
  listConversationMessages,
  listUserConversations,
  markConversationMessagesRead,
} from "@/lib/db/repositories/communications.repository";
import { isAdminRole } from "@/lib/auth/roles";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requirePermission("conversations:read");
    const { id } = await context.params;
    if (!isAdminRole(user.role)) {
      const myConvs = await listUserConversations(user.uid);
      if (!myConvs.some((c) => c.id === id)) {
        return NextResponse.json(
          { error: "You do not have access to this conversation" },
          { status: 403 }
        );
      }
    }
    const limit = Number(request.nextUrl.searchParams.get("limit") ?? 100);
    const items = await listConversationMessages(id, limit);
    return NextResponse.json({ items, currentUserUid: user.uid });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Failed to load messages" }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requirePermission("messages:send");
    const { id } = await context.params;
    const parsed = sendMessageSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid message" },
        { status: 400 }
      );
    }

    const message = await appendMessageToConversation({
      conversationId: id,
      senderUid: user.uid,
      senderRole: user.role,
      body: parsed.data.body,
    });

    return NextResponse.json({ item: message }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to send message" },
      { status: 400 }
    );
  }
}

export async function PATCH(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requirePermission("conversations:read");
    const { id } = await context.params;
    if (!isAdminRole(user.role)) {
      const myConvs = await listUserConversations(user.uid);
      if (!myConvs.some((c) => c.id === id)) {
        return NextResponse.json(
          { error: "You do not have access to this conversation" },
          { status: 403 }
        );
      }
    }
    const updatedCount = await markConversationMessagesRead({
      conversationId: id,
      userId: user.uid,
    });
    return NextResponse.json({ updatedCount });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json(
      { error: "Failed to mark messages read" },
      { status: 500 }
    );
  }
}
