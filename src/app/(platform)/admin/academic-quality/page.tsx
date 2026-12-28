import {
  checkUserPermission,
  requirePermission,
} from "@/lib/auth/server-auth";
import { AcademicDirectorQualityClient } from "@/components/quality/AcademicDirectorQualityClient";

export default async function AdminAcademicQualityPage() {
  const user = await requirePermission("quality:read_institutional");
  return (
    <AcademicDirectorQualityClient
      canManageInterventions={checkUserPermission(
        user,
        "quality:interventions:manage"
      )}
      canManagePolicy={checkUserPermission(user, "quality:policy:manage")}
    />
  );
}
