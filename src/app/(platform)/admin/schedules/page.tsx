import { requirePermission } from "@/lib/auth/server-auth";
import { hasPermission } from "@/lib/auth/permissions";
import { SchedulesAdminClient } from "@/components/admin/SchedulesAdminClient";

export default async function AdminSchedulesPage() {
  const user = await requirePermission("schedules:read");
  return (
    <SchedulesAdminClient
      canWrite={hasPermission(user.role, "schedules:write")}
    />
  );
}
