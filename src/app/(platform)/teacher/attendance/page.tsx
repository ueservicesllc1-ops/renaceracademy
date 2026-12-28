import { requireRoles } from "@/lib/auth/server-auth";
import { TeacherAttendanceClient } from "@/components/teacher/TeacherAttendanceClient";

export default async function TeacherAttendancePage() {
  await requireRoles(["teacher", "super_admin"]);
  return <TeacherAttendanceClient />;
}
