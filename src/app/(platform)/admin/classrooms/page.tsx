import { requirePermission } from "@/lib/auth/server-auth";
import { hasPermission } from "@/lib/auth/permissions";
import { ClassroomsAdminClient } from "@/components/admin/ClassroomsAdminClient";

export default async function AdminClassroomsPage() {
  const user = await requirePermission("classrooms:read");
  return (
    <ClassroomsAdminClient
      canWrite={hasPermission(user.role, "classrooms:write")}
    />
  );
}
