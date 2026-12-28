import { requirePermission } from "@/lib/auth/server-auth";
import { ClassCreateForm } from "@/components/admin/ClassCreateForm";

export default async function AdminNewClassPage() {
  await requirePermission("classes:write");
  return <ClassCreateForm />;
}
