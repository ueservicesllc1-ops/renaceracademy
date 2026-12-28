import { requirePermission } from "@/lib/auth/server-auth";
import { hasPermission } from "@/lib/auth/permissions";
import { StudentsDirectoryClient } from "@/components/admin/StudentsDirectoryClient";

export default async function AdminStudentsPage() {
  const user = await requirePermission("students:read_all");
  return (
    <StudentsDirectoryClient
      canCreate={hasPermission(user.role, "students:write")}
    />
  );
}
