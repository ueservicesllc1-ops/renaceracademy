import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/server-auth";
import type { AccountStatus, UserRole } from "@/lib/auth/roles";
import { listUsers } from "@/lib/db/repositories/users.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function GET(request: Request) {
  try {
    await requirePermission("users:read");
    const { searchParams } = new URL(request.url);
    const result = await listUsers({
      search: searchParams.get("search") ?? undefined,
      role: (searchParams.get("role") as UserRole) || undefined,
      status: (searchParams.get("status") as AccountStatus) || undefined,
      limit: Number(searchParams.get("limit") || "20"),
      startAfterId: searchParams.get("cursor") || undefined,
    });
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error, "Failed to list institutional users");
  }
}
