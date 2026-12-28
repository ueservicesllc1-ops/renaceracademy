import { requirePermission } from "@/lib/auth/server-auth";
import { hasPermission } from "@/lib/auth/permissions";
import { CurriculumListClient } from "@/components/admin/CurriculumListClient";

export default async function AdminCurriculumPage() {
  const user = await requirePermission("curriculum:read");
  return (
    <CurriculumListClient
      canCreate={hasPermission(user.role, "curriculum:write")}
    />
  );
}
