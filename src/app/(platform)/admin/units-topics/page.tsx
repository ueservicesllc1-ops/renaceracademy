import { requirePermission } from "@/lib/auth/server-auth";
import { hasPermission } from "@/lib/auth/permissions";
import { UnitsTopicsClient } from "@/components/admin/UnitsTopicsClient";

export default async function AdminUnitsTopicsPage() {
  const user = await requirePermission("curriculum:read");
  return (
    <UnitsTopicsClient
      canWrite={hasPermission(user.role, "curriculum:write")}
    />
  );
}
