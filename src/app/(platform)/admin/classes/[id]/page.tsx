import { requirePermission } from "@/lib/auth/server-auth";
import { hasPermission } from "@/lib/auth/permissions";
import { ClassDetailClient } from "@/components/admin/ClassDetailClient";

export default async function AdminClassDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("classes:read");
  const { id } = await params;
  return (
    <ClassDetailClient
      classId={id}
      canWrite={hasPermission(user.role, "classes:write")}
    />
  );
}
