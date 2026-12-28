import { requireRoles } from "@/lib/auth/server-auth";
import { TeacherSessionsWorkspaceClient } from "@/components/teacher/TeacherSessionsWorkspaceClient";

export default async function TeacherSessionsPage() {
  await requireRoles(["teacher", "super_admin"]);
  return <TeacherSessionsWorkspaceClient />;
}
