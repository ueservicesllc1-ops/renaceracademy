import { requirePermission } from "@/lib/auth/server-auth";
import { hasPermission } from "@/lib/auth/permissions";
import { ClassSessionsAdminClient } from "@/components/admin/ClassSessionsAdminClient";

export default async function AdminClassSessionsPage() {
  const user = await requirePermission("sessions:read");
  return (
    <ClassSessionsAdminClient
      canWrite={hasPermission(user.role, "sessions:write")}
    />
  );
}
