import { requirePermission } from "@/lib/auth/server-auth";
import { hasPermission } from "@/lib/auth/permissions";
import { AcademicResourcesClient } from "@/components/admin/AcademicResourcesClient";

export default async function AdminAcademicResourcesPage() {
  const user = await requirePermission("academic_resources:read");
  return (
    <AcademicResourcesClient
      canWrite={hasPermission(user.role, "academic_resources:write")}
    />
  );
}
