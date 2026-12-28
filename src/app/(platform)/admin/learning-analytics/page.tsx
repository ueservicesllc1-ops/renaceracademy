import { requirePermission } from "@/lib/auth/server-auth";
import { PageHeader } from "@/components/ui";
import { LmsAnalyticsClient } from "@/components/admin/LmsAnalyticsClient";

export default async function AdminLearningAnalyticsPage() {
  await requirePermission("course_analytics:read");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Virtual Campus (LMS)"
        title="Learning Analytics"
        description="Verified course completion rates, active learners, and required lesson completion metrics."
      />
      <LmsAnalyticsClient />
    </div>
  );
}
