import { requirePermission } from "@/lib/auth/server-auth";
import { hasPermission } from "@/lib/auth/permissions";
import { StudentDetailClient } from "@/components/admin/StudentDetailClient";

export default async function AdminStudentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("students:read_all");
  const { id } = await params;
  return (
    <StudentDetailClient
      studentId={id}
      canEdit={hasPermission(user.role, "students:write")}
    />
  );
}
