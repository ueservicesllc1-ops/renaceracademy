import { requirePermission } from "@/lib/auth/server-auth";
import { hasPermission } from "@/lib/auth/permissions";
import { AdminAttendanceClient } from "@/components/admin/AdminAttendanceClient";

export default async function AdminAttendancePage() {
  const user = await requirePermission("attendance:read");
  return (
    <AdminAttendanceClient
      canWrite={hasPermission(user.role, "attendance:write")}
    />
  );
}
