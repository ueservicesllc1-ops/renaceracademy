import { requirePermission } from "@/lib/auth/server-auth";
import { hasPermission } from "@/lib/auth/permissions";
import { EnrollmentsAdminClient } from "@/components/admin/EnrollmentsAdminClient";

export default async function AdminEnrollmentsPage() {
  const user = await requirePermission("enrollments:read_all");
  return (
    <EnrollmentsAdminClient
      canWrite={hasPermission(user.role, "enrollments:write")}
    />
  );
}
