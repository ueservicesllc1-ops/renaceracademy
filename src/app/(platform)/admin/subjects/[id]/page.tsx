import { requirePermission } from "@/lib/auth/server-auth";
import { hasPermission } from "@/lib/auth/permissions";
import { SubjectDetailClient } from "@/components/admin/SubjectDetailClient";

export default async function AdminSubjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("subjects:read");
  const { id } = await params;
  return (
    <SubjectDetailClient
      subjectId={id}
      canWrite={hasPermission(user.role, "subjects:write")}
    />
  );
}
