import { requirePermission } from "@/lib/auth/server-auth";
import { hasPermission } from "@/lib/auth/permissions";
import { SettingsAdminClient } from "@/components/admin/SettingsAdminClient";

export default async function AdminSettingsPage() {
  const user = await requirePermission("settings:read");
  return (
    <SettingsAdminClient
      canWrite={hasPermission(user.role, "settings:write")}
    />
  );
}
