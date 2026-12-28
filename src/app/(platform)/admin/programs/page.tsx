import { requirePermission } from "@/lib/auth/server-auth";
import { hasPermission } from "@/lib/auth/permissions";
import { ProgramsAdminClient } from "@/components/admin/ProgramsAdminClient";

export default async function AdminProgramsPage() {
  const user = await requirePermission("programs:read");
  return (
    <ProgramsAdminClient canWrite={hasPermission(user.role, "programs:write")} />
  );
}
