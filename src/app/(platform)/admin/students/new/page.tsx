import { requirePermission } from "@/lib/auth/server-auth";
import { StudentCreateForm } from "@/components/admin/StudentCreateForm";

export default async function AdminNewStudentPage() {
  await requirePermission("students:write");
  return <StudentCreateForm />;
}
