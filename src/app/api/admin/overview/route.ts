import { NextResponse } from "next/server";
import { ADMIN_PORTAL_ROLES } from "@/lib/auth/roles";
import { requireRoles } from "@/lib/auth/server-auth";
import { getAdminDashboardOverview } from "@/lib/db/repositories/dashboard.repository";
import { handleApiError } from "@/lib/api/error-response";

export async function GET() {
  try {
    const user = await requireRoles(ADMIN_PORTAL_ROLES);
    const overview = await getAdminDashboardOverview(user);
    return NextResponse.json(overview);
  } catch (error) {
    return handleApiError(error, "Failed to load dashboard overview");
  }
}
