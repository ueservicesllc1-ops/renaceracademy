import { requirePermission } from "@/lib/auth/server-auth";
import { hasPermission } from "@/lib/auth/permissions";
import { UsersAdminClient } from "@/components/admin/UsersAdminClient";

export default async function AdminUsersPage() {
  const user = await requirePermission("users:read");
  return (
    <UsersAdminClient
      canManageRoles={hasPermission(user.role, "users:manage_privileged_roles")}
      canSuspend={hasPermission(user.role, "users:suspend")}
    />
  );
}
