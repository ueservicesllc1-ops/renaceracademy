import { requirePermission } from "@/lib/auth/server-auth";
import { hasPermission } from "@/lib/auth/permissions";
import { AcademicLevelsClient } from "@/components/admin/AcademicLevelsClient";

export default async function AdminAcademicLevelsPage() {
  const user = await requirePermission("academic_levels:read");
  return (
    <AcademicLevelsClient
      canWrite={hasPermission(user.role, "academic_levels:write")}
    />
  );
}
