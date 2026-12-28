import { requirePermission } from "@/lib/auth/server-auth";
import { hasPermission } from "@/lib/auth/permissions";
import { ClassesAdminClient } from "@/components/admin/ClassesAdminClient";

export default async function AdminClassesPage() {
  const user = await requirePermission("classes:read");
  return (
    <ClassesAdminClient canWrite={hasPermission(user.role, "classes:write")} />
  );
}
