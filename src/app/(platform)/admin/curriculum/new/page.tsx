import { requirePermission } from "@/lib/auth/server-auth";
import { CurriculumCreateForm } from "@/components/admin/CurriculumCreateForm";

export default async function AdminNewCurriculumPage() {
  await requirePermission("curriculum:write");
  return <CurriculumCreateForm />;
}
