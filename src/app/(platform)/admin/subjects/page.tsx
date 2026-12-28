import { requirePermission } from "@/lib/auth/server-auth";
import { hasPermission } from "@/lib/auth/permissions";
import { SubjectsAdminClient } from "@/components/admin/SubjectsAdminClient";

export default async function AdminSubjectsPage() {
  const user = await requirePermission("subjects:read");
  return (
    <SubjectsAdminClient canWrite={hasPermission(user.role, "subjects:write")} />
  );
}
