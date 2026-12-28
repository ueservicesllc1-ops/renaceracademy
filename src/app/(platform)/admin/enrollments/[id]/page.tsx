import { requirePermission } from "@/lib/auth/server-auth";
import { hasPermission } from "@/lib/auth/permissions";
import { EnrollmentDetailClient } from "@/components/admin/EnrollmentDetailClient";

export default async function AdminEnrollmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("enrollments:read_all");
  const { id } = await params;
  return (
    <EnrollmentDetailClient
      enrollmentId={id}
      canWrite={hasPermission(user.role, "enrollments:write")}
    />
  );
}
