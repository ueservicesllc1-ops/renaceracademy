import { requireRoles } from "@/lib/auth/server-auth";
import { TeacherCurriculumClient } from "@/components/teacher/TeacherCurriculumClient";

export default async function TeacherCurriculumPage() {
  await requireRoles(["teacher", "super_admin"]);
  return <TeacherCurriculumClient />;
}
