import { requirePermission } from "@/lib/auth/server-auth";
import { hasPermission } from "@/lib/auth/permissions";
import { AdmissionsAdminClient } from "@/components/admin/AdmissionsAdminClient";

export default async function AdminAdmissionsPage() {
  const user = await requirePermission("admissions:read");
  return (
    <AdmissionsAdminClient
      canWrite={hasPermission(user.role, "admissions:write")}
    />
  );
}
