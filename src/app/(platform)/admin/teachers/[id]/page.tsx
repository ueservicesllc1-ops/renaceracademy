import { requirePermission } from "@/lib/auth/server-auth";
import { hasPermission } from "@/lib/auth/permissions";
import { TeacherDetailClient } from "@/components/admin/TeacherDetailClient";

export default async function AdminTeacherDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("teachers:read");
  const { id } = await params;
  return (
    <TeacherDetailClient
      teacherId={id}
      canEdit={hasPermission(user.role, "teachers:write")}
    />
  );
}
