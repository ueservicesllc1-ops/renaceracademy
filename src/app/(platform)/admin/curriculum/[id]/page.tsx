import { requirePermission } from "@/lib/auth/server-auth";
import { hasPermission } from "@/lib/auth/permissions";
import { CurriculumDetailClient } from "@/components/admin/CurriculumDetailClient";

export default async function AdminCurriculumDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("curriculum:read");
  const { id } = await params;
  return (
    <CurriculumDetailClient
      curriculumId={id}
      canWrite={hasPermission(user.role, "curriculum:write")}
      canPublish={hasPermission(user.role, "curriculum:publish")}
    />
  );
}
