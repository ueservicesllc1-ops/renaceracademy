import { requirePermission } from "@/lib/auth/server-auth";
import { hasPermission } from "@/lib/auth/permissions";
import { LessonsAdminClient } from "@/components/admin/LessonsAdminClient";

export default async function AdminLessonsPage() {
  const user = await requirePermission("lessons:read");
  return (
    <LessonsAdminClient canWrite={hasPermission(user.role, "lessons:write")} />
  );
}
