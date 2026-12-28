import { requirePermission } from "@/lib/auth/server-auth";
import { hasPermission } from "@/lib/auth/permissions";
import { ProgramDetailAdminClient } from "@/components/admin/ProgramDetailAdminClient";

export default async function AdminProgramDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("programs:read");
  const { id } = await params;
  return (
    <ProgramDetailAdminClient
      programId={id}
      canWrite={hasPermission(user.role, "programs:write")}
    />
  );
}
