import { requirePermission } from "@/lib/auth/server-auth";
import { hasPermission } from "@/lib/auth/permissions";
import { TeachersDirectoryClient } from "@/components/admin/TeachersDirectoryClient";

export default async function AdminTeachersPage() {
  const user = await requirePermission("teachers:read");
  return (
    <TeachersDirectoryClient
      canCreate={hasPermission(user.role, "teachers:write")}
    />
  );
}
