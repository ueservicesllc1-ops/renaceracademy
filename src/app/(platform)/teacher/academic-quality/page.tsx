import { requireRoles } from "@/lib/auth/server-auth";
import { TeacherAcademicQualityClient } from "@/components/quality/TeacherAcademicQualityClient";

export default async function TeacherAcademicQualityPage() {
  await requireRoles(["teacher"]);
  return <TeacherAcademicQualityClient />;
}
