import { requireRoles } from "@/lib/auth/server-auth";
import { StudentAcademicExcellenceClient } from "@/components/quality/StudentAcademicExcellenceClient";

export default async function StudentProgressPage() {
  await requireRoles(["student"]);
  return <StudentAcademicExcellenceClient />;
}
