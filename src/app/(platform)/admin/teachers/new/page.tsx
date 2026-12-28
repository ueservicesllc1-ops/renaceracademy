import { requirePermission } from "@/lib/auth/server-auth";
import { TeacherCreateForm } from "@/components/admin/TeacherCreateForm";

export default async function AdminNewTeacherPage() {
  await requirePermission("teachers:write");
  return <TeacherCreateForm />;
}
