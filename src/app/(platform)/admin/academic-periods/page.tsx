import { requirePermission } from "@/lib/auth/server-auth";
import { hasPermission } from "@/lib/auth/permissions";
import { AcademicPeriodsClient } from "@/components/admin/AcademicPeriodsClient";

export default async function AdminAcademicPeriodsPage() {
  const user = await requirePermission("academic_periods:read");
  return (
    <AcademicPeriodsClient
      canWrite={hasPermission(user.role, "academic_periods:write")}
    />
  );
}
